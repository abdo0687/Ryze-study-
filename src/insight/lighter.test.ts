import { describe, expect, it } from 'vitest'
import type { StudySession } from '../scheduler'
import { lighterCap, lighterOffer } from './lighter'

const s = (id: string, date: string, startMin: number, status: StudySession['status']): StudySession => ({
  id,
  examId: 'e',
  topicId: 't',
  kind: 'learn',
  date,
  startMin,
  endMin: startMin + 50,
  status,
})

describe('lighterOffer', () => {
  it('offers a lighter plan after two missed sessions in a row', () => {
    const sessions = [s('a', '2026-12-14', 600, 'done'), s('b', '2026-12-14', 700, 'missed'), s('c', '2026-12-15', 600, 'missed'), s('d', '2026-12-16', 600, 'planned')]
    expect(lighterOffer(sessions, null)).toEqual({ missed: 2, lastMissedId: 'c' })
  })

  it('stays quiet after a single miss', () => {
    const sessions = [s('a', '2026-12-14', 600, 'missed'), s('b', '2026-12-14', 700, 'done'), s('c', '2026-12-15', 600, 'missed')]
    expect(lighterOffer(sessions, null)).toBeNull()
  })

  it('goes by time order, not the order sessions are stored in', () => {
    const sessions = [s('c', '2026-12-15', 600, 'missed'), s('a', '2026-12-14', 600, 'done'), s('b', '2026-12-14', 700, 'missed')]
    expect(lighterOffer(sessions, null)?.lastMissedId).toBe('c')
  })

  it('counts the whole run of misses', () => {
    const sessions = ['a', 'b', 'c', 'd'].map((id, i) => s(id, '2026-12-14', 600 + i * 60, 'missed'))
    expect(lighterOffer(sessions, null)?.missed).toBe(4)
  })

  it('does not ask again about the same run once answered', () => {
    const sessions = [s('b', '2026-12-14', 700, 'missed'), s('c', '2026-12-15', 600, 'missed')]
    expect(lighterOffer(sessions, 'c')).toBeNull()
  })

  it('asks again when a new session is missed after the answer', () => {
    const sessions = [s('b', '2026-12-14', 700, 'missed'), s('c', '2026-12-15', 600, 'missed'), s('d', '2026-12-15', 700, 'missed')]
    expect(lighterOffer(sessions, 'c')).toEqual({ missed: 3, lastMissedId: 'd' })
  })
})

describe('lighterCap', () => {
  it('takes a quarter off the daily limit, in quarter hours', () => {
    expect(lighterCap(240)).toBe(180)
    expect(lighterCap(300)).toBe(225)
    expect(lighterCap(200)).toBe(150)
  })

  it('never goes under one hour', () => {
    expect(lighterCap(70)).toBe(60)
    expect(lighterCap(60)).toBe(60)
  })
})
