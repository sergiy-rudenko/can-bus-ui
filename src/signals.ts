import type { SignalDef } from './types'

/**
 * ============================================================================
 *  HONEST SIGNAL MAP — what's actually decodable in this capture.
 * ============================================================================
 *  A 2015 Land Rover LR4 uses proprietary JLR CAN messages. There is NO public
 *  DBC. The earlier version of this file SEEDED GUESSES (RPM on 295, coolant on
 *  24B, throttle on 280, steering on 217). Those were WRONG: the sample log was
 *  captured with the ENGINE OFF (ignition/accessory only), so there is no RPM,
 *  coolant, or throttle data in it at all. Decoding 295's rolling counter as a
 *  16-bit value produced a fake "~3876 RPM" — a textbook reverse-engineering
 *  trap. Those guesses have been REMOVED, not replaced with new ones.
 *
 *  What remains:
 *   - VERIFIED COUNTERS (293, 257): sequence counters, not sensors. They prove
 *     the decode pipeline works end-to-end. category 'counter', no unit.
 *   - UNMAPPED powertrain gauges (RPM, coolant, throttle, steering): kept on the
 *     dashboard ONLY to read '—', so it's visible that they aren't present.
 *     They decode nothing. category 'unmapped'.
 *
 *  Use the Analyzer to find real signals: its classifier flags which IDs are
 *  CANDIDATEs (genuinely dynamic) vs mere counters, and the inspector lets you
 *  confirm one and "Save as signal".
 * ============================================================================
 */
export const DEFAULT_SIGNALS: SignalDef[] = [
  // --- verified counters: real values, but deliberately NOT physical signals ---
  {
    id: '293',
    name: 'Sequence Counter A',
    byteOffset: 1,
    length: 1,
    byteOrder: 'big',
    scale: 1,
    offset: 0,
    unit: '',
    min: 0,
    max: 14,
    category: 'counter',
    display: 'numeric',
  },
  {
    id: '257',
    name: 'Sequence Counter B',
    byteOffset: 3,
    length: 1,
    byteOrder: 'big',
    scale: 1,
    offset: 0,
    unit: '',
    min: 0,
    max: 14,
    category: 'counter',
    display: 'numeric',
  },

  // --- powertrain gauges kept as UNMAPPED so it's obvious they're absent ---
  // These decode NOTHING (category 'unmapped' → always '—'). The ids below are
  // only where they were once wrongly guessed; left blank to avoid implying a map.
  {
    id: '',
    name: 'Engine RPM',
    byteOffset: 0,
    length: 2,
    byteOrder: 'big',
    scale: 1,
    offset: 0,
    unit: 'rpm',
    min: 0,
    max: 7000,
    category: 'unmapped',
    display: 'radial',
  },
  {
    id: '',
    name: 'Vehicle Speed',
    byteOffset: 0,
    length: 1,
    byteOrder: 'big',
    scale: 1,
    offset: 0,
    unit: 'km/h',
    min: 0,
    max: 220,
    category: 'unmapped',
    display: 'radial',
  },
  {
    id: '',
    name: 'Coolant Temp',
    byteOffset: 0,
    length: 1,
    byteOrder: 'big',
    scale: 1,
    offset: 0,
    unit: '°C',
    min: -40,
    max: 130,
    category: 'unmapped',
    display: 'bar',
  },
  {
    id: '',
    name: 'Throttle / Pedal',
    byteOffset: 0,
    length: 1,
    byteOrder: 'big',
    scale: 1,
    offset: 0,
    unit: '%',
    min: 0,
    max: 100,
    category: 'unmapped',
    display: 'bar',
  },
  {
    id: '',
    name: 'Steering Angle',
    byteOffset: 0,
    length: 2,
    byteOrder: 'big',
    scale: 1,
    offset: 0,
    unit: '°',
    min: -540,
    max: 540,
    category: 'unmapped',
    display: 'radial',
  },
]
