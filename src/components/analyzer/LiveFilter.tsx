import { useMemo, useState } from 'react'
import { useStore } from '../../store'
import { idToHex } from '../../types'
import { decodeFrame } from '../../lib/jlrAnalysis'
import { GearBadge } from '../jlr/GearBadge'

const WINDOW = 250

export function LiveFilter({
  selectedIds,
  onToggleId,
}: {
  selectedIds: Set<number>
  onToggleId: (id: number) => void
}) {
  const log = useStore((s) => s.log)
  const stats = useStore((s) => s.stats)
  const cursorT = useStore((s) => s.cursorT)
  const [search, setSearch] = useState('')
  const [follow, setFollow] = useState(true)

  const frames = useMemo(() => {
    if (!log) return []
    const { ids, t, data, len, count } = log
    const useFilter = selectedIds.size > 0
    const q = search.trim().toUpperCase()

    // Find anchor index: when following the replay cursor, the latest frame
    // at or before cursorT; otherwise the end of the log.
    let anchor = count - 1
    if (follow) {
      // binary search last t <= cursorT
      let lo = 0
      let hi = count - 1
      if (cursorT < t[0]) anchor = 0
      else {
        while (lo < hi) {
          const mid = (lo + hi + 1) >> 1
          if (t[mid] <= cursorT) lo = mid
          else hi = mid - 1
        }
        anchor = lo
      }
    }

    const out: {
      i: number
      t: number
      id: number
      hex: string
      len: number
    }[] = []
    for (let i = anchor; i >= 0 && out.length < WINDOW; i--) {
      const id = ids[i]
      if (useFilter && !selectedIds.has(id)) continue
      let hex = ''
      for (let b = 0; b < len[i]; b++)
        hex += data[i * 8 + b].toString(16).toUpperCase().padStart(2, '0')
      if (q && !hex.includes(q) && !idToHex(id).includes(q)) continue
      out.push({ i, t: t[i], id, hex, len: len[i] })
    }
    return out
  }, [log, selectedIds, search, follow, cursorT])

  if (!log) return null

  return (
    <div className="livefilter panel">
      <div className="lf-head">
        <h3>Frame Stream</h3>
        <input
          type="text"
          placeholder="search hex / id"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 130 }}
        />
        <button
          className={`btn ${follow ? 'active' : ''}`}
          onClick={() => setFollow((f) => !f)}
          title="Follow the Dashboard replay cursor"
        >
          {follow ? '⦿ Follow cursor' : '⊙ Tail end'}
        </button>
      </div>

      <div className="lf-chips">
        {stats.slice(0, 28).map((s) => (
          <button
            key={s.id}
            className={`lf-chip mono ${selectedIds.has(s.id) ? 'on' : ''}`}
            onClick={() => onToggleId(s.id)}
          >
            {idToHex(s.id)}
          </button>
        ))}
      </div>

      <div className="lf-stream mono">
        <div className="lf-row lf-rowhead">
          <span className="lf-t">t (rel)</span>
          <span className="lf-id">id</span>
          <span className="lf-data">data</span>
        </div>
        {frames.map((f) => {
          const jlr = decodeFrame(log, f.i)
          return (
            <div key={f.i} className="lf-row">
              <span className="lf-t">{(f.t - log.t0).toFixed(3)}</span>
              <span className="lf-id inv-id">{idToHex(f.id)}</span>
              <span className="lf-data">
                {jlr?.gear && jlr.gear !== 'Unknown' && (
                  <GearBadge gear={jlr.gear} size="sm" />
                )}{' '}
                {f.hex || '—'}
              </span>
            </div>
          )
        })}
        {frames.length === 0 && <div className="dash-empty">No matching frames.</div>}
      </div>
    </div>
  )
}
