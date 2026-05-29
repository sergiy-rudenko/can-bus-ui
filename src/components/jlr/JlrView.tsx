import { useMemo, useState } from 'react'
import { useStore } from '../../store'
import { idToHex } from '../../types'
import {
  KNOWN_JLR_IDS,
  knownJlrId,
  type DecodedJlrMessage,
} from '../../lib/jlrDecoders'
import { analyzeJlr, decodeFrame } from '../../lib/jlrAnalysis'
import { GearBadge } from './GearBadge'

type Group = 'gen2' | 'gen1' | 'other'
const FRAME_LIMIT = 400

const GROUP_LABEL: Record<Group, string> = {
  gen2: 'Gen2 · 02C, 0E0',
  gen1: 'Gen1 · 312, 3F3',
  other: 'Other candidates · 2A0, 422, 299',
}

export function JlrView() {
  const log = useStore((s) => s.log)
  const [groups, setGroups] = useState<Record<Group, boolean>>({
    gen2: true,
    gen1: true,
    other: true,
  })

  const analysis = useMemo(() => (log ? analyzeJlr(log) : null), [log])

  // decoded frame stream, filtered by enabled groups (capped for perf)
  const frames = useMemo(() => {
    if (!log) return { rows: [] as { i: number; t: number; d: DecodedJlrMessage }[], truncated: false }
    const rows: { i: number; t: number; d: DecodedJlrMessage }[] = []
    let truncated = false
    for (let i = 0; i < log.count; i++) {
      const idNorm = idToHex(log.ids[i])
      const known = knownJlrId(idNorm)
      if (!known || !groups[known.group]) continue
      if (rows.length >= FRAME_LIMIT) {
        truncated = true
        break
      }
      const d = decodeFrame(log, i)
      if (d) rows.push({ i, t: log.t[i], d })
    }
    return { rows, truncated }
  }, [log, groups])

  if (!log || !analysis) return null
  const t0 = log.t0

  if (!analysis.hasAnyJlr) {
    return (
      <div className="jlr">
        <div className="dash-bar">
          <h2 className="dash-title">JLR Gear Decoder</h2>
          <span className="badge muted">read-only · decode only</span>
        </div>
        <div className="panel dash-empty">
          No known JLR gear-knob messages (02C, 0E0, 312, 3F3, 2A0, 422, 299) were
          found in this log. Load a Gen1/Gen2 gear-knob capture to see decoded gears.
        </div>
      </div>
    )
  }

  const toggle = (g: Group) => setGroups((p) => ({ ...p, [g]: !p[g] }))

  return (
    <div className="jlr">
      <div className="dash-bar">
        <h2 className="dash-title">JLR Gear Decoder</h2>
        <span className="badge muted">read-only · decode only · never transmits</span>
      </div>

      {/* ---------- summary panel ---------- */}
      <section className="jlr-summary panel">
        <div className="jlr-lastgear">
          <span className="label">Last detected gear</span>
          <GearBadge gear={analysis.lastGear ?? 'Unknown'} size="lg" />
          <div className="jlr-unique">
            <span className="label">Gears found</span>
            <div className="jlr-unique-list">
              {analysis.uniqueGears.length ? (
                analysis.uniqueGears.map((g) => <GearBadge key={g} gear={g} size="sm" />)
              ) : (
                <span className="dash-empty">none</span>
              )}
            </div>
          </div>
        </div>

        <div className="jlr-counts">
          <span className="label">Known JLR message counts</span>
          <div className="jlr-count-grid">
            {KNOWN_JLR_IDS.map((k) => {
              const n = analysis.counts[k.id] ?? 0
              return (
                <div key={k.id} className={`jlr-count-cell ${n ? '' : 'zero'}`}>
                  <div className="jlr-count-id mono">
                    {k.id}
                    <span className={`gen-tag gen-${k.generation}`}>{k.generation}</span>
                    {!k.fullyDecoded && <span className="cand-tag">candidate</span>}
                  </div>
                  <div className="jlr-count-n mono">{n.toLocaleString()}</div>
                  <div className="jlr-count-label">{k.label}</div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ---------- gear change timeline ---------- */}
      <section className="jlr-timeline panel">
        <div className="label dash-section-label">
          Gear changes ({analysis.gearChanges.length}) — only transitions, not repeats
        </div>
        {analysis.gearChanges.length === 0 ? (
          <div className="dash-empty">No gear transitions detected.</div>
        ) : (
          <ol className="jlr-changes">
            {analysis.gearChanges.map((c, idx) => (
              <li key={idx} className="jlr-change">
                <span className="jlr-change-idx mono">#{c.frameIndex}</span>
                <span className="jlr-change-t mono">{(c.t - t0).toFixed(3)}s</span>
                <GearBadge gear={c.gear} size="sm" />
                <span className="jlr-change-src mono">{c.source}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* ---------- filters ---------- */}
      <div className="jlr-filters">
        <span className="label">Show:</span>
        {(['gen2', 'gen1', 'other'] as Group[]).map((g) => (
          <button
            key={g}
            className={`btn ${groups[g] ? 'active' : ''}`}
            onClick={() => toggle(g)}
          >
            {GROUP_LABEL[g]}
          </button>
        ))}
      </div>

      {/* ---------- decoded frame stream ---------- */}
      <section className="jlr-stream panel">
        <div className="label dash-section-label">
          Decoded frames {frames.truncated && `(first ${FRAME_LIMIT} shown)`}
        </div>
        <div className="jlr-frames">
          {frames.rows.map(({ i, t, d }) => (
            <div key={i} className="jlr-frame">
              <div className="jlr-frame-head">
                <span className="jlr-frame-idx mono">#{i}</span>
                <span className="jlr-frame-t mono">{(t - t0).toFixed(3)}s</span>
                <span className="mono inv-id">{d.id}</span>
                <span className={`gen-tag gen-${d.generation}`}>{d.generation}</span>
                {d.gear && <GearBadge gear={d.gear} size="sm" />}
                {!d.isFullyDecoded && <span className="cand-tag">not fully decoded</span>}
                <span className="jlr-frame-type">{d.messageType}</span>
              </div>
              <div className="jlr-frame-signals">
                {d.signals
                  .filter((s) => s.name !== 'JLR Gear')
                  .map((s, si) => (
                    <span key={si} className="jlr-sig mono" title={s.description}>
                      <span className="jlr-sig-name">{s.name}</span>
                      <span className="jlr-sig-val">
                        {s.value}
                        {s.unit ? ` ${s.unit}` : ''}
                      </span>
                    </span>
                  ))}
              </div>
            </div>
          ))}
          {frames.rows.length === 0 && (
            <div className="dash-empty">No frames match the selected filters.</div>
          )}
        </div>
      </section>
    </div>
  )
}
