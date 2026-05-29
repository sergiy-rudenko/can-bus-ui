import { useMemo, useState } from 'react'
import { useStore } from '../../store'
import { idToHex } from '../../types'
import { candidateRank, type IdKind } from '../../lib/classify'

type SortKey = 'class' | 'id' | 'count' | 'hz' | 'volatility'
type KindFilter = 'all' | IdKind

const KIND_LABEL: Record<IdKind, string> = {
  CANDIDATE: 'candidate',
  COUNTER: 'counter',
  STATIC: 'static',
}

export function IdInventory({
  selected,
  onSelect,
}: {
  selected: number | null
  onSelect: (id: number) => void
}) {
  const stats = useStore((s) => s.stats)
  const classification = useStore((s) => s.classification)
  const [sort, setSort] = useState<SortKey>('class')
  const [filter, setFilter] = useState('')
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')

  const rows = useMemo(() => {
    let r = stats
    if (filter.trim()) {
      const f = filter.trim().toUpperCase()
      r = r.filter((s) => idToHex(s.id).includes(f))
    }
    if (kindFilter !== 'all') {
      r = r.filter((s) => classification.get(s.id)?.kind === kindFilter)
    }
    const sorted = [...r]
    sorted.sort((a, b) => {
      if (sort === 'id') return a.id - b.id
      if (sort === 'hz') return b.hz - a.hz
      if (sort === 'count') return b.count - a.count
      if (sort === 'volatility') {
        const va = maxVol(a.byteChanges, a.len, a.count)
        const vb = maxVol(b.byteChanges, b.len, b.count)
        return vb - va
      }
      // 'class': CANDIDATE first, then #dynamic bytes, then Hz
      const ca = classification.get(a.id)
      const cb = classification.get(b.id)
      const ra = ca ? candidateRank(ca) : 0
      const rb = cb ? candidateRank(cb) : 0
      return rb - ra
    })
    return sorted
  }, [stats, classification, sort, filter, kindFilter])

  const counts = useMemo(() => {
    let cand = 0
    let cnt = 0
    let stat = 0
    for (const c of classification.values()) {
      if (c.kind === 'CANDIDATE') cand++
      else if (c.kind === 'COUNTER') cnt++
      else stat++
    }
    return { cand, cnt, stat }
  }, [classification])

  return (
    <div className="inventory panel">
      <div className="inventory-head">
        <h3>ID Inventory</h3>
        <input
          type="text"
          placeholder="filter id (hex)"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          style={{ width: 110 }}
        />
        <select
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value as KindFilter)}
          title="filter by behavior class"
        >
          <option value="all">all classes</option>
          <option value="CANDIDATE">candidates ({counts.cand})</option>
          <option value="COUNTER">counters ({counts.cnt})</option>
          <option value="STATIC">static ({counts.stat})</option>
        </select>
        <span className="label">{rows.length} ids</span>
      </div>

      <div className="inventory-legend">
        <span className="kind-badge CANDIDATE">candidate</span> genuinely dynamic ·{' '}
        <span className="kind-badge COUNTER">counter</span> sequence clock, not a
        sensor · <span className="kind-badge STATIC">static</span> config/enum
      </div>

      <div className="inventory-scroll">
        <table className="inventory-table mono">
          <thead>
            <tr>
              <th onClick={() => setSort('class')} className="sortable">
                Class {sort === 'class' && '▾'}
              </th>
              <th onClick={() => setSort('id')} className="sortable">
                ID {sort === 'id' && '▾'}
              </th>
              <th onClick={() => setSort('count')} className="sortable">
                Count {sort === 'count' && '▾'}
              </th>
              <th onClick={() => setSort('hz')} className="sortable">
                Hz {sort === 'hz' && '▾'}
              </th>
              <th onClick={() => setSort('volatility')} className="sortable">
                Per-byte volatility {sort === 'volatility' && '▾'}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const isSel = s.id === selected
              const cls = classification.get(s.id)
              const kind = cls?.kind ?? 'STATIC'
              return (
                <tr
                  key={s.id}
                  className={isSel ? 'sel' : ''}
                  onClick={() => onSelect(s.id)}
                >
                  <td>
                    <span className={`kind-badge ${kind}`}>{KIND_LABEL[kind]}</span>
                  </td>
                  <td className="inv-id">{idToHex(s.id)}</td>
                  <td>{s.count.toLocaleString()}</td>
                  <td>{s.hz.toFixed(1)}</td>
                  <td>
                    <div className="vol-row">
                      {Array.from({ length: 8 }).map((_, b) => {
                        const used = b < s.len
                        const byteKind = cls?.bytes[b]?.kind
                        const f =
                          used && s.count > 1
                            ? s.byteChanges[b] / (s.count - 1)
                            : 0
                        // counter bytes tinted cool, dynamic bytes amber
                        const isCounter = byteKind === 'counter'
                        const bg = !used
                          ? 'transparent'
                          : isCounter
                            ? `rgba(65,199,224,${0.12 + f * 0.7})`
                            : byteKind === 'dynamic'
                              ? `rgba(255,159,28,${0.18 + f * 0.8})`
                              : `rgba(150,160,170,${0.08 + f * 0.3})`
                        return (
                          <span
                            key={b}
                            className={`vol-cell ${used ? '' : 'unused'}`}
                            title={
                              used
                                ? `byte ${b}: ${byteKind ?? '?'} · ${(f * 100).toFixed(
                                    0,
                                  )}% changes`
                                : 'unused'
                            }
                            style={{ background: bg }}
                          >
                            {used ? b : ''}
                          </span>
                        )
                      })}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function maxVol(byteChanges: number[], len: number, count: number): number {
  let max = 0
  for (let b = 0; b < len; b++) {
    const f = count > 1 ? byteChanges[b] / (count - 1) : 0
    if (f > max) max = f
  }
  return max
}
