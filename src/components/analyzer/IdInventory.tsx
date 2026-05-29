import { useMemo, useState } from 'react'
import { useStore } from '../../store'
import { idToHex } from '../../types'
import type { IdStats } from '../../types'

type SortKey = 'id' | 'count' | 'hz' | 'volatility'

function volatility(s: IdStats): number {
  // max per-byte change fraction across used bytes
  let max = 0
  for (let b = 0; b < s.len; b++) {
    const f = s.count > 1 ? s.byteChanges[b] / (s.count - 1) : 0
    if (f > max) max = f
  }
  return max
}

export function IdInventory({
  selected,
  onSelect,
}: {
  selected: number | null
  onSelect: (id: number) => void
}) {
  const stats = useStore((s) => s.stats)
  const [sort, setSort] = useState<SortKey>('count')
  const [filter, setFilter] = useState('')

  const rows = useMemo(() => {
    let r = stats
    if (filter.trim()) {
      const f = filter.trim().toUpperCase()
      r = r.filter((s) => idToHex(s.id).includes(f))
    }
    const sorted = [...r]
    sorted.sort((a, b) => {
      if (sort === 'id') return a.id - b.id
      if (sort === 'hz') return b.hz - a.hz
      if (sort === 'volatility') return volatility(b) - volatility(a)
      return b.count - a.count
    })
    return sorted
  }, [stats, sort, filter])

  return (
    <div className="inventory panel">
      <div className="inventory-head">
        <h3>ID Inventory</h3>
        <input
          type="text"
          placeholder="filter id (hex)"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          style={{ width: 120 }}
        />
        <span className="label">{rows.length} ids</span>
      </div>
      <div className="inventory-scroll">
        <table className="inventory-table mono">
          <thead>
            <tr>
              <th onClick={() => setSort('id')} className="sortable">
                ID {sort === 'id' && '▾'}
              </th>
              <th onClick={() => setSort('count')} className="sortable">
                Count {sort === 'count' && '▾'}
              </th>
              <th onClick={() => setSort('hz')} className="sortable">
                Hz {sort === 'hz' && '▾'}
              </th>
              <th>Len</th>
              <th onClick={() => setSort('volatility')} className="sortable">
                Per-byte volatility {sort === 'volatility' && '▾'}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const isSel = s.id === selected
              return (
                <tr
                  key={s.id}
                  className={isSel ? 'sel' : ''}
                  onClick={() => onSelect(s.id)}
                >
                  <td className="inv-id">{idToHex(s.id)}</td>
                  <td>{s.count.toLocaleString()}</td>
                  <td>{s.hz.toFixed(1)}</td>
                  <td>{s.len}</td>
                  <td>
                    <div className="vol-row">
                      {Array.from({ length: 8 }).map((_, b) => {
                        const used = b < s.len
                        const f =
                          used && s.count > 1
                            ? s.byteChanges[b] / (s.count - 1)
                            : 0
                        return (
                          <span
                            key={b}
                            className={`vol-cell ${used ? '' : 'unused'}`}
                            title={`byte ${b}: ${(f * 100).toFixed(0)}% changes${
                              used ? '' : ' (unused)'
                            }`}
                            style={{
                              // amber intensity by volatility
                              background: used
                                ? `rgba(255,159,28,${0.12 + f * 0.85})`
                                : 'transparent',
                            }}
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
