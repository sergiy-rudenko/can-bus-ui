// Shared types across worker, store, and UI.

export type ByteOrder = 'big' | 'little'

/**
 * How much we actually trust a mapping:
 *  - 'counter'   verified sequence counter — a real, but non-physical, value
 *                (proof the decoder works; never a sensor reading)
 *  - 'candidate' a genuinely dynamic field worth investigating, meaning unknown
 *  - 'named'     a confirmed physical signal (none ship by default — there is
 *                no JLR DBC; you confirm these yourself)
 *  - 'unmapped'  semantics unknown — the dashboard renders '—', never a number
 */
export type SignalCategory = 'counter' | 'candidate' | 'named' | 'unmapped'

/** An editable signal mapping. There is no official JLR DBC. */
export interface SignalDef {
  id: string // arbitration id, hex string uppercase, e.g. "293"
  name: string
  byteOffset: number // first data byte the signal occupies
  length: number // number of bytes (1..8)
  byteOrder: ByteOrder
  scale: number // raw * scale + offset = engineering value
  offset: number
  unit: string
  min: number // gauge floor
  max: number // gauge ceiling
  category: SignalCategory
  /** optional gauge style hint */
  display?: 'radial' | 'bar' | 'numeric'
}

/** Whether a signal should produce a numeric value at all. */
export function isDecodable(cat: SignalCategory): boolean {
  return cat !== 'unmapped'
}

/**
 * Columnar parsed log. Built in the worker and transferred to the main thread.
 * Layout:
 *  - t:      Float64Array[n]      epoch seconds (already relative-friendly)
 *  - ids:    Uint32Array[n]       arbitration id (11-bit or 29-bit extended)
 *  - len:    Uint8Array[n]        payload length 0..8
 *  - data:   Uint8Array[n*8]      8 bytes per frame, zero-padded
 */
export interface ParsedLog {
  t: Float64Array
  ids: Uint32Array
  len: Uint8Array
  data: Uint8Array
  count: number
  t0: number // first timestamp
  t1: number // last timestamp
  malformed: number
}

/** Per-arbitration-id aggregate statistics, computed in the worker. */
export interface IdStats {
  id: number
  count: number
  firstT: number
  lastT: number
  hz: number
  len: number // observed payload length (last seen)
  byteChanges: number[] // length 8: how many times each byte changed value
  byteMin: number[] // length 8
  byteMax: number[] // length 8
  lastBytes: number[] // length 8: final observed payload
}

export interface ParseProgress {
  type: 'progress'
  loaded: number
  total: number
  lines: number
}

export interface ParseDone {
  type: 'done'
  log: ParsedLog
  stats: IdStats[]
}

export interface ParseError {
  type: 'error'
  message: string
}

export type WorkerOut = ParseProgress | ParseDone | ParseError

export interface ParseRequest {
  type: 'parse'
  file: File
}

/** A decoded time-series for one signal (or the inspector preview). */
export interface SignalSeries {
  t: Float64Array
  v: Float64Array
  count: number
  minV: number
  maxV: number
}

export function idToHex(id: number): string {
  return id.toString(16).toUpperCase().padStart(3, '0')
}

export function hexToId(hex: string): number {
  return parseInt(hex, 16)
}
