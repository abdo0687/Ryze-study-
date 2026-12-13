/** A countdown for one study session that survives a reload, since it stores when it ends rather than a ticking count. */
export interface FocusTimer {
  sessionId: string
  totalMs: number
  /** When it reaches zero, or null while paused. */
  endsAt: number | null
  /** Time left when it was paused. */
  pausedLeftMs: number
}

export const startTimer = (sessionId: string, minutes: number, now: number): FocusTimer => ({
  sessionId,
  totalMs: minutes * 60_000,
  endsAt: now + minutes * 60_000,
  pausedLeftMs: minutes * 60_000,
})

export const timeLeft = (t: FocusTimer, now: number): number => (t.endsAt === null ? t.pausedLeftMs : Math.max(0, t.endsAt - now))

export const isFinished = (t: FocusTimer, now: number): boolean => t.endsAt !== null && timeLeft(t, now) === 0

export const pauseTimer = (t: FocusTimer, now: number): FocusTimer => ({ ...t, endsAt: null, pausedLeftMs: timeLeft(t, now) })

export const resumeTimer = (t: FocusTimer, now: number): FocusTimer => (t.endsAt === null ? { ...t, endsAt: now + t.pausedLeftMs } : t)

const two = (n: number) => String(n).padStart(2, '0')

/** "25:00", or "2:30:00" past an hour. Rounds up, so the last second shows 00:01. */
export function countdown(ms: number): string {
  const s = Math.ceil(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${two(m)}:${two(s % 60)}`
}
