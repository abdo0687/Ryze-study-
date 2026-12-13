import { describe, expect, it } from 'vitest'
import { PACE_RATIO, paceFactorFrom, paceNote } from './pace'

describe('paceFactorFrom', () => {
  it('starts at the plain estimate with no answers yet', () => {
    expect(paceFactorFrom([])).toBe(1)
  })

  it('averages the recent answers', () => {
    expect(paceFactorFrom([PACE_RATIO.longer, PACE_RATIO.longer, PACE_RATIO.right])).toBe(1.25)
  })

  it('moves gently on the first few answers, so one long session is not a verdict', () => {
    expect(paceFactorFrom([PACE_RATIO.longer])).toBe(1.1)
    expect(paceFactorFrom([PACE_RATIO.longer, PACE_RATIO.longer])).toBe(1.25)
    expect(paceFactorFrom([PACE_RATIO.longer, PACE_RATIO.longer, PACE_RATIO.longer])).toBe(1.35)
  })

  it('only listens to the last eight sessions', () => {
    const old = Array(10).fill(PACE_RATIO.shorter)
    expect(paceFactorFrom([...old, ...Array(8).fill(PACE_RATIO.right)])).toBe(1)
  })

  it('never stretches or shrinks the plan past sensible limits', () => {
    expect(paceFactorFrom([3, 3, 3])).toBe(1.6)
    expect(paceFactorFrom([0.1, 0.1, 0.1])).toBe(0.7)
  })
})

describe('paceNote', () => {
  it('says nothing until the pace is clearly off the estimate', () => {
    expect(paceNote(1)).toBeNull()
    expect(paceNote(1.05)).toBeNull()
  })

  it('names the pace in plain words', () => {
    expect(paceNote(1.3)).toEqual({ kind: 'slower', factor: 1.3 })
    expect(paceNote(0.8)).toEqual({ kind: 'faster', factor: 0.8 })
  })
})
