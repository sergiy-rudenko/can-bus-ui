import type { SignalDef } from './types'

/**
 * ============================================================================
 *  GUESSED SIGNAL MAP — read this before trusting a single number.
 * ============================================================================
 *  A 2015 Land Rover LR4 uses proprietary JLR CAN messages. There is NO public
 *  DBC. Every mapping below is an EDUCATED GUESS derived by eyeballing which
 *  bytes move and how. Scales/offsets are plausible placeholders, not truth.
 *
 *  Correct them freely — edit here, or use the Analyzer's bit/byte inspector
 *  ("Save as signal") to push a better mapping into this list at runtime.
 *
 *  `guessed: false` means "I can't confidently map this" — the dashboard will
 *  render it as UNMAPPED rather than fabricate a value.
 * ============================================================================
 */
export const DEFAULT_SIGNALS: SignalDef[] = [
  {
    id: '295',
    name: 'Engine RPM',
    byteOffset: 1,
    length: 2,
    byteOrder: 'big',
    scale: 0.25,
    offset: 0,
    unit: 'rpm',
    min: 0,
    max: 7000,
    guessed: true,
    display: 'radial',
  },
  {
    id: '20B',
    name: 'Vehicle Speed',
    byteOffset: 4,
    length: 1,
    byteOrder: 'big',
    scale: 1,
    offset: 0,
    unit: 'km/h',
    min: 0,
    max: 220,
    guessed: true,
    display: 'radial',
  },
  {
    id: '24B',
    name: 'Coolant Temp',
    byteOffset: 0,
    length: 1,
    byteOrder: 'big',
    scale: 0.75,
    offset: -48,
    unit: '°C',
    min: -40,
    max: 130,
    guessed: true,
    display: 'bar',
  },
  {
    id: '280',
    name: 'Throttle / Pedal',
    byteOffset: 2,
    length: 1,
    byteOrder: 'big',
    scale: 0.392, // 100/255 → approx %
    offset: 0,
    unit: '%',
    min: 0,
    max: 100,
    guessed: true,
    display: 'bar',
  },
  {
    id: '217',
    name: 'Steering Angle',
    byteOffset: 0,
    length: 2,
    byteOrder: 'big',
    scale: 0.1,
    offset: -819, // center the 16-bit field around 0
    unit: '°',
    min: -540,
    max: 540,
    guessed: true,
    display: 'radial',
  },
  {
    id: '293',
    name: 'Rolling Counter (sanity)',
    byteOffset: 1,
    length: 1,
    byteOrder: 'big',
    scale: 1,
    offset: 0,
    unit: '',
    min: 0,
    max: 255,
    guessed: true,
    display: 'numeric',
  },
  {
    id: '257',
    name: 'Counter B (sanity)',
    byteOffset: 3,
    length: 1,
    byteOrder: 'big',
    scale: 1,
    offset: 0,
    unit: '',
    min: 0,
    max: 255,
    guessed: true,
    display: 'numeric',
  },
  {
    // Intentionally unmapped: byte semantics unknown -> shown as UNMAPPED,
    // never as a fabricated number.
    id: '2A6',
    name: 'Boost Pressure',
    byteOffset: 1,
    length: 1,
    byteOrder: 'big',
    scale: 1,
    offset: 0,
    unit: 'kPa',
    min: 0,
    max: 250,
    guessed: false,
    display: 'bar',
  },
]
