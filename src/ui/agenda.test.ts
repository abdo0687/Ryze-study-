import { describe, expect, it } from 'vitest'
import type { Exam, StudySession } from '../scheduler'
import { dayLoads, examHeadline, groupBlocks, laterDays, nextUp, startsIn } from './agenda'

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

const exam = (id: string, course: string, date: string, startMin = 600): Exam => ({ id, course, date, startMin, durationMin: 90, topics: [] })

describe('startsIn', () => {
  const now = { date: '2026-12-13', minute: 17 * 60 }
  it('counts minutes and hours later today', () => {
    expect(startsIn('2026-12-13', 17 * 60 + 25, now)).toBe('in 25 min')
    expect(startsIn('2026-12-13', 19 * 60 + 15, now)).toBe('in 2 h 15 min')
  })
  it('names tomorrow and counts later days', () => {
    expect(startsIn('2026-12-14', 600, now)).toBe('tomorrow')
    expect(startsIn('2026-12-16', 600, now)).toBe('in 3 days')
  })
  it('says now for a start that has come', () => {
    expect(startsIn('2026-12-13', 17 * 60, now)).toBe('now')
  })
})

describe('examHeadline', () => {
  const today = '2026-12-13'
  it('names the nearest exam and counts the rest of the week', () => {
    const exams = [exam('b', 'Systems Analysis', '2026-12-17'), exam('a', 'Chemistry', '2026-12-14'), exam('c', 'Physics', '2026-12-18')]
    expect(examHeadline(exams, today)).toBe('Chemistry exam tomorrow, and 2 more this week.')
  })
  it('handles one exam today and leaves out exams more than a week away', () => {
    expect(examHeadline([exam('a', 'Chemistry', '2026-12-13'), exam('b', 'History', '2026-12-30')], today)).toBe('Chemistry exam today.')
  })
  it('counts days and says one more', () => {
    expect(examHeadline([exam('a', 'Chemistry', '2026-12-16'), exam('b', 'Physics', '2026-12-19')], today)).toBe(
      'Chemistry exam in 3 days, and 1 more this week.',
    )
  })
  it('says so when nothing is coming', () => {
    expect(examHeadline([exam('a', 'Chemistry', '2026-12-01')], today)).toBe('No exams coming up.')
  })
})

describe('laterDays', () => {
  it('lists the days after today that have study, with their blocks, up to a limit', () => {
    const days = laterDays(
      [
        s('t', '2026-12-13', 600, 650),
        s('a', '2026-12-14', 600, 650),
        s('b', '2026-12-14', 660, 710),
        s('m', '2026-12-15', 600, 650, { status: 'missed' }),
        s('c', '2026-12-16', 600, 640, { topicId: 'gases' }),
        s('d', '2026-12-17', 600, 640),
      ],
      '2026-12-13',
      2,
    )
    expect(days.map((d) => d.date)).toEqual(['2026-12-14', '2026-12-16'])
    expect(days[0]).toMatchObject({ studyMin: 100 })
    expect(days[0].blocks).toHaveLength(1)
  })
})

describe('laterDays topic names', () => {
  it('names each topic once per day, in order', () => {
    const [d] = laterDays(
      [s('a', '2026-12-14', 600, 650), s('b', '2026-12-14', 700, 750, { topicId: 'gases' }), s('c', '2026-12-14', 800, 850)],
      '2026-12-13',
      1,
    )
    expect(d.topics.map((t) => t.topicId)).toEqual(['bonding', 'gases'])
  })
})
