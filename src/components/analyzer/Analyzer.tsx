import { useMemo, useState } from 'react'
import { useStore } from '../../store'
import { candidateRank } from '../../lib/classify'
import { IdInventory } from './IdInventory'
import { ByteTimeline } from './ByteTimeline'
import { ByteInspector } from './ByteInspector'
import { LiveFilter } from './LiveFilter'

export function Analyzer() {
  const stats = useStore((s) => s.stats)
  const classification = useStore((s) => s.classification)
  // default to the strongest CANDIDATE (most worth investigating)
  const topCandidate = useMemo(() => {
    let best: number | null = null
    let bestRank = -Infinity
    for (const c of classification.values()) {
      const r = candidateRank(c)
      if (r > bestRank) {
        bestRank = r
        best = c.id
      }
    }
    return best
  }, [classification])
  const [selected, setSelected] = useState<number | null>(topCandidate ?? stats[0]?.id ?? null)
  const [filterIds, setFilterIds] = useState<Set<number>>(new Set())

  const toggleId = (id: number) =>
    setFilterIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const selectId = (id: number) => {
    setSelected(id)
  }

  return (
    <div className="analyzer">
      <div className="dash-bar">
        <h2 className="dash-title">Reverse-Engineering Analyzer</h2>
        <span className="badge muted">
          find signals by watching which bytes move
        </span>
      </div>

      <div className="analyzer-grid">
        <div className="analyzer-col-left">
          <IdInventory selected={selected} onSelect={selectId} />
          <LiveFilter selectedIds={filterIds} onToggleId={toggleId} />
        </div>

        <div className="analyzer-col-right">
          {selected !== null ? (
            <>
              <ByteTimeline id={selected} />
              <ByteInspector id={selected} />
            </>
          ) : (
            <div className="panel dash-empty">
              Select an arbitration ID to inspect its bytes.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
