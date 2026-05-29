import { useEffect, useRef } from 'react'

interface Props {
  value: number | null
  min: number
  max: number
  unit: string
  label: string
  guessed: boolean
  redlineFrac?: number // 0..1, where the red zone begins
  size?: number
}

const START = Math.PI * 0.75 // 135deg
const SWEEP = Math.PI * 1.5 // 270deg

/**
 * Real-instrument-cluster radial gauge. Needle is smoothed toward the target
 * value with requestAnimationFrame (critically-damped-ish lerp).
 */
export function RadialGauge({
  value,
  min,
  max,
  unit,
  label,
  guessed,
  redlineFrac = 0.85,
  size = 200,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const displayRef = useRef<number>(min)
  const targetRef = useRef<number>(value ?? min)
  const rafRef = useRef<number>(0)
  const numRef = useRef<HTMLDivElement>(null)

  targetRef.current = value ?? min

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const css = getComputedStyle(document.documentElement)
    const accent = css.getPropertyValue('--accent').trim() || '#ff9f1c'
    const redline = css.getPropertyValue('--redline').trim() || '#ff4d4d'
    const line = css.getPropertyValue('--line').trim() || '#262c35'
    const textDim = css.getPropertyValue('--text-faint').trim() || '#5d6671'
    const dpr = window.devicePixelRatio || 1

    canvas.width = size * dpr
    canvas.height = size * dpr
    canvas.style.width = `${size}px`
    canvas.style.height = `${size}px`
    const ctx = canvas.getContext('2d')!
    ctx.scale(dpr, dpr)

    const cx = size / 2
    const cy = size / 2
    const r = size / 2 - 14

    const frac = (v: number) => Math.max(0, Math.min(1, (v - min) / (max - min || 1)))

    function render() {
      // smooth needle toward target
      const target = targetRef.current
      displayRef.current += (target - displayRef.current) * 0.18
      if (Math.abs(target - displayRef.current) < (max - min) * 0.0005)
        displayRef.current = target
      const v = displayRef.current

      ctx.clearRect(0, 0, size, size)

      // track
      ctx.lineWidth = 8
      ctx.lineCap = 'round'
      ctx.strokeStyle = line
      ctx.beginPath()
      ctx.arc(cx, cy, r, START, START + SWEEP)
      ctx.stroke()

      // redline zone
      const rlStart = START + SWEEP * redlineFrac
      ctx.strokeStyle = redline + '88'
      ctx.beginPath()
      ctx.arc(cx, cy, r, rlStart, START + SWEEP)
      ctx.stroke()

      // ticks
      const ticks = 10
      for (let i = 0; i <= ticks; i++) {
        const a = START + (SWEEP * i) / ticks
        const inner = i % 5 === 0 ? r - 16 : r - 10
        const major = i % 5 === 0
        ctx.strokeStyle = major ? '#8a929c' : textDim
        ctx.lineWidth = major ? 2 : 1
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4))
        ctx.lineTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner)
        ctx.stroke()
      }

      const isUnmapped = value === null

      // value arc (glow)
      if (!isUnmapped) {
        const f = frac(v)
        const inRed = f >= redlineFrac
        ctx.strokeStyle = inRed ? redline : accent
        ctx.lineWidth = 8
        ctx.shadowColor = (inRed ? redline : accent) + 'cc'
        ctx.shadowBlur = 14
        ctx.beginPath()
        ctx.arc(cx, cy, r, START, START + SWEEP * f)
        ctx.stroke()
        ctx.shadowBlur = 0

        // needle
        const na = START + SWEEP * f
        ctx.strokeStyle = inRed ? redline : accent
        ctx.lineWidth = 3
        ctx.shadowColor = (inRed ? redline : accent) + 'aa'
        ctx.shadowBlur = 10
        ctx.beginPath()
        ctx.moveTo(cx - Math.cos(na) * 12, cy - Math.sin(na) * 12)
        ctx.lineTo(cx + Math.cos(na) * (r - 18), cy + Math.sin(na) * (r - 18))
        ctx.stroke()
        ctx.shadowBlur = 0

        // hub
        ctx.fillStyle = accent
        ctx.beginPath()
        ctx.arc(cx, cy, 5, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.fillStyle = textDim
        ctx.beginPath()
        ctx.arc(cx, cy, 4, 0, Math.PI * 2)
        ctx.fill()
      }

      // numeric readout (DOM, crisper than canvas text)
      if (numRef.current) {
        numRef.current.textContent = isUnmapped
          ? '—'
          : Math.abs(v) >= 100
            ? Math.round(v).toString()
            : v.toFixed(1)
      }

      if (Math.abs(target - displayRef.current) > 1e-6 && !isUnmapped) {
        rafRef.current = requestAnimationFrame(render)
      } else {
        rafRef.current = requestAnimationFrame(render)
      }
    }
    rafRef.current = requestAnimationFrame(render)
    return () => cancelAnimationFrame(rafRef.current)
  }, [min, max, size, redlineFrac, value])

  return (
    <div className="gauge radial">
      <canvas ref={canvasRef} />
      <div className="radial-center">
        <div ref={numRef} className="radial-value mono">
          —
        </div>
        <div className="radial-unit">{unit}</div>
      </div>
      <div className="gauge-label">
        {label}
        {guessed ? (
          <span className="badge" title="Unofficial reverse-engineered guess">
            guessed
          </span>
        ) : (
          <span className="badge muted">unmapped</span>
        )}
      </div>
    </div>
  )
}
