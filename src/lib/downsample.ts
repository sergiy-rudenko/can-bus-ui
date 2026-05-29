import type { SignalSeries } from '../types'

export interface Pt {
  x: number
  y: number
}

/**
 * Min/max bucket downsample: for a target pixel width, split the series into
 * `width` buckets and emit the min and max sample of each (in time order).
 * Preserves spikes/volatility far better than naive striding, and caps the
 * point count at ~2*width regardless of input size.
 */
export function downsampleMinMax(
  series: SignalSeries,
  width: number,
  fromT?: number,
  toT?: number,
): Pt[] {
  const { t, v, count } = series
  if (count === 0) return []

  // optional time window
  let lo = 0
  let hi = count
  if (fromT !== undefined) {
    while (lo < count && t[lo] < fromT) lo++
  }
  if (toT !== undefined) {
    hi = lo
    while (hi < count && t[hi] <= toT) hi++
  }
  const span = hi - lo
  if (span <= 0) return []
  if (span <= width * 2) {
    const out: Pt[] = []
    for (let i = lo; i < hi; i++) {
      if (!Number.isNaN(v[i])) out.push({ x: t[i], y: v[i] })
    }
    return out
  }

  const bucket = span / width
  const out: Pt[] = []
  for (let b = 0; b < width; b++) {
    const s = lo + Math.floor(b * bucket)
    const e = lo + Math.floor((b + 1) * bucket)
    let minI = -1
    let maxI = -1
    let minV = Infinity
    let maxV = -Infinity
    for (let i = s; i < e; i++) {
      const val = v[i]
      if (Number.isNaN(val)) continue
      if (val < minV) {
        minV = val
        minI = i
      }
      if (val > maxV) {
        maxV = val
        maxI = i
      }
    }
    if (minI === -1) continue
    // emit in time order to keep the line monotonic in x
    const a = Math.min(minI, maxI)
    const c = Math.max(minI, maxI)
    out.push({ x: t[a], y: v[a] })
    if (c !== a) out.push({ x: t[c], y: v[c] })
  }
  return out
}
