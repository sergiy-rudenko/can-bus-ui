/**
 * Decoder tests — run with:  npm run test:jlr
 * Pure assertions (no test framework). Verifies the confirmed sample payloads
 * from the JLR gear-knob research logs.
 */
import {
  normalizeCanId,
  normalizeHexByte,
  decodeGearBitmask,
  decodeKnownJlrMessage,
  type DecodedJlrMessage,
  type JlrGear,
} from './jlrDecoders'

let passed = 0
const failures: string[] = []

function eq(label: string, actual: unknown, expected: unknown): void {
  if (actual === expected) {
    passed++
  } else {
    failures.push(`FAIL ${label}: got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`)
  }
}

function bytes(s: string): string[] {
  return s.trim().split(/\s+/)
}

function gearOf(id: string, payload: string): JlrGear | undefined {
  const d: DecodedJlrMessage | null = decodeKnownJlrMessage(id, bytes(payload))
  return d?.gear
}

export function runJlrTests(): { passed: number; failed: number } {
  // ---- normalizeCanId ----
  eq('id 0000002C', normalizeCanId('0000002C'), '02C')
  eq('id 0x02c', normalizeCanId('0x02c'), '02C')
  eq('id 2C', normalizeCanId('2C'), '02C')
  eq('id 000000E0', normalizeCanId('000000E0'), '0E0')
  eq('id 0.00E+00 (excel)', normalizeCanId('0.00E+00'), '0E0')
  eq('id 00000312', normalizeCanId('00000312'), '312')
  eq('id 000003F3', normalizeCanId('000003F3'), '3F3')
  eq('id 312', normalizeCanId('312'), '312')
  eq('id 422', normalizeCanId('422'), '422')
  eq('id 0x312', normalizeCanId('0x312'), '312')

  // ---- normalizeHexByte ----
  eq('byte 0', normalizeHexByte('0'), '00')
  eq('byte 8', normalizeHexByte('8'), '08')
  eq('byte a', normalizeHexByte('a'), '0A')
  eq('byte FF', normalizeHexByte('FF'), 'FF')
  eq('byte num 8', normalizeHexByte(8), '08')
  eq('byte undefined', normalizeHexByte(undefined), '00')
  eq('byte blank', normalizeHexByte('  '), '00')

  // ---- decodeGearBitmask ----
  eq('bitmask 00', decodeGearBitmask('00'), 'Park')
  eq('bitmask 01', decodeGearBitmask('01'), 'Reverse')
  eq('bitmask 02', decodeGearBitmask('02'), 'Neutral')
  eq('bitmask 04', decodeGearBitmask('04'), 'Drive')
  eq('bitmask 08', decodeGearBitmask('08'), 'Sport')
  eq('bitmask FF', decodeGearBitmask('FF'), 'Unknown')

  // ---- Gen2 0x02C (gear from D7) ----
  eq('02C Park', gearOf('0x02C', '1E 00 2F 52 00 21 00 80'), 'Park')
  eq('02C Reverse', gearOf('02C', '1E 00 2F 40 00 67 01 00'), 'Reverse')
  eq('02C Neutral', gearOf('0000002C', '1E 00 2F 41 00 FB 02 00'), 'Neutral')
  eq('02C Drive', gearOf('02C', '1E 00 2F 44 0B E8 04 00'), 'Drive')
  eq('02C Sport', gearOf('02C', '1E 00 2F 44 0B E2 08 00'), 'Sport')
  // D4=44 is shared by Drive and Sport — D7 must disambiguate
  eq('02C D4=44 Drive vs Sport', gearOf('02C', '1E 00 2F 44 0B E8 04 00'), 'Drive')

  // unpadded bytes (as seen in "Knob In Sport.csv")
  eq('02C Sport unpadded', gearOf('0000002C', '1E 0 2F 44 9B E3 8 0'), 'Sport')

  // ---- Gen2 0x0E0 (not fully decoded) ----
  const e0 = decodeKnownJlrMessage('000000E0', bytes('00 00 00 0C 0F 00 00 7F'))
  eq('0E0 known', e0 !== null, true)
  eq('0E0 not fully decoded', e0?.isFullyDecoded, false)
  eq('0E0 generation', e0?.generation, 'Gen2')
  eq('0E0 no gear', e0?.gear, undefined)
  eq('0E0 via excel id', decodeKnownJlrMessage('0.00E+00', bytes('00 00 00 0C 0F 00 00 7F'))?.id, '0E0')

  // ---- Gen1 0x312 (gear from D4 high nibble) ----
  eq('312 Park', gearOf('00000312', '00 10 8F 00 00 FF 00 01'), 'Park')
  eq('312 Reverse', gearOf('312', '00 10 8E 10 00 FF 00 02'), 'Reverse')
  eq('312 Neutral', gearOf('312', '00 10 8D 20 00 FF 00 03'), 'Neutral')
  eq('312 Drive', gearOf('312', '00 10 8C 30 00 FF 00 04'), 'Drive')
  eq('312 Sport', gearOf('312', '00 10 88 70 00 FF 00 08'), 'Sport')

  // ---- Gen1 0x3F3 (gear from D7) ----
  eq('3F3 Park', gearOf('000003F3', '5C 66 00 82 FF 7F 00 80'), 'Park')
  eq('3F3 Reverse', gearOf('3F3', '7C 24 00 03 FE FF 01 00'), 'Reverse')
  eq('3F3 Neutral', gearOf('3F3', '7C 25 00 04 FD FF 02 00'), 'Neutral')
  eq('3F3 Drive', gearOf('3F3', '7C 24 00 06 FB FF 04 00'), 'Drive')
  eq('3F3 Sport', gearOf('3F3', '7C 24 00 0A F7 FF 08 00'), 'Sport')

  // ---- candidates: labelled, not decoded ----
  for (const id of ['2A0', '422', '299']) {
    const d = decodeKnownJlrMessage(id, bytes('00 00 00 00 00 00 00 60'))
    eq(`${id} known`, d !== null, true)
    eq(`${id} not fully decoded`, d?.isFullyDecoded, false)
    eq(`${id} no gear`, d?.gear, undefined)
  }

  // ---- unknown id ----
  eq('unknown id returns null', decodeKnownJlrMessage('7FF', bytes('00')), null)

  // ---- safety: short / missing bytes => Unknown, no throw ----
  eq('02C empty bytes', gearOf('02C', ''), 'Unknown')
  eq('312 missing D4', decodeKnownJlrMessage('312', bytes('00 10'))?.gear, 'Unknown')

  const failed = failures.length
  if (failed) {
    console.error(`\n${failures.join('\n')}`)
    console.error(`\n❌ JLR decoder tests: ${passed} passed, ${failed} FAILED`)
  } else {
    console.log(`✅ JLR decoder tests: ${passed} passed, 0 failed`)
  }
  return { passed, failed }
}

// Auto-run when executed directly (vite-node). Throws on failure so the process
// exits non-zero. Never runs as part of the app bundle (nothing imports this).
const { failed } = runJlrTests()
if (failed > 0) throw new Error(`${failed} JLR decoder test(s) failed`)
