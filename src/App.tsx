import { useStore } from './store'
import { useReplayLoop } from './hooks/useReplayLoop'
import { TopNav } from './components/TopNav'
import { FileLoader } from './components/FileLoader'
import { Dashboard } from './components/dashboard/Dashboard'
import { Analyzer } from './components/analyzer/Analyzer'
import { JlrView } from './components/jlr/JlrView'

export default function App() {
  useReplayLoop()
  const status = useStore((s) => s.status)
  const view = useStore((s) => s.view)

  const hasData = status === 'ready'

  return (
    <div className="app">
      <TopNav />
      <main className="app-main">
        {!hasData ? (
          <FileLoader />
        ) : view === 'dashboard' ? (
          <Dashboard />
        ) : view === 'analyzer' ? (
          <Analyzer />
        ) : (
          <JlrView />
        )}
      </main>
    </div>
  )
}
