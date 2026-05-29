import type { ParsedLog } from '../types'
import { idToHex } from '../types'
import {
  decodeKnownJlrMessage,
  isKnownJlrId,
  knownJlrId,
  KNOWN_JLR_IDS,
  type DecodedJlrMessage,
  type JlrGear,
} from './jlrDecoders'

/** Hex byte strings (2-char, uppercase) for one frame, length = payload len. */
export function frameBytesHex(log: ParsedLog, i: number): string[] {
  const n = log.len[i]
  const out: string[] = []
  for (let b = 0; b < n; b++) {
    out.push(log.data[i * 8 + b].toString(16).toUpperCase().padStart(2, '0'))
  }
  return out
}

/** Decode the JLR message for frame `i`, or null if its id isn't a known JLR id. */
export function decodeFrame(log: ParsedLog, i: number): DecodedJlrMessage | null {
  const idNorm = idToHex(log.ids[i])
  if (!isKnownJlrId(idNorm)) return null
  return decodeKnownJlrMessage(idNorm, frameBytesHex(log, i))
}

export interface GearChange {
  frameIndex: number
  t: number
  idNorm: string
  source: string // e.g. "02C Gen2 control"
  gear: JlrGear
}

export interface JlrAnalysis {
  counts: Record<string, number> // normalized id -> frame count (known ids only)
  totalKnown: number
  lastGear: JlrGear | null
  uniqueGears: JlrGear[]
  gearChanges: GearChange[]
  hasAnyJlr: boolean
}

// ids that actually carry a gear value
const GEAR_IDS = new Set(['02C', '312', '3F3'])

function sourceLabel(idNorm: string): string {
  const k = knownJlrId(idNorm)
  if (idNorm === '02C') return '02C Gen2 control'
  if (idNorm === '312') return '312 Gen1 source'
  if (idNorm === '3F3') return '3F3 Gen1 control'
  return `${idNorm}${k ? ` ${k.generation}` : ''}`
}

/**
 * Single ordered pass over the log:
 *  - counts frames per known JLR id
 *  - derives gear at each gear-bearing frame
 *  - records a gear-change entry ONLY when the detected gear differs from the
 *    previously emitted gear (no repeated frames)
 */
export function analyzeJlr(log: ParsedLog): JlrAnalysis {
  const counts: Record<string, number> = {}
  for (const k of KNOWN_JLR_IDS) counts[k.id] = 0

  const gearChanges: GearChange[] = []
  const uniqueSet = new Set<JlrGear>()
  let lastEmittedGear: JlrGear | null = null
  let lastGear: JlrGear | null = null
  let totalKnown = 0

  for (let i = 0; i < log.count; i++) {
    const idNorm = idToHex(log.ids[i])
    if (!isKnownJlrId(idNorm)) continue
    totalKnown++
    counts[idNorm] = (counts[idNorm] ?? 0) + 1

    if (!GEAR_IDS.has(idNorm)) continue
    const decoded = decodeKnownJlrMessage(idNorm, frameBytesHex(log, i))
    const gear = decoded?.gear
    if (!gear || gear === 'Unknown') continue

    lastGear = gear
    uniqueSet.add(gear)
    if (gear !== lastEmittedGear) {
      gearChanges.push({
        frameIndex: i,
        t: log.t[i],
        idNorm,
        source: sourceLabel(idNorm),
        gear,
      })
      lastEmittedGear = gear
    }
  }

  // preserve canonical gear order for the unique list
  const order: JlrGear[] = ['Park', 'Reverse', 'Neutral', 'Drive', 'Sport']
  const uniqueGears = order.filter((g) => uniqueSet.has(g))

  return {
    counts,
    totalKnown,
    lastGear,
    uniqueGears,
    gearChanges,
    hasAnyJlr: totalKnown > 0,
  }
}
