import { describe, expect, it } from 'vitest'
import { onLatest } from './latest'

describe('onLatest', () => {
  it('uses the result already worked out when nothing changed in between', () => {
    const seen = { n: 1 }
    const done = { n: 2 }
    expect(onLatest(seen, seen, done, () => ({ n: 99 }))).toBe(done)
  })

  it('works it out again on the newer state when something changed in between', () => {
    // A quiz saves its wrong answers, then finishes the session from the state it saw earlier.
    const seen = { mistakes: 3, done: false }
    const latest = { mistakes: 4, done: false }
    const fromSeen = { mistakes: 3, done: true }
    const result = onLatest(seen, latest, fromSeen, (s) => ({ ...s, done: true }))
    expect(result).toEqual({ mistakes: 4, done: true })
  })
})
