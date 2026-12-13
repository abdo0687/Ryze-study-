import { describe, expect, it } from 'vitest'
import { addDays, weekday } from './dates'
import { awakeIntervals, dayCapacity, freeIntervals, packInterval, sessionSlots } from './supply'
import { DEFAULT_SETTINGS, type Commitment, type Exam, type Settings } from './types'

const h = (hours: number, minutes = 0) => hours * 60 + minutes

describe('dates', () => {
  it('adds days across a month end', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
  })

  it('gives the weekday of a date (0 = Sunday)', () => {
    expect(weekday('2026-12-13')).toBe(0)
    expect(weekday('2026-12-14')).toBe(1)
  })
})

describe('awakeIntervals', () => {
  it('handles a sleep window that crosses midnight', () => {
    expect(awakeIntervals({ startMin: h(23, 30), endMin: h(7, 30) })).toEqual([
      [h(7, 30), h(23, 30)],
    ])
  })

  it('handles a sleep window after midnight', () => {
    expect(awakeIntervals({ startMin: h(1), endMin: h(9) })).toEqual([
      [0, h(1)],
      [h(9), 1440],
    ])
  })
})

describe('freeIntervals', () => {
  const settings: Settings = { ...DEFAULT_SETTINGS, sleep: { startMin: h(23), endMin: h(8) } }

  it('removes weekly classes on their weekday only', () => {
    const lecture: Commitment = {
      id: 'c1',
      kind: 'weekly',
      title: 'Lecture',
      weekday: 1, // Monday
      startMin: h(10),
      endMin: h(12),
    }
    expect(freeIntervals('2026-12-14', { settings, commitments: [lecture], exams: [] })).toEqual([
      [h(8), h(10)],
      [h(12), h(23)],
    ])
    expect(freeIntervals('2026-12-15', { settings, commitments: [lecture], exams: [] })).toEqual([
      [h(8), h(23)],
    ])
  })

  it('removes one-off commitments on their date', () => {
    const shift: Commitment = {
      id: 'c2',
      kind: 'once',
      title: 'Shift',
      date: '2026-12-15',
      startMin: h(14),
      endMin: h(18),
    }
    expect(freeIntervals('2026-12-15', { settings, commitments: [shift], exams: [] })).toEqual([
      [h(8), h(14)],
      [h(18), h(23)],
    ])
  })

  it('blocks an exam plus the buffer before it', () => {
    const exam: Exam = {
      id: 'e1',
      course: 'Chemistry',
      date: '2026-12-14',
      startMin: h(18, 30),
      durationMin: 90,
      topics: [],
    }
    expect(freeIntervals('2026-12-14', { settings, commitments: [], exams: [exam] })).toEqual([
      [h(8), h(17, 30)],
      [h(20), h(23)],
    ])
  })

  it('drops time before the start minute', () => {
    expect(
      freeIntervals('2026-12-13', { settings, commitments: [], exams: [] }, { fromMin: h(19) }),
    ).toEqual([[h(19), h(23)]])
  })

  it('handles a commitment that runs past midnight on both days', () => {
    const late: Settings = { ...DEFAULT_SETTINGS, sleep: { startMin: h(1), endMin: h(9) } }
    const shift: Commitment = {
      id: 'c3',
      kind: 'once',
      title: 'Late shift',
      date: '2026-12-15',
      startMin: h(22),
      endMin: h(0, 30),
    }
    const ctx = { settings: late, commitments: [shift], exams: [] }
    expect(freeIntervals('2026-12-15', ctx)).toEqual([
      [0, h(1)],
      [h(9), h(22)],
    ])
    expect(freeIntervals('2026-12-16', ctx)).toEqual([
      [h(0, 30), h(1)],
      [h(9), 1440],
    ])
  })

  it('handles a weekly class that runs past midnight', () => {
    const late: Settings = { ...DEFAULT_SETTINGS, sleep: { startMin: h(2), endMin: h(9) } }
    const night: Commitment = {
      id: 'c4',
      kind: 'weekly',
      title: 'Night lab',
      weekday: 1, // Monday 23:00 to Tuesday 01:00
      startMin: h(23),
      endMin: h(1),
    }
    const ctx = { settings: late, commitments: [night], exams: [] }
    expect(freeIntervals('2026-12-15', ctx)).toEqual([
      [h(1), h(2)],
      [h(9), 1440],
    ])
  })

  it('drops time at or after the end minute', () => {
    expect(
      freeIntervals('2026-12-13', { settings, commitments: [], exams: [] }, { untilMin: h(12) }),
    ).toEqual([[h(8), h(12)]])
  })
})

describe('packInterval', () => {
  const s = DEFAULT_SETTINGS // 50 min sessions, 10 min breaks, 25 min shortest

  it('fits whole sessions with breaks between', () => {
    expect(packInterval(110, s)).toEqual([50, 50])
  })

  it('keeps a leftover that is long enough for a short session', () => {
    expect(packInterval(100, s)).toEqual([50, 40])
  })

  it('drops a leftover that is too short to be useful', () => {
    expect(packInterval(80, s)).toEqual([50])
    expect(packInterval(20, s)).toEqual([])
  })
})

describe('dayCapacity', () => {
  const s: Settings = { ...DEFAULT_SETTINGS, dailyCapMin: 240 }

  it('is the packed free time when that is under the cap', () => {
    expect(dayCapacity([[h(9), h(11)]], s)).toBe(100)
  })

  it('never goes above the daily cap', () => {
    expect(dayCapacity([[h(8), h(22)]], s)).toBe(240)
  })

  it('uses a lighter cap on the day after an exam', () => {
    // Cap 120: two 50-minute sessions; the 20 minutes left are shorter
    // than the shortest session, so they stay free.
    expect(dayCapacity([[h(8), h(22)]], s, { afterExam: true })).toBe(100)
  })

  it('always equals the minutes of the session slots', () => {
    const free: [number, number][] = [[h(8), h(13)], [h(15), h(15, 40)]]
    const slots = sessionSlots(free, s, 230)
    expect(dayCapacity(free, { ...s, dailyCapMin: 230 })).toBe(
      slots.reduce((sum, [a, b]) => sum + b - a, 0),
    )
  })
})

describe('sessionSlots', () => {
  const s = DEFAULT_SETTINGS

  it('places sessions with breaks between, in time order', () => {
    expect(sessionSlots([[h(9), h(10, 50)]], s, 300)).toEqual([
      [h(9), h(9, 50)],
      [h(10), h(10, 50)],
    ])
  })

  it('stops at the cap', () => {
    expect(sessionSlots([[h(9), h(10, 50)]], s, 60)).toEqual([[h(9), h(9, 50)]])
  })

  it('shortens the last slot to the cap when it is still long enough', () => {
    expect(sessionSlots([[h(9), h(10, 50)]], s, 80)).toEqual([
      [h(9), h(9, 50)],
      [h(10), h(10, 30)],
    ])
  })
})
