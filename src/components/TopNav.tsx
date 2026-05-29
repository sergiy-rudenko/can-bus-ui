import { useStore } from '../store'

export function TopNav() {
  const view = useStore((s) => s.view)
  const setView = useStore((s) => s.setView)
  const status = useStore((s) => s.status)
  const fileName = useStore((s) => s.fileName)
  const log = useStore((s) => s.log)
  const reset = useStore((s) => s.reset)

  const ready = status === 'ready'

  return (
    <header className="topnav">
      <div className="topnav-brand">
        <span className="topnav-mark" aria-hidden>
          ◉
        </span>
        <div>
          <div className="topnav-title">LR4 CAN BUS READER</div>
          <div className="topnav-sub">Land Rover LR4 · 3.0 SC · candump replay</div>
        </div>
      </div>

      {ready && (
        <nav className="topnav-tabs">
          <button
            className={`btn ${view === 'dashboard' ? 'active' : ''}`}
            onClick={() => setView('dashboard')}
          >
            Dashboard
          </button>
          <button
            className={`btn ${view === 'analyzer' ? 'active' : ''}`}
            onClick={() => setView('analyzer')}
          >
            Analyzer
          </button>
          <button
            className={`btn ${view === 'jlr' ? 'active' : ''}`}
            onClick={() => setView('jlr')}
          >
            JLR Gear
          </button>
        </nav>
      )}

      <div className="topnav-right">
        {ready && log && (
          <span className="topnav-meta mono">
            {fileName} · {log.count.toLocaleString()} frames
          </span>
        )}
        {ready && (
          <button className="btn" onClick={reset}>
            Load another
          </button>
        )}
      </div>
    </header>
  )
}
