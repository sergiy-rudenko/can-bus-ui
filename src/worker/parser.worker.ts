/// <reference lib="webworker" />
// Streaming log parser. Runs off the main thread. READ-ONLY: parses uploaded
// files only; never transmits anything.
//
// Supports two formats, auto-detected from the first non-empty line:
//   1. candump:  (1780018222.266462) can0 3B9#6E3885C869148000
//   2. CSV:      Time Stamp,ID,Extended,Dir,Bus,LEN,D1,D2,...,D8  (header row)
//
// Output is columnar typed arrays (transferable) plus per-ID stats.

import type {
  IdStats,
  ParseRequest,
  ParsedLog,
  WorkerOut,
} from '../types'
import { normalizeCanId, normalizeHexByte } from '../lib/jlrDecoders'

// ---- growable typed-array buffers ----------------------------------------

class GrowF64 {
  buf = new Float64Array(1 << 16)
  n = 0
  push(v: number) {
    if (this.n === this.buf.length) {
      const next = new Float64Array(this.buf.length * 2)
      next.set(this.buf)
      this.buf = next
    }
    this.buf[this.n++] = v
  }
  trimmed(): Float64Array {
    return this.buf.slice(0, this.n)
  }
}

class GrowU32 {
  buf = new Uint32Array(1 << 16)
  n = 0
  push(v: number) {
    if (this.n === this.buf.length) {
      const next = new Uint32Array(this.buf.length * 2)
      next.set(this.buf)
      this.buf = next
    }
    this.buf[this.n++] = v
  }
  trimmed(): Uint32Array {
    return this.buf.slice(0, this.n)
  }
}

class GrowU8 {
  buf: Uint8Array
  n = 0
  constructor(initial = 1 << 19) {
    this.buf = new Uint8Array(initial)
  }
  pushByte(v: number) {
    if (this.n === this.buf.length) {
      const next = new Uint8Array(this.buf.length * 2)
      next.set(this.buf)
      this.buf = next
    }
    this.buf[this.n++] = v
  }
  trimmed(): Uint8Array {
    return this.buf.slice(0, this.n)
  }
}

// ---- per-id running stats -------------------------------------------------

interface RunningStats {
  id: number
  count: number
  firstT: number
  lastT: number
  len: number
  byteChanges: number[]
  byteMin: number[]
  byteMax: number[]
  lastBytes: (number | null)[]
}

function newStats(id: number): RunningStats {
  return {
    id,
    count: 0,
    firstT: 0,
    lastT: 0,
    len: 0,
    byteChanges: new Array(8).fill(0),
    byteMin: new Array(8).fill(255),
    byteMax: new Array(8).fill(0),
    lastBytes: new Array(8).fill(null),
  }
}

// hex nibble lookup for fast byte parsing
const HEX = new Int8Array(128).fill(-1)
for (let i = 0; i < 10; i++) HEX[48 + i] = i // 0-9
for (let i = 0; i < 6; i++) {
  HEX[65 + i] = 10 + i // A-F
  HEX[97 + i] = 10 + i // a-f
}

const LINE_RE = /^\((\d+\.\d+)\)\s+\S+\s+([0-9A-Fa-f]+)#([0-9A-Fa-f]*)/

self.onmessage = async (e: MessageEvent<ParseRequest>) => {
  const msg = e.data
  if (msg.type !== 'parse') return
  try {
    await parse(msg.file)
  } catch (err) {
    const out: WorkerOut = {
      type: 'error',
      message: err instanceof Error ? err.message : String(err),
    }
    ;(self as unknown as Worker).postMessage(out)
  }
}

interface CsvCols {
  idCol: number
  timeCol: number
  lenCol: number
  dCols: number[] // 8 entries, -1 if absent
}

function looksLikeCsvHeader(cells: string[]): boolean {
  return cells.some((c) =>
    /^(id|time.*|stamp|d[1-8]|len|extended|dir|bus)$/i.test(c.trim()),
  )
}

function parseCsvHeader(cells: string[]): CsvCols {
  const find = (re: RegExp) => cells.findIndex((c) => re.test(c.trim()))
  const idCol = find(/^id$/i)
  const timeCol = find(/time|stamp/i)
  const lenCol = find(/^len$/i)
  const dCols: number[] = []
  for (let d = 1; d <= 8; d++) dCols.push(find(new RegExp(`^d${d}$`, 'i')))
  if (dCols[0] < 0) {
    // no D-columns by name: assume they follow LEN (or the documented layout)
    const start = lenCol >= 0 ? lenCol + 1 : 6
    for (let b = 0; b < 8; b++) dCols[b] = start + b
  }
  return {
    idCol: idCol >= 0 ? idCol : 1,
    timeCol,
    lenCol,
    dCols,
  }
}

// the documented CSV layout when there is no header row
const DEFAULT_CSV_COLS: CsvCols = {
  idCol: 1,
  timeCol: 0,
  lenCol: 5,
  dCols: [6, 7, 8, 9, 10, 11, 12, 13],
}

async function parse(file: File) {
  const tArr = new GrowF64()
  const idArr = new GrowU32()
  const lenArr = new GrowU8(1 << 16)
  const dataArr = new GrowU8(1 << 21)
  const statsMap = new Map<number, RunningStats>()

  let malformed = 0
  let lines = 0
  let loaded = 0
  const total = file.size

  const reader = file.stream().getReader()
  const decoder = new TextDecoder()
  let carry = ''
  let lastProgress = 0

  // scratch payload, reused per line
  const payload = new Uint8Array(8)

  // format auto-detection state
  let format: 'unknown' | 'candump' | 'csv' = 'unknown'
  let csvCols: CsvCols = DEFAULT_CSV_COLS
  let frameIdx = 0 // fallback timestamp when a CSV has no time column

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    loaded += value.byteLength
    const text = carry + decoder.decode(value, { stream: true })
    let start = 0
    while (true) {
      const nl = text.indexOf('\n', start)
      if (nl === -1) {
        carry = text.slice(start)
        break
      }
      const line = text.slice(start, nl)
      start = nl + 1
      lines++
      if (!consume(line)) malformed++
    }

    // throttle progress posts (~ every 1.5%)
    if (loaded - lastProgress > total * 0.015) {
      lastProgress = loaded
      const out: WorkerOut = { type: 'progress', loaded, total, lines }
      ;(self as unknown as Worker).postMessage(out)
    }
  }
  // flush carry (final line without trailing newline)
  if (carry.trim().length) {
    lines++
    if (!consume(carry)) malformed++
  }

  // commit one frame: `payload` holds the bytes, `nbytes` how many are real
  function record(t: number, id: number, nbytes: number) {
    tArr.push(t)
    idArr.push(id)
    lenArr.pushByte(nbytes)
    for (let b = 0; b < 8; b++) dataArr.pushByte(payload[b])

    let s = statsMap.get(id)
    if (!s) {
      s = newStats(id)
      statsMap.set(id, s)
      s.firstT = t
    }
    s.count++
    s.lastT = t
    s.len = nbytes
    for (let b = 0; b < 8; b++) {
      const val = b < nbytes ? payload[b] : 0
      if (b < nbytes) {
        if (val < s.byteMin[b]) s.byteMin[b] = val
        if (val > s.byteMax[b]) s.byteMax[b] = val
      }
      const prev = s.lastBytes[b]
      if (prev !== null && prev !== val) s.byteChanges[b]++
      s.lastBytes[b] = val
    }
  }

  // dispatch a raw line; returns false only for malformed *data* rows
  function consume(line: string): boolean {
    const trimmed = line.trim()
    if (trimmed === '') return true // blank line, not an error

    if (format === 'unknown') {
      if (trimmed.startsWith('(')) {
        format = 'candump'
      } else if (line.includes(',')) {
        format = 'csv'
        const cells = line.split(',')
        if (looksLikeCsvHeader(cells)) {
          csvCols = parseCsvHeader(cells)
          return true // header row consumed, not data
        }
        csvCols = DEFAULT_CSV_COLS // headerless CSV → parse this line as data
      } else {
        format = 'candump' // best-effort
      }
    }

    return format === 'csv' ? consumeCsv(line) : consumeCandump(line)
  }

  function consumeCandump(line: string): boolean {
    if (line.length < 5) return false
    const m = LINE_RE.exec(line)
    if (!m) return false
    const t = parseFloat(m[1])
    const id = parseInt(m[2], 16)
    if (!Number.isFinite(t) || !Number.isFinite(id)) return false

    const hex = m[3]
    const nbytes = Math.min(8, hex.length >> 1)
    payload.fill(0)
    for (let b = 0; b < nbytes; b++) {
      const hi = HEX[hex.charCodeAt(b * 2)]
      const lo = HEX[hex.charCodeAt(b * 2 + 1)]
      if (hi < 0 || lo < 0) return false
      payload[b] = (hi << 4) | lo
    }
    record(t, id, nbytes)
    return true
  }

  function consumeCsv(line: string): boolean {
    const cells = line.split(',')
    const idNorm = normalizeCanId(cells[csvCols.idCol] ?? '')
    if (idNorm === '') return false
    const id = parseInt(idNorm, 16)
    if (!Number.isFinite(id)) return false

    // timestamp: Time Stamp looks like microseconds → seconds for sane playback
    let t = frameIdx
    if (csvCols.timeCol >= 0) {
      const tr = parseFloat(cells[csvCols.timeCol])
      if (Number.isFinite(tr)) t = tr / 1e6
    }
    frameIdx++

    payload.fill(0)
    let nbytes = 0
    for (let b = 0; b < 8; b++) {
      const dc = csvCols.dCols[b]
      const raw = dc >= 0 ? cells[dc] : undefined
      if (raw === undefined || String(raw).trim() === '') continue
      payload[b] = parseInt(normalizeHexByte(raw), 16) & 0xff
      nbytes = b + 1
    }
    if (csvCols.lenCol >= 0) {
      const L = parseInt(cells[csvCols.lenCol], 10)
      if (Number.isFinite(L)) nbytes = Math.max(nbytes, Math.min(8, Math.max(0, L)))
    }
    record(t, id, nbytes)
    return true
  }

  const count = idArr.n
  const tTrim = tArr.trimmed()
  const t0 = count ? tTrim[0] : 0
  const t1 = count ? tTrim[count - 1] : 0

  const log: ParsedLog = {
    t: tTrim,
    ids: idArr.trimmed(),
    len: lenArr.trimmed(),
    data: dataArr.trimmed(),
    count,
    t0,
    t1,
    malformed,
  }

  const span = Math.max(1e-6, t1 - t0)
  const stats: IdStats[] = [...statsMap.values()]
    .map((s) => ({
      id: s.id,
      count: s.count,
      firstT: s.firstT,
      lastT: s.lastT,
      hz: s.count / span,
      len: s.len,
      byteChanges: s.byteChanges,
      byteMin: s.byteMin.map((v, i) => (s.byteMax[i] >= v ? v : 0)),
      byteMax: s.byteMax,
      lastBytes: s.lastBytes.map((v) => v ?? 0),
    }))
    .sort((a, b) => b.count - a.count)

  const out: WorkerOut = { type: 'done', log, stats }
  ;(self as unknown as Worker).postMessage(out, [
    log.t.buffer,
    log.ids.buffer,
    log.len.buffer,
    log.data.buffer,
  ])
}
