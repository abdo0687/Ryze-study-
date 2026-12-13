import { describe, expect, it } from 'vitest'
import type { StudySession } from '../scheduler'
import { dayLoads, groupBlocks, nextUp } from './agenda'

const s = (id: string, date: string, start: number, end: number, extra: Partial<StudySession> = {}): StudySession => ({
  id,
  examId: 'chem',
  topicId: 'bonding',
  kind: 'learn',
  date,
  startMin: start,
  endMin: end,
  status: 'planned',
  ...extra,
})

describe('groupBlocks', () => {
  it('joins back-to-back sessions of the same topic, across short breaks', () => {
    const groups = groupBlocks([s('a', 'd', 600, 650), s('b', 'd', 660, 710), s('c', 'd', 720, 760)])
    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({ startMin: 600, endMin: 760, studyMin: 140, sessionIds: ['a', 'b', 'c'] })
  })

  it('starts a new group when the topic changes or the gap is long', () => {
    const groups = groupBlocks([
      s('a', 'd', 600, 650),
      s('b', 'd', 650, 700, { topicId: 'gases' }),
      s('c', 'd', 800, 850, { topicId: 'gases' }),
    ])
    expect(groups.map((g) => g.sessionIds)).toEqual([['a'], ['b'], ['c']])
  })

  it('keeps done, missed and planned sessions in separate groups', () => {
    const groups = groupBlocks([s('a', 'd', 600, 650, { status: 'done' }), s('b', 'd', 660, 710)])
    expect(groups.map((g) => g.status)).toEqual(['done', 'planned'])
  })
})

describe('nextUp', () => {
  const now = { date: '2026-12-13', minute: 17 * 60 }

  it('picks a session already under way before a later one', () => {
    const sessions = [s('later', '2026-12-13', 18 * 60, 18 * 60 + 50), s('running', '2026-12-13', 16 * 60 + 40, 17 * 60 + 30)]
    expect(nextUp(sessions, now)).toMatchObject({ session: { id: 'running' }, state: 'now' })
  })

  it('asks about a session that ended earlier today and was never marked', () => {
    expect(nextUp([s('old', '2026-12-13', 600, 650)], now)).toMatchObject({ session: { id: 'old' }, state: 'overdue' })
  })

  it('otherwise gives the next planned session, on a later day too', () => {
    const sessions = [s('done', '2026-12-13', 18 * 60, 19 * 60, { status: 'done' }), s('tomorrow', '2026-12-14', 450, 500)]
    expect(nextUp(sessions, now)).toMatchObject({ session: { id: 'tomorrow' }, state: 'upcoming' })
  })

  it('ignores sessions from earlier days and returns null when nothing is left', () => {
    expect(nextUp([s('yesterday', '2026-12-12', 600, 650)], now)).toBeNull()
  })
})

describe('dayLoads', () => {
  it('counts planned and done study per day, and leaves out missed sessions', () => {
    const loads = dayLoads(
      [s('a', '2026-12-13', 600, 650), s('b', '2026-12-13', 660, 700, { status: 'done' }), s('c', '2026-12-13', 700, 750, { status: 'missed' }), s('d', '2026-12-15', 600, 630)],
      '2026-12-13',
      '2026-12-15',
    )
    expect(loads).toEqual([
      { date: '2026-12-13', studyMin: 90 },
      { date: '2026-12-14', studyMin: 0 },
      { date: '2026-12-15', studyMin: 30 },
    ])
  })
})
