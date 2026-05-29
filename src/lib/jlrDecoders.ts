/**
 * ============================================================================
 *  Jaguar / Land Rover rotary gear-knob CAN decoders  (READ-ONLY)
 * ============================================================================
 *  Decodes gear-knob messages from uploaded CAN logs. This module NEVER
 *  transmits, sends, or writes to any bus — it only interprets bytes that were
 *  already captured. There is no public JLR DBC; mappings below are derived
 *  from reverse-engineering research logs and are clearly scoped per message.
 *
 *  Byte convention (matches CSV columns D1..D8):
 *    D1=bytes[0] D2=bytes[1] D3=bytes[2] D4=bytes[3]
 *    D5=bytes[4] D6=bytes[5] D7=bytes[6] D8=bytes[7]
 * ============================================================================
 */

export type JlrGear = 'Park' | 'Reverse' | 'Neutral' | 'Drive' | 'Sport' | 'Unknown'

export type JlrGeneration = 'Gen1' | 'Gen2' | 'Unknown'

export interface DecodedSignal {
  name: string
  value: string | number
  unit?: string
  description?: string
}

export interface DecodedJlrMessage {
  id: string // normalized id, e.g. "02C"
  generation: JlrGeneration
  messageType: string
  gear?: JlrGear
  isFullyDecoded: boolean
  signals: DecodedSignal[]
}

export const GEARS: JlrGear[] = ['Park', 'Reverse', 'Neutral', 'Drive', 'Sport', 'Unknown']

// ---------------------------------------------------------------------------
// Normalization
// ---------------------------------------------------------------------------

/**
 * Recover a hex CAN id that a spreadsheet turned into scientific notation.
 * e.g. "000000E0" gets re-rendered by Excel as "0.00E+00" because it parses as
 * a number. We rebuild it as <mantissa-integer-digits> + 'E' + <exponent>.
 * "0.00E+00" -> "0" + "E" + "0" -> "0E0". (Lossy for multi-digit mantissas,
 * but no JLR gear id has one — they are 0E0-class single-digit forms.)
 */
function reconstructSciHex(token: string): string | null {
  const m = /^([0-9]+)(?:\.([0-9]+))?[eE]([+-]?[0-9]+)$/.exec(token.trim())
  if (!m) return null
  const intPart = m[1] // mantissa integer digits
  const exp = Math.abs(parseInt(m[3], 10)) // exponent magnitude
  return `${intPart}E${exp}`
}

/**
 * Normalize a CAN id from any of the formats logs use:
 *   0000002C | 0x02C | 02C | 2C | 00000312 | 312 | 0x312 | 0.00E+00
 * Rules: strip 0x, trim, uppercase, drop leading zeros, pad to >= 3 chars.
 *   0000002C -> 02C   0x02c -> 02C   2C -> 02C   000000E0 -> 0E0
 *   00000312 -> 312   000003F3 -> 3F3   0.00E+00 -> 0E0
 */
export function normalizeCanId(id: string): string {
  let s = String(id ?? '').trim()
  if (s === '') return ''
  // spreadsheet-mangled hex (contains 'E' exponent and parses as a number)
  if (/^[0-9]+(?:\.[0-9]+)?[eE][+-]?[0-9]+$/.test(s)) {
    const rebuilt = reconstructSciHex(s)
    if (rebuilt) s = rebuilt
  }
  s = s.replace(/^0[xX]/, '').toUpperCase()
  s = s.replace(/^0+/, '') // drop leading zeros
  if (s === '') s = '0'
  if (s.length < 3) s = s.padStart(3, '0')
  return s
}

/**
 * Normalize a single data byte to a 2-char uppercase hex string.
 *   0 -> "00"   8 -> "08"   a -> "0A"   FF -> "FF"
 * Missing/blank/invalid -> "00". Accepts string or number.
 */
export function normalizeHexByte(value: string | number | undefined): string {
  if (value === undefined || value === null) return '00'
  let s = String(value).trim()
  if (s === '') return '00'
  // a numeric input like 8 or 255 -> hex
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '00'
    s = Math.max(0, Math.min(255, Math.round(value))).toString(16)
  } else {
    s = s.replace(/^0[xX]/, '')
  }
  s = s.toUpperCase()
  // keep only hex chars; if nothing valid remains, treat as 00
  if (!/^[0-9A-F]+$/.test(s)) return '00'
  if (s.length > 2) s = s.slice(-2) // keep low byte
  return s.padStart(2, '0')
}

// ---------------------------------------------------------------------------
// Gear helpers
// ---------------------------------------------------------------------------

/** Map a gear-bitmask byte (D7 on 02C/3F3) to a gear. */
export function decodeGearBitmask(value: string): JlrGear {
  const v = parseInt(value, 16)
  if (!Number.isFinite(v)) return 'Unknown'
  switch (v) {
    case 0x00:
      return 'Park'
    case 0x01:
      return 'Reverse'
    case 0x02:
      return 'Neutral'
    case 0x04:
      return 'Drive'
    case 0x08:
      return 'Sport'
    default:
      return 'Unknown'
  }
}

/** Map a Gen1 312 high-nibble gear code (D4 >> 4) to a gear. */
function decodeGen1HighNibble(d4: number): JlrGear {
  switch (d4 >> 4) {
    case 0:
      return 'Park'
    case 1:
      return 'Reverse'
    case 2:
      return 'Neutral'
    case 3:
      return 'Drive'
    case 7:
      return 'Sport'
    default:
      return 'Unknown'
  }
}

/** True if the frame has at least (idx+1) usable bytes. */
function has(bytes: string[], idx: number): boolean {
  return bytes.length > idx && typeof bytes[idx] === 'string' && bytes[idx] !== ''
}

// ---------------------------------------------------------------------------
// Per-message decoders
// ---------------------------------------------------------------------------

/** Gen2 gear-knob control message — 0x02C. Gear is authoritative from D7. */
export function decodeGen2Gear02C(bytes: string[]): DecodedSignal[] {
  const d4 = has(bytes, 3) ? bytes[3] : '—'
  const d5 = has(bytes, 4) ? bytes[4] : '—'
  const d6 = has(bytes, 5) ? bytes[5] : '—'
  const d7 = has(bytes, 6) ? bytes[6] : '—'
  const d8 = has(bytes, 7) ? bytes[7] : '—'
  const gear = has(bytes, 6) ? decodeGearBitmask(bytes[6]) : 'Unknown'
  return [
    { name: 'JLR Gear', value: gear, description: 'from D7 gear bitmask (authoritative)' },
    { name: 'Gear Bitmask D7', value: d7, description: '00=P 01=R 02=N 04=D 08=S' },
    { name: 'Gear Mode D4', value: d4, description: 'mode byte (cannot tell D from S alone)' },
    { name: 'Counter D5', value: d5 },
    { name: 'Checksum D6', value: d6, description: 'CRC candidate' },
    { name: 'Park Flag D8', value: d8 },
  ]
}

/** Gen2 source/status/counter/checksum candidate — 0x0E0. Not fully decoded. */
export function decodeGen2Status0E0(bytes: string[]): DecodedSignal[] {
  const d4 = has(bytes, 3) ? bytes[3] : '—'
  const d5 = has(bytes, 4) ? bytes[4] : '—'
  const d8 = has(bytes, 7) ? bytes[7] : '—'
  return [
    { name: 'Status Mode Raw D4', value: d4 },
    { name: 'Counter Candidate D5', value: d5 },
    { name: 'Checksum Candidate D8', value: d8 },
    { name: 'Raw bytes', value: bytes.join(' ') || '—' },
  ]
}

/** Gen1 gear source/status — 0x312. Gear from D4 high nibble. */
export function decodeGen1Source312(bytes: string[]): DecodedSignal[] {
  if (!has(bytes, 3)) {
    return [{ name: 'JLR Gear', value: 'Unknown', description: 'D4 missing' }]
  }
  const d4 = parseInt(bytes[3], 16)
  const gearCode = Number.isFinite(d4) ? d4 >> 4 : -1
  const gear = Number.isFinite(d4) ? decodeGen1HighNibble(d4) : 'Unknown'
  const d8 = has(bytes, 7) ? bytes[7] : '—'
  return [
    { name: 'JLR Gear', value: gear, description: 'from D4 high nibble' },
    { name: 'Gear Code (D4>>4)', value: gearCode < 0 ? '—' : gearCode },
    { name: 'D4 raw', value: bytes[3] },
    { name: 'Counter/Checksum D8', value: d8 },
  ]
}

/** Gen1 gear-knob control — 0x3F3. Gear from D7 bitmask, D8 park flag. */
export function decodeGen1Control3F3(bytes: string[]): DecodedSignal[] {
  const d3 = has(bytes, 2) ? bytes[2] : '—'
  const d4 = has(bytes, 3) ? bytes[3] : '—'
  const d7 = has(bytes, 6) ? bytes[6] : '—'
  const d8 = has(bytes, 7) ? bytes[7] : '—'
  const gear = has(bytes, 6) ? decodeGearBitmask(bytes[6]) : 'Unknown'
  const parkFlag = has(bytes, 7)
    ? parseInt(bytes[7], 16) === 0x80
      ? 'Park (80)'
      : 'Not Park (00)'
    : '—'
  return [
    { name: 'JLR Gear', value: gear, description: 'from D7 gear bitmask' },
    { name: 'Gear Bitmask D7', value: d7, description: '00=P 01=R 02=N 04=D 08=S' },
    { name: 'Park Flag D8', value: d8, description: parkFlag },
    { name: 'Counter D3', value: d3 },
    { name: 'Counter/derived D4', value: d4 },
  ]
}

// ---------------------------------------------------------------------------
// Known-id registry + top-level dispatch
// ---------------------------------------------------------------------------

export interface KnownJlrId {
  id: string // normalized
  generation: JlrGeneration
  label: string
  group: 'gen2' | 'gen1' | 'other'
  fullyDecoded: boolean
}

/** Every id this app recognizes, with display metadata. */
export const KNOWN_JLR_IDS: KnownJlrId[] = [
  { id: '02C', generation: 'Gen2', label: 'Gen2 gear knob control', group: 'gen2', fullyDecoded: true },
  { id: '0E0', generation: 'Gen2', label: 'Gen2 source/status/counter/checksum candidate', group: 'gen2', fullyDecoded: false },
  { id: '312', generation: 'Gen1', label: 'Gen1 gear source/status', group: 'gen1', fullyDecoded: true },
  { id: '3F3', generation: 'Gen1', label: 'Gen1 gear knob control', group: 'gen1', fullyDecoded: true },
  { id: '2A0', generation: 'Gen1', label: 'JLR Gen1 wake/status candidate', group: 'other', fullyDecoded: false },
  { id: '422', generation: 'Gen1', label: 'JLR Gen1/GenX status candidate', group: 'other', fullyDecoded: false },
  { id: '299', generation: 'Gen1', label: 'JLR Gen1 secondary status candidate', group: 'other', fullyDecoded: false },
]

const KNOWN_BY_ID = new Map(KNOWN_JLR_IDS.map((k) => [k.id, k]))

export function knownJlrId(idNormalized: string): KnownJlrId | undefined {
  return KNOWN_BY_ID.get(idNormalized)
}

export function isKnownJlrId(idNormalized: string): boolean {
  return KNOWN_BY_ID.has(idNormalized)
}

/**
 * Decode any known JLR message. `id` may be in any raw format; it is normalized
 * here. `bytes` are hex strings (any padding); they are normalized too. Returns
 * null for ids we don't recognize. Always safe with short/missing byte arrays.
 */
export function decodeKnownJlrMessage(
  id: string,
  bytes: string[],
): DecodedJlrMessage | null {
  const norm = normalizeCanId(id)
  const known = KNOWN_BY_ID.get(norm)
  if (!known) return null
  const b = (bytes ?? []).map((x) => normalizeHexByte(x))

  let signals: DecodedSignal[]
  let gear: JlrGear | undefined

  switch (norm) {
    case '02C':
      signals = decodeGen2Gear02C(b)
      gear = has(b, 6) ? decodeGearBitmask(b[6]) : 'Unknown'
      break
    case '0E0':
      signals = decodeGen2Status0E0(b)
      break
    case '312':
      signals = decodeGen1Source312(b)
      gear = has(b, 3) ? decodeGen1HighNibble(parseInt(b[3], 16)) : 'Unknown'
      break
    case '3F3':
      signals = decodeGen1Control3F3(b)
      gear = has(b, 6) ? decodeGearBitmask(b[6]) : 'Unknown'
      break
    default:
      // recognized candidate — labelled, not decoded
      signals = [
        { name: 'Status', value: 'candidate / not fully decoded yet' },
        { name: 'Raw bytes', value: b.join(' ') || '—' },
      ]
  }

  return {
    id: norm,
    generation: known.generation,
    messageType: known.label,
    gear,
    isFullyDecoded: known.fullyDecoded,
    signals,
  }
}
