import { describe, expect, it } from 'vitest'
import { requestBreakdown } from './breakdown'
import { requestSnap } from './snap'
import { requestQuiz, requestQuizFromNotes } from '../quiz/quiz'
import { AI_TIMEOUT_MS } from './timeout'

/** A fetch that records the signal it was given, then fails like a dropped connection. */
function recorder() {
  const seen: (AbortSignal | null | undefined)[] = []
  const fetchFn = async (_url: string, init?: RequestInit) => {
    seen.push(init?.signal)
    throw new DOMException('The operation timed out.', 'TimeoutError')
  }
  return { seen, fetchFn }
}

describe('AI requests give up instead of hanging', () => {
  it('waits long enough for a checked quiz but not forever', () => {
    expect(AI_TIMEOUT_MS).toBeGreaterThanOrEqual(60_000)
    expect(AI_TIMEOUT_MS).toBeLessThanOrEqual(120_000)
  })

  it('passes a time limit to every AI call and shows the usual fallback message when it runs out', async () => {
    const r = recorder()
    await expect(requestQuiz('Chemistry', 'Gas laws', r.fetchFn)).rejects.toThrow(/rate yourself/)
    await expect(requestQuizFromNotes('Chemistry', 'Gas laws', { notes: 'Boyle: PV constant.' }, r.fetchFn)).rejects.toThrow(/rate yourself/)
    await expect(requestBreakdown('Chemistry', 'Week 1 atoms, week 2 bonds, week 3 gases, week 4 thermo', r.fetchFn)).rejects.toThrow(/by hand/)
    await expect(requestSnap({ image: 'data:image/jpeg;base64,AAAA' }, '2026-12-14', r.fetchFn)).rejects.toThrow(/by hand/)
    expect(r.seen).toHaveLength(4)
    for (const s of r.seen) expect(s).toBeInstanceOf(AbortSignal)
  })
})
