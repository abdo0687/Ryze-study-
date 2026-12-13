import { useEffect, useRef, useState } from 'react'
import { isFinished, pauseTimer, resumeTimer, startTimer, type FocusTimer } from './timer'

const KEY = 'crunchless:focus'

function load(): FocusTimer | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as FocusTimer) : null
  } catch {
    return null
  }
}

/** The running focus timer, kept in this browser so a reload doesn't lose it. Calls onDone once when it reaches zero. */
export function useFocusTimer(onDone: (sessionId: string) => void) {
  const [timer, setTimer] = useState<FocusTimer | null>(load)
  const [now, setNow] = useState(() => Date.now())
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  }, [onDone])

  const save = (t: FocusTimer | null) => {
    setTimer(t)
    try {
      if (t) localStorage.setItem(KEY, JSON.stringify(t))
      else localStorage.removeItem(KEY)
    } catch {
      // The timer still runs; it just won't survive a reload.
    }
  }

  useEffect(() => {
    if (!timer || timer.endsAt === null) return
    const tick = window.setInterval(() => {
      const t = Date.now()
      if (isFinished(timer, t)) {
        save(null)
        done.current(timer.sessionId)
      } else {
        setNow(t)
      }
    }, 1000)
    return () => window.clearInterval(tick)
  }, [timer])

  return {
    timer,
    now,
    start: (sessionId: string, minutes: number) => {
      const t = Date.now()
      setNow(t)
      save(startTimer(sessionId, minutes, t))
    },
    pause: () => timer && save(pauseTimer(timer, Date.now())),
    resume: () => {
      const t = Date.now()
      setNow(t)
      if (timer) save(resumeTimer(timer, t))
    },
    stop: () => save(null),
  }
}
