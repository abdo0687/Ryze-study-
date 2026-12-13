import { describe, expect, it } from 'vitest'
import { countdown, isFinished, pauseTimer, resumeTimer, startTimer, timeLeft } from './timer'

const MIN = 60_000

describe('focus timer', () => {
  it('counts down from the session length', () => {
    const t = startTimer('s1', 50, 1_000)
    expect(timeLeft(t, 1_000)).toBe(50 * MIN)
    expect(timeLeft(t, 1_000 + 10 * MIN)).toBe(40 * MIN)
    expect(isFinished(t, 1_000 + 50 * MIN)).toBe(true)
    expect(timeLeft(t, 1_000 + 60 * MIN)).toBe(0)
  })

  it('stands still while paused and carries on after', () => {
    const t = startTimer('s1', 30, 0)
    const p = pauseTimer(t, 10 * MIN)
    expect(timeLeft(p, 25 * MIN)).toBe(20 * MIN)
    expect(isFinished(p, 99 * MIN)).toBe(false)
    const r = resumeTimer(p, 25 * MIN)
    expect(timeLeft(r, 35 * MIN)).toBe(10 * MIN)
  })

  it('shows minutes and seconds, and hours when needed', () => {
    expect(countdown(25 * MIN)).toBe('25:00')
    expect(countdown(61_500)).toBe('01:02')
    expect(countdown(150 * MIN)).toBe('2:30:00')
    expect(countdown(0)).toBe('00:00')
  })
})
