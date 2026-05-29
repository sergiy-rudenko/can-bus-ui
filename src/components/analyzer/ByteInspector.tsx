import { useMemo, useState } from 'react'
import { useStore } from '../../store'
import { buildRawSeries } from '../../lib/decode'
import { idToHex } from '../../types'
import type { ByteOrder, SignalDef } from '../../types'
import { LineChart } from '../charts/LineChart'

export function ByteInspector({ id }: { id: number }) {
  const log = useStore((s) => s.log)
  const stats = useStore((s) => s.stats)
  const addSignal = useStore((s) => s.addSignal)
  const stat = stats.find((s) => s.id === id)
  const maxLen = stat?.len ?? 8

  const [byteOffset, setByteOffset] = useState(0)
  const [length, setLength] = useState(1)
  const [order, setOrder] = useState<ByteOrder>('big')
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState(0)
  const [name, setName] = useState('New signal')
  const [unit, setUnit] = useState('')
  const [saved, setSaved] = useState(false)

  const idHex = idToHex(id)
  const safeLen = Math.min(length, maxLen - byteOffset)

  const preview = useMemo(() => {
    if (!log) return null
    return buildRawSeries(log, idHex, byteOffset, Math.max(1, safeLen), order, scale, offset)
  }, [log, idHex, byteOffset, safeLen, order, scale, offset])

  function handleSave() {
    const def: SignalDef = {
      id: idHex,
      name: name || `${idHex} b${byteOffset}`,
      byteOffset,
      length: Math.max(1, safeLen),
      byteOrder: order,
      scale,
      offset,
      unit,
      min: preview ? Math.floor(preview.minV) : 0,
      max: preview ? Math.ceil(preview.maxV) || 1 : 1,
      category: 'candidate',
      display: safeLen >= 2 ? 'radial' : 'bar',
    }
    addSignal(def)
    setSaved(true)
    setTimeout(() => setSaved(false), 1800)
  }

  return (
    <div className="inspector panel">
      <div className="insp-head">
        <h3>
          Bit / Byte Inspector · <span className="mono inv-id">{idHex}</span>
        </h3>
        <span className="label">select bytes → preview → save</span>
      </div>

      {/* byte picker */}
      <div className="insp-bytes mono">
        {Array.from({ length: maxLen }).map((_, b) => {
          const inSel = b >= byteOffset && b < byteOffset + safeLen
          return (
            <button
              key={b}
              className={`insp-byte ${inSel ? 'sel' : ''}`}
              onClick={() => setByteOffset(b)}
              title={`start at byte ${b}`}
            >
              {b}
            </button>
          )
        })}
      </div>

      <div className="insp-controls">
        <label>
          <span className="label">Start byte</span>
          <input
            type="number"
            value={byteOffset}
            min={0}
            max={maxLen - 1}
            onChange={(e) =>
              setByteOffset(Math.max(0, Math.min(maxLen - 1, Number(e.target.value))))
            }
          />
        </label>
        <label>
          <span className="label">Length</span>
          <input
            type="number"
            value={length}
            min={1}
            max={maxLen}
            onChange={(e) => setLength(Math.max(1, Math.min(maxLen, Number(e.target.value))))}
          />
        </label>
        <label>
          <span className="label">Order</span>
          <select value={order} onChange={(e) => setOrder(e.target.value as ByteOrder)}>
            <option value="big">big</option>
            <option value="little">little</option>
          </select>
        </label>
        <label>
          <span className="label">Scale</span>
          <input
            type="number"
            step={0.001}
            value={scale}
            onChange={(e) => setScale(Number(e.target.value))}
          />
        </label>
        <label>
          <span className="label">Offset</span>
          <input
            type="number"
            step={0.1}
            value={offset}
            onChange={(e) => setOffset(Number(e.target.value))}
          />
        </label>
      </div>

      {preview && (
        <div className="insp-preview">
          <div className="insp-preview-stats mono">
            <span>
              min <b>{preview.minV.toFixed(2)}</b>
            </span>
            <span>
              max <b>{preview.maxV.toFixed(2)}</b>
            </span>
            <span>
              samples <b>{preview.count.toLocaleString()}</b>
            </span>
          </div>
          <LineChart series={preview} height={130} color="var(--accent)" showAxis />
        </div>
      )}

      <div className="insp-save">
        <label>
          <span className="label">Name</span>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          <span className="label">Unit</span>
          <input
            type="text"
            value={unit}
            style={{ width: 70 }}
            onChange={(e) => setUnit(e.target.value)}
          />
        </label>
        <button className="btn primary" onClick={handleSave}>
          {saved ? '✓ Saved to Dashboard' : 'Save as signal'}
        </button>
      </div>
    </div>
  )
}
