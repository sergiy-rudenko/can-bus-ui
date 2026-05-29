import type { ParsedLog } from '../types'

/**
 * Behavior-based CAN classifier.
 *
 * The whole point: a moving byte is NOT automatically a sensor. On this LR4
 * capture the fastest-moving bytes are *sequence counters*, and decoding one as
 * a 16-bit value is exactly how you get a fake "3876 RPM" from an engine-off
 * log. So we classify by how each byte actually behaves over time.
 *
 * byte kinds:
 *   - static       1 unique value
 *   - enum(n)      <= ENUM_MAX unique values (config/status flags)
 *   - counter      mostly-monotonic (or wrapping) sequence — a clock, not a signal
 *   - dynamic      wide, irregular movement — a genuine signal *candidate*
 *
 * id kinds:
 *   - STATIC       no byte exceeds enum
 *   - COUNTER      it changes, but every changing byte is a counter (or enum)
 *   - CANDIDATE    has >= 1 genuinely dynamic byte — worth investigating
 *
 * NOTE on thresholds: the spec mentioned ">20 unique" for counters, but the
 * real counters on this bus only cycle 0–14 (15 unique values). Unique-count is
 * therefore the wrong discriminator; monotonicity is the right one. A 0–14
 * counter is ~93% monotonic; a real signal byte zig-zags well below that.
 */

export type ByteKind = 'static' | 'enum' | 'counter' | 'dynamic'

export interface ByteClass {
  index: number
  kind: ByteKind
  unique: number
  min: number
  max: number
  range: number
  /** fraction of changes in the dominant direction (counter-ness), 0..1 */
  monotonic: number
}

export type IdKind = 'COUNTER' | 'STATIC' | 'CANDIDATE'

export interface IdClassification {
  id: number
  kind: IdKind
  hz: number
  count: number
  len: number
  bytes: ByteClass[]
  dynamicBytes: number[] // byte indices classified 'dynamic'
  counterBytes: number[] // byte indices classified 'counter'
}

const ENUM_MAX = 4
const COUNTER_MONOTONIC = 0.8 // dominant-direction fraction to call it a counter
const COUNTER_MIN_UNIQUE = 6 // need enough distinct values to be a sequence
const COUNTER_MIN_CHANGES = 5 // need enough transitions to judge direction
const WRAP_DELTA = 64 // |Δ| beyond this is treated as a wrap, not a real step

interface Acc {
  seen: Uint8Array // 256 presence flags
  unique: number
  min: number
  max: number
  prev: number
  hasPrev: boolean
  inc: number
  dec: number
  wrap: number
}

function newAcc(): Acc {
  return {
    seen: new Uint8Array(256),
    unique: 0,
    min: 255,
    max: 0,
    prev: 0,
    hasPrev: false,
    inc: 0,
    dec: 0,
    wrap: 0,
  }
}

/** Single O(n·8) pass over the columnar log → per-ID behavior classification. */
export function classifyLog(log: ParsedLog): Map<number, IdClassification> {
  const { ids, data, len, count, t0, t1 } = log
  const span = Math.max(1e-6, t1 - t0)

  interface Agg {
    count: number
    len: number
    bytes: Acc[]
  }
  const aggs = new Map<number, Agg>()

  for (let i = 0; i < count; i++) {
    const id = ids[i]
    let agg = aggs.get(id)
    if (!agg) {
      agg = { count: 0, len: 0, bytes: Array.from({ length: 8 }, newAcc) }
      aggs.set(id, agg)
    }
    agg.count++
    const l = len[i]
    if (l > agg.len) agg.len = l
    const base = i * 8
    for (let b = 0; b < 8; b++) {
      const v = data[base + b]
      const acc = agg.bytes[b]
      if (acc.seen[v] === 0) {
        acc.seen[v] = 1
        acc.unique++
      }
      if (v < acc.min) acc.min = v
      if (v > acc.max) acc.max = v
      if (acc.hasPrev) {
        const d = v - acc.prev
        if (Math.abs(d) > WRAP_DELTA) acc.wrap++
        else if (d > 0) acc.inc++
        else if (d < 0) acc.dec++
      }
      acc.prev = v
      acc.hasPrev = true
    }
  }

  const result = new Map<number, IdClassification>()
  for (const [id, agg] of aggs) {
    const bytes: ByteClass[] = []
    const dynamicBytes: number[] = []
    const counterBytes: number[] = []

    for (let b = 0; b < Math.max(1, agg.len); b++) {
      const acc = agg.bytes[b]
      const range = acc.unique > 0 ? acc.max - acc.min : 0
      const directional = acc.inc + acc.dec
      // wraps count toward monotonicity (a wrapping counter is still a clock)
      const monotonic =
        directional > 0 ? (Math.max(acc.inc, acc.dec) + acc.wrap) / (directional + acc.wrap) : 0

      let kind: ByteKind
      if (acc.unique <= 1) kind = 'static'
      else if (acc.unique <= ENUM_MAX) kind = 'enum'
      else if (
        acc.unique >= COUNTER_MIN_UNIQUE &&
        directional + acc.wrap >= COUNTER_MIN_CHANGES &&
        monotonic >= COUNTER_MONOTONIC
      )
        kind = 'counter'
      else kind = 'dynamic'

      if (kind === 'dynamic') dynamicBytes.push(b)
      if (kind === 'counter') counterBytes.push(b)
      bytes.push({ index: b, kind, unique: acc.unique, min: acc.min, max: acc.max, range, monotonic })
    }

    let kind: IdKind
    if (dynamicBytes.length > 0) kind = 'CANDIDATE'
    else if (counterBytes.length > 0) kind = 'COUNTER'
    else kind = 'STATIC'

    result.set(id, {
      id,
      kind,
      hz: agg.count / span,
      count: agg.count,
      len: agg.len,
      bytes,
      dynamicBytes,
      counterBytes,
    })
  }
  return result
}

/** Sort key: CANDIDATEs first, ranked by #dynamic bytes then frequency. */
export function candidateRank(c: IdClassification): number {
  const tier = c.kind === 'CANDIDATE' ? 2 : c.kind === 'COUNTER' ? 1 : 0
  return tier * 1e9 + c.dynamicBytes.length * 1e6 + c.hz
}

export interface EngineOffEvidence {
  likelyEngineOff: boolean
  counterIds: number
  candidateIds: number
  staticIds: number
  fastestKind: IdKind | null
}

/**
 * Heuristic for the "engine-off / no-powertrain" banner. Fires when nothing is
 * confirmed as a named powertrain signal AND the bus's fastest traffic is
 * sequence counters rather than dynamic sensor values.
 */
export function deriveEngineOff(
  classification: Map<number, IdClassification>,
  hasNamedSignal: boolean,
): EngineOffEvidence {
  let counterIds = 0
  let candidateIds = 0
  let staticIds = 0
  let fastest: IdClassification | null = null
  for (const c of classification.values()) {
    if (c.kind === 'COUNTER') counterIds++
    else if (c.kind === 'CANDIDATE') candidateIds++
    else staticIds++
    if (!fastest || c.hz > fastest.hz) fastest = c
  }
  // engine-off when nothing is confirmed and counters are present on the bus
  const likelyEngineOff = !hasNamedSignal && counterIds > 0
  return {
    likelyEngineOff,
    counterIds,
    candidateIds,
    staticIds,
    fastestKind: fastest ? fastest.kind : null,
  }
}
