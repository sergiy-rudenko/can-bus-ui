import { useStore } from '../../store'
import type { ByteOrder, SignalCategory, SignalDef } from '../../types'

function NumField({
  value,
  onChange,
  step = 1,
  width = 64,
}: {
  value: number
  onChange: (v: number) => void
  step?: number
  width?: number
}) {
  return (
    <input
      type="number"
      step={step}
      value={value}
      style={{ width }}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  )
}

export function SignalEditor({ onClose }: { onClose: () => void }) {
  const signals = useStore((s) => s.signals)
  const updateSignal = useStore((s) => s.updateSignal)
  const removeSignal = useStore((s) => s.removeSignal)
  const addSignal = useStore((s) => s.addSignal)
  const stats = useStore((s) => s.stats)

  const knownIds = stats.map((s) => s.id.toString(16).toUpperCase().padStart(3, '0'))

  const newBlank: SignalDef = {
    id: knownIds[0] ?? '000',
    name: 'New signal',
    byteOffset: 0,
    length: 1,
    byteOrder: 'big',
    scale: 1,
    offset: 0,
    unit: '',
    min: 0,
    max: 255,
    category: 'candidate',
    display: 'numeric',
  }

  return (
    <div className="editor-overlay" onClick={onClose}>
      <div className="editor panel rise" onClick={(e) => e.stopPropagation()}>
        <div className="editor-head">
          <h3>Signal Editor</h3>
          <span className="editor-note">
            Set a signal's category to <strong>unmapped</strong> and it reads{' '}
            <code>—</code> — it won't fabricate a value. Edit and watch the gauges
            update live.
          </span>
          <button className="btn" onClick={onClose}>
            Done
          </button>
        </div>

        <div className="editor-table-wrap">
          <table className="editor-table mono">
            <thead>
              <tr>
                <th>Name</th>
                <th>ID</th>
                <th title="first data byte">Byte</th>
                <th title="number of bytes">Len</th>
                <th>Order</th>
                <th>Scale</th>
                <th>Offset</th>
                <th>Unit</th>
                <th>Min</th>
                <th>Max</th>
                <th>Display</th>
                <th>Category</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {signals.map((s, i) => (
                <tr key={i}>
                  <td>
                    <input
                      type="text"
                      value={s.name}
                      style={{ width: 130 }}
                      onChange={(e) => updateSignal(i, { name: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      value={s.id}
                      list="known-ids"
                      style={{ width: 54 }}
                      onChange={(e) =>
                        updateSignal(i, { id: e.target.value.toUpperCase() })
                      }
                    />
                  </td>
                  <td>
                    <NumField
                      value={s.byteOffset}
                      width={44}
                      onChange={(v) =>
                        updateSignal(i, { byteOffset: Math.max(0, Math.min(7, v)) })
                      }
                    />
                  </td>
                  <td>
                    <NumField
                      value={s.length}
                      width={44}
                      onChange={(v) =>
                        updateSignal(i, { length: Math.max(1, Math.min(8, v)) })
                      }
                    />
                  </td>
                  <td>
                    <select
                      value={s.byteOrder}
                      onChange={(e) =>
                        updateSignal(i, { byteOrder: e.target.value as ByteOrder })
                      }
                    >
                      <option value="big">big</option>
                      <option value="little">little</option>
                    </select>
                  </td>
                  <td>
                    <NumField
                      value={s.scale}
                      step={0.001}
                      onChange={(v) => updateSignal(i, { scale: v })}
                    />
                  </td>
                  <td>
                    <NumField
                      value={s.offset}
                      step={0.1}
                      onChange={(v) => updateSignal(i, { offset: v })}
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      value={s.unit}
                      style={{ width: 48 }}
                      onChange={(e) => updateSignal(i, { unit: e.target.value })}
                    />
                  </td>
                  <td>
                    <NumField
                      value={s.min}
                      onChange={(v) => updateSignal(i, { min: v })}
                    />
                  </td>
                  <td>
                    <NumField
                      value={s.max}
                      onChange={(v) => updateSignal(i, { max: v })}
                    />
                  </td>
                  <td>
                    <select
                      value={s.display ?? 'numeric'}
                      onChange={(e) =>
                        updateSignal(i, {
                          display: e.target.value as SignalDef['display'],
                        })
                      }
                    >
                      <option value="radial">radial</option>
                      <option value="bar">bar</option>
                      <option value="numeric">numeric</option>
                    </select>
                  </td>
                  <td>
                    <select
                      value={s.category}
                      title="unmapped never shows a number"
                      onChange={(e) =>
                        updateSignal(i, {
                          category: e.target.value as SignalCategory,
                        })
                      }
                    >
                      <option value="unmapped">unmapped</option>
                      <option value="counter">counter</option>
                      <option value="candidate">candidate</option>
                      <option value="named">named</option>
                    </select>
                  </td>
                  <td>
                    <button
                      className="btn editor-del"
                      onClick={() => removeSignal(i)}
                      title="Remove"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <datalist id="known-ids">
            {knownIds.map((id) => (
              <option key={id} value={id} />
            ))}
          </datalist>
        </div>

        <div className="editor-foot">
          <button className="btn" onClick={() => addSignal(newBlank)}>
            + Add signal
          </button>
        </div>
      </div>
    </div>
  )
}
