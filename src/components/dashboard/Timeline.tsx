import { useStore } from '../../store'

const SPEEDS = [0.5, 1, 2, 5, 10, Infinity]

function fmtTime(t: number): string {
  // relative seconds with 1 decimal
  return `${t.toFixed(1)}s`
}

export function Timeline() {
  const log = useStore((s) => s.log)
  const cursorT = useStore((s) => s.cursorT)
  const playing = useStore((s) => s.playing)
  const speed = useStore((s) => s.speed)
  const togglePlay = useStore((s) => s.togglePlay)
  const setSpeed = useStore((s) => s.setSpeed)
  const seekFraction = useStore((s) => s.seekFraction)
  const stepFrames = useStore((s) => s.stepFrames)
  const setCursor = useStore((s) => s.setCursor)

  if (!log) return null
  const span = log.t1 - log.t0
  const frac = span > 0 ? (cursorT - log.t0) / span : 0
  const rel = cursorT - log.t0

  return (
    <div className="timeline panel">
      <div className="timeline-controls">
        <button
          className="btn"
          onClick={() => setCursor(log.t0)}
          title="Back to start"
        >
          ⏮
        </button>
        <button className="btn" onClick={() => stepFrames(-1)} title="−1s">
          ◀
        </button>
        <button
          className="btn primary play-btn"
          onClick={togglePlay}
          title={playing ? 'Pause' : 'Play'}
        >
          {playing ? '⏸ Pause' : '▶ Play'}
        </button>
        <button className="btn" onClick={() => stepFrames(1)} title="+1s">
          ▶
        </button>

        <div className="timeline-speed">
          <span className="label">Speed</span>
          {SPEEDS.map((s) => (
            <button
              key={s}
              className={`btn speed ${speed === s ? 'active' : ''}`}
              onClick={() => setSpeed(s)}
            >
              {s === Infinity ? '⊳ instant' : `${s}×`}
            </button>
          ))}
        </div>

        <div className="timeline-clock mono">
          {fmtTime(rel)} <span className="timeline-total">/ {fmtTime(span)}</span>
        </div>
      </div>

      <input
        className="timeline-scrub"
        type="range"
        min={0}
        max={1000}
        value={Math.round(frac * 1000)}
        onChange={(e) => seekFraction(Number(e.target.value) / 1000)}
      />
    </div>
  )
}
