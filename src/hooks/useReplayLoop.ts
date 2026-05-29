import { useEffect, useRef } from 'react'
import { useStore } from '../store'

/**
 * Drives the replay cursor with requestAnimationFrame while playing.
 * Advances cursorT by (wall-clock delta * speed). "Instant" (speed=Infinity)
 * jumps straight to the end.
 */
export function useReplayLoop() {
  const raf = useRef(0)
  const lastTs = useRef(0)

  useEffect(() => {
    let cancelled = false

    function frame(ts: number) {
      if (cancelled) return
      const { playing, speed, log, cursorT, setCursor, pause } = useStore.getState()
      if (!playing || !log) {
        lastTs.current = ts
        raf.current = requestAnimationFrame(frame)
        return
      }
      if (!Number.isFinite(speed)) {
        setCursor(log.t1)
        pause()
        lastTs.current = ts
        raf.current = requestAnimationFrame(frame)
        return
      }
      const dtWall = lastTs.current ? (ts - lastTs.current) / 1000 : 0
      lastTs.current = ts
      let next = cursorT + dtWall * speed
      if (next >= log.t1) {
        next = log.t1
        setCursor(next)
        pause()
      } else {
        setCursor(next)
      }
      raf.current = requestAnimationFrame(frame)
    }

    raf.current = requestAnimationFrame(frame)
    return () => {
      cancelled = true
      cancelAnimationFrame(raf.current)
      lastTs.current = 0
    }
  }, [])
}
