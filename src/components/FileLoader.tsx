import { useCallback, useRef, useState } from 'react'
import { useStore } from '../store'

function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export function FileLoader() {
  const status = useStore((s) => s.status)
  const progress = useStore((s) => s.progress)
  const error = useStore((s) => s.error)
  const parseFile = useStore((s) => s.parseFile)
  const loadSample = useStore((s) => s.loadSample)
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const onFiles = useCallback(
    (files: FileList | null) => {
      const f = files?.[0]
      if (f) parseFile(f)
    },
    [parseFile],
  )

  const parsing = status === 'parsing'
  const pct =
    progress.total > 0 ? Math.min(100, (progress.loaded / progress.total) * 100) : 0

  return (
    <div className="loader-wrap">
      <div
        className={`loader-drop panel rise ${dragging ? 'drag' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          onFiles(e.dataTransfer.files)
        }}
      >
        <div className="loader-glyph" aria-hidden>
          ⬡
        </div>
        <h2 className="loader-title">Load a candump log</h2>
        <p className="loader-desc">
          Drag &amp; drop a <code>.log</code> (candump) or <code>.csv</code> file, or
          pick one. Everything is parsed in your browser — read-only, nothing is
          uploaded or transmitted anywhere.
        </p>

        {!parsing ? (
          <div className="loader-actions">
            <button className="btn primary" onClick={() => inputRef.current?.click()}>
              Choose file
            </button>
            <button className="btn" onClick={loadSample}>
              Load sample
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".log,.txt,.csv,text/plain,text/csv"
              hidden
              onChange={(e) => onFiles(e.target.files)}
            />
          </div>
        ) : (
          <div className="loader-progress">
            <div className="loader-bar">
              <div className="loader-bar-fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="loader-progress-meta mono">
              {progress.total > 0 && progress.loaded <= progress.total
                ? `${fmtBytes(progress.loaded)} / ${fmtBytes(progress.total)}`
                : `${progress.lines.toLocaleString()} frames`}
              {' · '}
              {progress.lines.toLocaleString()} lines
            </div>
          </div>
        )}

        {error && <div className="loader-error">⚠ {error}</div>}

        <div className="loader-format">
          <span className="label">Expected format</span>
          <code>(1780018222.266462) can0 3B9#6E3885C869148000</code>
        </div>
      </div>

      <p className="loader-disclaimer">
        Decoded signals are <strong>unofficial guesses</strong> — this vehicle has no
        public DBC. Edit mappings in the Signal Editor or Analyzer.
      </p>
    </div>
  )
}
