import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Commitment, type Exam } from '../scheduler'
import { weekGlance } from './glance'

const settings = { ...DEFAULT_SETTINGS, sleep: { startMin: 23 * 60 + 30, endMin: 7 * 60 + 30 }, dailyCapMin: 240 }
const lecture: Commitment = { id: 'c1', kind: 'weekly', title: 'Lecture', weekday: 1, startMin: 9 * 60, endMin: 12 * 60 }
const exam: Exam = { id: 'e1', course: 'Chemistry', date: '2026-12-15', startMin: 18 * 60 + 30, durationMin: 90, topics: [] }

describe('weekGlance', () => {
  // 2026-12-13 is a Sunday.
  const days = weekGlance('2026-12-13', { settings, commitments: [lecture], exams: [exam] })

  it('covers seven days from today, between waking and sleeping', () => {
    expect(days.map((d) => d.date)).toEqual([
      '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19',
    ])
    expect(days[0].span).toEqual([7 * 60 + 30, 23 * 60 + 30])
  })

  it('marks classes as busy only on their weekday', () => {
    expect(days[0].busy).toEqual([])
    expect(days[1].busy).toEqual([{ from: 9 * 60, to: 12 * 60, title: 'Lecture' }])
  })

  it('shows the exam on its day and keeps the hour before it free of study', () => {
    expect(days[2].exam).toEqual({ course: 'Chemistry', startMin: 18 * 60 + 30 })
    expect(days[1].exam).toBeUndefined()
  })

  it('gives the study time each day can hold, capped by the daily limit and lighter after an exam', () => {
    expect(days[0].studyMin).toBe(240)
    // Half of 4 h, in whole 50-minute sessions.
    expect(days[3].studyMin).toBe(100)
  })

  it('counts only the room left today once the day has started', () => {
    // At 21:00 on Sunday, 21:00 to 23:30 is left: the session slots that fit there, breaks left out.
    const evening = weekGlance('2026-12-13', { settings, commitments: [lecture], exams: [exam] }, 21 * 60)
    expect(evening[0].studyMin).toBe(130)
    expect(evening[1].studyMin).toBe(days[1].studyMin)
  })
})
