import { useEffect, useRef } from 'react'
import type { SignalSeries } from '../../types'
import { downsampleMinMax } from '../../lib/downsample'

interface Props {
  series: SignalSeries
  height?: number
  color?: string
  /** optional vertical marker time (replay cursor) */
  cursorT?: number
  /** fixed y range; defaults to series min/max */
  yMin?: number
  yMax?: number
  fill?: boolean
  showAxis?: boolean
}

/**
 * Lightweight canvas line chart. Downsamples to ~2px buckets so it stays smooth
 * with hundreds of thousands of points. Redraws on resize via ResizeObserver.
 */
export function LineChart({
  series,
  height = 120,
  color = 'var(--accent)',
  cursorT,
  yMin,
  yMax,
  fill = true,
  showAxis = false,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    const accent =
      color.startsWith('var(') && typeof window !== 'undefined'
        ? getComputedStyle(document.documentElement)
            .getPropertyValue(color.slice(4, -1).trim())
            .trim() || '#ff9f1c'
        : color

    function draw() {
      if (!canvas || !wrap) return
      const dpr = window.devicePixelRatio || 1
      const w = wrap.clientWidth
      const h = height
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      const ctx = canvas.getContext('2d')!
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      const padL = showAxis ? 36 : 4
      const padR = 4
      const padT = 6
      const padB = showAxis ? 16 : 6
      const plotW = w - padL - padR
      const plotH = h - padT - padB

      const pts = downsampleMinMax(series, Math.max(2, Math.floor(plotW / 2)))
      if (pts.length === 0) {
        ctx.fillStyle = '#5d6671'
        ctx.font = '11px JetBrains Mono, monospace'
        ctx.fillText('no samples', padL, padT + plotH / 2)
        return
      }

      const t0 = series.t[0]
      const t1 = series.t[series.count - 1]
      const tSpan = Math.max(1e-9, t1 - t0)
      const lo = yMin ?? series.minV
      const hi = yMax ?? series.maxV
      const vSpan = Math.max(1e-9, hi - lo)

      const px = (t: number) => padL + ((t - t0) / tSpan) * plotW
      const py = (v: number) => padT + plotH - ((v - lo) / vSpan) * plotH

      // grid baseline
      ctx.strokeStyle = 'rgba(255,255,255,0.05)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(padL, padT + plotH)
      ctx.lineTo(padL + plotW, padT + plotH)
      ctx.stroke()

      // fill
      if (fill) {
        const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH)
        grad.addColorStop(0, accent + '40')
        grad.addColorStop(1, accent + '00')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.moveTo(px(pts[0].x), padT + plotH)
        for (const p of pts) ctx.lineTo(px(p.x), py(p.y))
        ctx.lineTo(px(pts[pts.length - 1].x), padT + plotH)
        ctx.closePath()
        ctx.fill()
      }

      // line
      ctx.strokeStyle = accent
      ctx.lineWidth = 1.5
      ctx.lineJoin = 'round'
      ctx.shadowColor = accent + '88'
      ctx.shadowBlur = 6
      ctx.beginPath()
      pts.forEach((p, i) => {
        const x = px(p.x)
        const y = py(p.y)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.stroke()
      ctx.shadowBlur = 0

      // axis labels
      if (showAxis) {
        ctx.fillStyle = '#9aa3af'
        ctx.font = '10px JetBrains Mono, monospace'
        ctx.textAlign = 'right'
        ctx.fillText(hi.toFixed(hi >= 100 ? 0 : 1), padL - 4, padT + 8)
        ctx.fillText(lo.toFixed(lo >= 100 ? 0 : 1), padL - 4, padT + plotH)
        ctx.textAlign = 'left'
      }

      // cursor marker
      if (cursorT !== undefined && cursorT >= t0 && cursorT <= t1) {
        const cx = px(cursorT)
        ctx.strokeStyle = '#ffffffaa'
        ctx.lineWidth = 1
        ctx.setLineDash([3, 3])
        ctx.beginPath()
        ctx.moveTo(cx, padT)
        ctx.lineTo(cx, padT + plotH)
        ctx.stroke()
        ctx.setLineDash([])
      }
    }

    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [series, height, color, cursorT, yMin, yMax, fill, showAxis])

  return (
    <div ref={wrapRef} className="linechart" style={{ height }}>
      <canvas ref={canvasRef} />
    </div>
  )
}
