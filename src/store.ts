import { create } from 'zustand'
import type {
  IdStats,
  ParsedLog,
  SignalDef,
  SignalSeries,
  WorkerOut,
} from './types'
import { DEFAULT_SIGNALS } from './signals'
import { buildSeries } from './lib/decode'
import {
  classifyLog,
  deriveEngineOff,
  type EngineOffEvidence,
  type IdClassification,
} from './lib/classify'

export type View = 'dashboard' | 'analyzer' | 'jlr'
export type Status = 'idle' | 'parsing' | 'ready' | 'error'

interface Progress {
  loaded: number
  total: number
  lines: number
}

interface Store {
  // data
  log: ParsedLog | null
  stats: IdStats[]
  classification: Map<number, IdClassification>
  engineOff: EngineOffEvidence | null
  bannerDismissed: boolean
  fileName: string | null
  status: Status
  progress: Progress
  error: string | null
  parseMs: number

  // signals (decoded series aligned 1:1 with `signals`)
  signals: SignalDef[]
  series: SignalSeries[]

  // ui
  view: View

  // replay
  cursorT: number
  playing: boolean
  speed: number // playback multiplier; Infinity == instant

  // actions
  setView: (v: View) => void
  parseFile: (file: File) => void
  loadSample: () => void
  reset: () => void
  dismissBanner: () => void

  updateSignal: (index: number, patch: Partial<SignalDef>) => void
  addSignal: (def: SignalDef) => void
  removeSignal: (index: number) => void

  setCursor: (t: number) => void
  seekFraction: (f: number) => void
  play: () => void
  pause: () => void
  togglePlay: () => void
  setSpeed: (s: number) => void
  stepFrames: (deltaT: number) => void
}

let worker: Worker | null = null
let parseStart = 0

function rebuildAllSeries(log: ParsedLog, signals: SignalDef[]): SignalSeries[] {
  return signals.map((s) => buildSeries(log, s))
}

export const useStore = create<Store>((set, get) => ({
  log: null,
  stats: [],
  classification: new Map(),
  engineOff: null,
  bannerDismissed: false,
  fileName: null,
  status: 'idle',
  progress: { loaded: 0, total: 0, lines: 0 },
  error: null,
  parseMs: 0,

  signals: DEFAULT_SIGNALS,
  series: [],

  view: 'dashboard',

  cursorT: 0,
  playing: false,
  speed: 2,

  setView: (v) => set({ view: v }),

  parseFile: (file) => {
    if (worker) worker.terminate()
    worker = new Worker(new URL('./worker/parser.worker.ts', import.meta.url), {
      type: 'module',
    })
    parseStart = performance.now()
    set({
      status: 'parsing',
      error: null,
      fileName: file.name,
      progress: { loaded: 0, total: file.size, lines: 0 },
      log: null,
      stats: [],
      playing: false,
    })

    worker.onmessage = (e: MessageEvent<WorkerOut>) => {
      const msg = e.data
      if (msg.type === 'progress') {
        set({ progress: { loaded: msg.loaded, total: msg.total, lines: msg.lines } })
      } else if (msg.type === 'done') {
        const { log, stats } = msg
        const signals = get().signals
        const series = rebuildAllSeries(log, signals)
        const classification = classifyLog(log)
        const hasNamed = signals.some((s) => s.category === 'named')
        const engineOff = deriveEngineOff(classification, hasNamed)
        set({
          log,
          stats,
          classification,
          engineOff,
          bannerDismissed: false,
          series,
          status: 'ready',
          cursorT: log.t0,
          parseMs: performance.now() - parseStart,
          progress: { loaded: log.count, total: log.count, lines: log.count },
        })
        worker?.terminate()
        worker = null
      } else if (msg.type === 'error') {
        set({ status: 'error', error: msg.message })
        worker?.terminate()
        worker = null
      }
    }
    worker.onerror = (e) => {
      set({ status: 'error', error: e.message || 'Worker crashed' })
    }
    worker.postMessage({ type: 'parse', file })
  },

  loadSample: () => {
    set({ status: 'parsing', error: null, fileName: 'lr4_sample.log' })
    fetch(new URL('../sample-data/lr4_sample.log', import.meta.url))
      .then((r) => {
        if (!r.ok) throw new Error(`sample fetch failed (${r.status})`)
        return r.blob()
      })
      .then((blob) => {
        const file = new File([blob], 'lr4_sample.log', { type: 'text/plain' })
        get().parseFile(file)
      })
      .catch((err) => set({ status: 'error', error: String(err) }))
  },

  reset: () =>
    set({
      log: null,
      stats: [],
      classification: new Map(),
      engineOff: null,
      bannerDismissed: false,
      fileName: null,
      status: 'idle',
      error: null,
      series: [],
      playing: false,
      cursorT: 0,
    }),

  dismissBanner: () => set({ bannerDismissed: true }),

  updateSignal: (index, patch) => {
    const signals = get().signals.slice()
    signals[index] = { ...signals[index], ...patch }
    const log = get().log
    const series = get().series.slice()
    if (log) series[index] = buildSeries(log, signals[index])
    set({ signals, series })
  },

  addSignal: (def) => {
    const signals = [...get().signals, def]
    const log = get().log
    const series = get().series.slice()
    if (log) series.push(buildSeries(log, def))
    else series.push({ t: new Float64Array(0), v: new Float64Array(0), count: 0, minV: 0, maxV: 0 })
    set({ signals, series, view: 'dashboard' })
  },

  removeSignal: (index) => {
    const signals = get().signals.slice()
    signals.splice(index, 1)
    const series = get().series.slice()
    series.splice(index, 1)
    set({ signals, series })
  },

  setCursor: (t) => set({ cursorT: t }),

  seekFraction: (f) => {
    const log = get().log
    if (!log) return
    const clamped = Math.max(0, Math.min(1, f))
    set({ cursorT: log.t0 + (log.t1 - log.t0) * clamped })
  },

  play: () => {
    const log = get().log
    if (!log) return
    // if at the very end, restart from the top
    if (get().cursorT >= log.t1 - 1e-9) set({ cursorT: log.t0 })
    set({ playing: true })
  },
  pause: () => set({ playing: false }),
  togglePlay: () => (get().playing ? get().pause() : get().play()),
  setSpeed: (s) => set({ speed: s }),

  stepFrames: (deltaT) => {
    const log = get().log
    if (!log) return
    let next = get().cursorT + deltaT
    if (next >= log.t1) {
      next = log.t1
      set({ cursorT: next, playing: false })
    } else {
      set({ cursorT: next })
    }
  },
}))
