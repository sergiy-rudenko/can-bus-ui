import { useMemo, useState } from 'react'
import { useStore } from '../../store'
import { valueAt } from '../../lib/decode'
import { isDecodable } from '../../types'
import { RadialGauge } from './RadialGauge'
import { LinearBar } from './LinearBar'
import { NumericReadout } from './NumericReadout'
import { Timeline } from './Timeline'
import { SignalEditor } from './SignalEditor'
import { EngineOffBanner } from './EngineOffBanner'
import { LineChart } from '../charts/LineChart'

export function Dashboard() {
  const signals = useStore((s) => s.signals)
  const series = useStore((s) => s.series)
  const cursorT = useStore((s) => s.cursorT)
  const log = useStore((s) => s.log)
  const [editing, setEditing] = useState(false)

  // Resolve each signal's value at the cursor. UNMAPPED signals never decode —
  // they stay null and render '—'. We never compute a number for them.
  const values = useMemo(
    () =>
      signals.map((s, i) => {
        const ser = series[i]
        if (!isDecodable(s.category) || !ser || ser.count === 0) return null
        return valueAt(ser, cursorT)
      }),
    [signals, series, cursorT],
  )

  const radial = signals
    .map((s, i) => ({ s, i }))
    .filter((x) => (x.s.display ?? 'numeric') === 'radial')
  const bars = signals
    .map((s, i) => ({ s, i }))
    .filter((x) => (x.s.display ?? 'numeric') === 'bar')
  const numerics = signals
    .map((s, i) => ({ s, i }))
    .filter((x) => (x.s.display ?? 'numeric') === 'numeric')

  return (
    <div className="dashboard">
      <div className="dash-bar">
        <h2 className="dash-title">Digital Cockpit</h2>
        <div className="dash-bar-right">
          <span className="badge muted">no values are fabricated · unmapped = —</span>
          <button className="btn" onClick={() => setEditing(true)}>
            ✎ Signal Editor
          </button>
        </div>
      </div>

      <EngineOffBanner />

      <section className="dash-radials">
        {radial.map(({ s, i }) => (
          <div key={i} className="rise" style={{ animationDelay: `${i * 60}ms` }}>
            <RadialGauge
              value={values[i]}
              min={s.min}
              max={s.max}
              unit={s.unit}
              label={s.name}
              category={s.category}
            />
          </div>
        ))}
        {radial.length === 0 && (
          <div className="dash-empty">No radial signals configured.</div>
        )}
      </section>

      <div className="dash-grid">
        <section className="dash-bars panel">
          <div className="label dash-section-label">Bars &amp; percentages</div>
          {bars.map(({ s, i }) => (
            <div key={i} className="rise" style={{ animationDelay: `${i * 50}ms` }}>
              <LinearBar
                value={values[i]}
                min={s.min}
                max={s.max}
                unit={s.unit}
                label={s.name}
                category={s.category}
              />
            </div>
          ))}
          {bars.length === 0 && <div className="dash-empty">None.</div>}
        </section>

        <section className="dash-numerics panel">
          <div className="label dash-section-label">Readouts</div>
          <div className="numeric-grid">
            {numerics.map(({ s, i }) => (
              <NumericReadout
                key={i}
                value={values[i]}
                unit={s.unit}
                label={s.name}
                category={s.category}
              />
            ))}
            {numerics.length === 0 && <div className="dash-empty">None.</div>}
          </div>
        </section>
      </div>

      {/* sparkline strip: full series with replay cursor (decodable signals only) */}
      <section className="dash-spark panel">
        <div className="label dash-section-label">Signal traces (full log)</div>
        <div className="spark-grid">
          {signals.map((s, i) =>
            isDecodable(s.category) && series[i] && series[i].count > 0 ? (
              <div key={i} className="spark-cell">
                <div className="spark-head">
                  <span>{s.name}</span>
                  <span className="mono spark-now">
                    {values[i] === null
                      ? '—'
                      : `${values[i]!.toFixed(1)} ${s.unit}`}
                  </span>
                </div>
                <LineChart
                  series={series[i]}
                  height={70}
                  cursorT={cursorT}
                  yMin={s.min}
                  yMax={s.max}
                />
              </div>
            ) : null,
          )}
          {signals.every((s, i) => !(isDecodable(s.category) && series[i]?.count)) && (
            <div className="dash-empty">
              No decodable signals yet — only unmapped gauges. Use the Analyzer to
              find candidates.
            </div>
          )}
        </div>
      </section>

      {log && <Timeline />}

      {editing && <SignalEditor onClose={() => setEditing(false)} />}
    </div>
  )
}
