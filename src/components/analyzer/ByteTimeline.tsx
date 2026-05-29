import { useMemo } from 'react'
import { useStore } from '../../store'
import { buildByteSeries } from '../../lib/decode'
import { idToHex } from '../../types'
import { LineChart } from '../charts/LineChart'

export function ByteTimeline({ id }: { id: number }) {
  const log = useStore((s) => s.log)
  const stats = useStore((s) => s.stats)
  const classification = useStore((s) => s.classification)
  const stat = stats.find((s) => s.id === id)
  const cls = classification.get(id)

  const seriesByByte = useMemo(() => {
    if (!log) return []
    const len = stat?.len ?? 8
    return Array.from({ length: len }, (_, b) => buildByteSeries(log, id, b))
  }, [log, id, stat])

  // last N frames for the hex matrix, with nibble-change highlighting
  const matrix = useMemo(() => {
    if (!log) return []
    const { ids, data, count } = log
    const rows: { bytes: number[] }[] = []
    for (let i = count - 1; i >= 0 && rows.length < 14; i--) {
      if (ids[i] !== id) continue
      const bytes: number[] = []
      for (let b = 0; b < 8; b++) bytes.push(data[i * 8 + b])
      rows.push({ bytes })
    }
    rows.reverse()
    return rows
  }, [log, id])

  if (!stat) return null

  return (
    <div className="bytetimeline panel">
      <div className="bt-head">
        <h3>
          Byte timelines · <span className="mono inv-id">{idToHex(id)}</span>
        </h3>
        <span className="label">
          {stat.count.toLocaleString()} frames · {stat.hz.toFixed(1)} Hz · {stat.len}{' '}
          bytes
        </span>
      </div>

      <div className="bt-grid">
        {seriesByByte.map((ser, b) => {
          const flat = ser.minV === ser.maxV
          const kind = cls?.bytes[b]?.kind ?? (flat ? 'static' : 'dynamic')
          const color =
            kind === 'dynamic'
              ? 'var(--accent)'
              : kind === 'counter'
                ? 'var(--cool)'
                : 'var(--text-faint)'
          return (
            <div key={b} className={`bt-cell ${flat ? 'flat' : ''}`}>
              <div className="bt-cell-head">
                <span className="mono">byte {b}</span>
                <span className={`bt-kind kind-${kind}`}>{kind}</span>
              </div>
              <LineChart series={ser} height={56} yMin={0} yMax={255} fill={false} color={color} />
            </div>
          )
        })}
      </div>

      <div className="bt-matrix">
        <div className="label">Recent frames (changed nibbles glow)</div>
        <table className="hex-matrix mono">
          <tbody>
            {matrix.map((row, ri) => {
              const prev = ri > 0 ? matrix[ri - 1].bytes : null
              return (
                <tr key={ri}>
                  {row.bytes.slice(0, stat.len).map((byte, bi) => {
                    const hex = byte.toString(16).toUpperCase().padStart(2, '0')
                    const changedHi = prev ? (prev[bi] & 0xf0) !== (byte & 0xf0) : false
                    const changedLo = prev ? (prev[bi] & 0x0f) !== (byte & 0x0f) : false
                    return (
                      <td key={bi} className="hex-cell">
                        <span className={changedHi ? 'nib-on' : 'nib-off'}>
                          {hex[0]}
                        </span>
                        <span className={changedLo ? 'nib-on' : 'nib-off'}>
                          {hex[1]}
                        </span>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
