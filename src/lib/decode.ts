import type { ByteOrder, ParsedLog, SignalDef, SignalSeries } from '../types'
import { hexToId } from '../types'

/**
 * Combine `length` raw bytes starting at `byteOffset` into an unsigned integer,
 * honoring byte order. Reads from `data` at the given frame base index.
 */
export function rawFromBytes(
  data: Uint8Array,
  base: number, // frame start index in flattened data array (frameIndex * 8)
  byteOffset: number,
  length: number,
  order: ByteOrder,
): number {
  let acc = 0
  if (order === 'big') {
    for (let i = 0; i < length; i++) {
      acc = acc * 256 + data[base + byteOffset + i]
    }
  } else {
    for (let i = length - 1; i >= 0; i--) {
      acc = acc * 256 + data[base + byteOffset + i]
    }
  }
  return acc
}

export function applyScale(raw: number, def: SignalDef): number {
  return raw * def.scale + def.offset
}

/**
 * Build the full decoded time-series for a signal by scanning the columnar log
 * for frames whose id matches. Cheap enough to run on demand for one signal.
 */
export function buildSeries(log: ParsedLog, def: SignalDef): SignalSeries {
  const targetId = hexToId(def.id)
  const { ids, t, data, count } = log
  // First count matches to size the output exactly.
  let n = 0
  for (let i = 0; i < count; i++) if (ids[i] === targetId) n++

  const ot = new Float64Array(n)
  const ov = new Float64Array(n)
  let k = 0
  let minV = Infinity
  let maxV = -Infinity
  const last = def.byteOffset + def.length
  for (let i = 0; i < count; i++) {
    if (ids[i] !== targetId) continue
    const base = i * 8
    // guard: out of payload range -> skip producing a value
    if (last > 8) {
      ot[k] = t[i]
      ov[k] = NaN
      k++
      continue
    }
    const raw = rawFromBytes(data, base, def.byteOffset, def.length, def.byteOrder)
    const v = applyScale(raw, def)
    ot[k] = t[i]
    ov[k] = v
    if (v < minV) minV = v
    if (v > maxV) maxV = v
    k++
  }
  if (!Number.isFinite(minV)) {
    minV = 0
    maxV = 0
  }
  return { t: ot, v: ov, count: n, minV, maxV }
}

/** Series for an arbitrary byte selection (used by the Analyzer inspector). */
export function buildRawSeries(
  log: ParsedLog,
  idHex: string,
  byteOffset: number,
  length: number,
  order: ByteOrder,
  scale: number,
  offset: number,
): SignalSeries {
  const def: SignalDef = {
    id: idHex,
    name: 'preview',
    byteOffset,
    length,
    byteOrder: order,
    scale,
    offset,
    unit: '',
    min: 0,
    max: 0,
    category: 'candidate',
  }
  return buildSeries(log, def)
}

/** Series of a single byte's raw value over time, for byte timelines. */
export function buildByteSeries(
  log: ParsedLog,
  targetId: number,
  byteIndex: number,
): SignalSeries {
  const { ids, t, data, count } = log
  let n = 0
  for (let i = 0; i < count; i++) if (ids[i] === targetId) n++
  const ot = new Float64Array(n)
  const ov = new Float64Array(n)
  let k = 0
  let minV = Infinity
  let maxV = -Infinity
  for (let i = 0; i < count; i++) {
    if (ids[i] !== targetId) continue
    const val = data[i * 8 + byteIndex]
    ot[k] = t[i]
    ov[k] = val
    if (val < minV) minV = val
    if (val > maxV) maxV = val
    k++
  }
  if (!Number.isFinite(minV)) {
    minV = 0
    maxV = 0
  }
  return { t: ot, v: ov, count: n, minV, maxV }
}

/**
 * Value of a signal at or before time `tCursor`, via binary search on its
 * pre-built series. Returns null if no sample yet (so UI can show "—").
 */
export function valueAt(series: SignalSeries, tCursor: number): number | null {
  const { t, v, count } = series
  if (count === 0 || tCursor < t[0]) return null
  let lo = 0
  let hi = count - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (t[mid] <= tCursor) lo = mid
    else hi = mid - 1
  }
  const val = v[lo]
  return Number.isNaN(val) ? null : val
}
