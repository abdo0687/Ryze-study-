import { describe, expect, it } from 'vitest'
import { clockOffset } from './clock'

describe('clockOffset', () => {
  const real = new Date(2026, 11, 14, 13, 0)

  it('is zero without a demo time in the address', () => {
    expect(clockOffset('', real)).toBe(0)
    expect(clockOffset('?lang=tr', real)).toBe(0)
  })

  it('moves the clock to the demo time, read as local time', () => {
    const offset = clockOffset('?demo-time=2026-12-15T19:30', real)
    expect(new Date(real.getTime() + offset)).toEqual(new Date(2026, 11, 15, 19, 30))
  })

  it('ignores a demo time it cannot read', () => {
    expect(clockOffset('?demo-time=tomorrow', real)).toBe(0)
    expect(clockOffset('?demo-time=2026-13-40T99:99', real)).toBe(0)
  })
})
