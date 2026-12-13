import { describe, expect, it } from 'vitest'
import type { Exam, StudySession } from '../scheduler'
import { dueReminders } from './reminders'

const exam: Exam = {
  id: 'chem',
  course: 'General Chemistry',
  date: '2026-12-15',
  startMin: 18 * 60 + 30,
  durationMin: 90,
  topics: [{ id: 'bond', examId: 'chem', name: 'Chemical bonding', baseMinutes: 120, confidence: 2, weight: 3 }],
}
const session = (id: string, date: string, startMin: number, extra: Partial<StudySession> = {}): StudySession => ({
  id,
  examId: 'chem',
  topicId: 'bond',
  kind: 'learn',
  date,
  startMin,
  endMin: startMin + 50,
  status: 'planned',
  ...extra,
})

describe('dueReminders', () => {
  it('reminds about a session that starts within ten minutes', () => {
    const out = dueReminders({ sessions: [session('a', '2026-12-13', 18 * 60)], exams: [exam], now: { date: '2026-12-13', minute: 17 * 60 + 52 }, sent: new Set() })
    expect(out).toHaveLength(1)
    expect(out[0].id).toBe('start:a')
    expect(out[0].title).toBe('Chemical bonding at 18:00')
    expect(out[0].body).toContain('General Chemistry')
  })

  it('says nothing too early, after the start, twice, or for a finished session', () => {
    const now = { date: '2026-12-13', minute: 17 * 60 + 40 }
    expect(dueReminders({ sessions: [session('a', '2026-12-13', 18 * 60)], exams: [exam], now, sent: new Set() })).toEqual([])
    const at = { date: '2026-12-13', minute: 18 * 60 + 1 }
    expect(dueReminders({ sessions: [session('a', '2026-12-13', 18 * 60)], exams: [exam], now: at, sent: new Set() })).toEqual([])
    const soon = { date: '2026-12-13', minute: 17 * 60 + 55 }
    expect(dueReminders({ sessions: [session('a', '2026-12-13', 18 * 60)], exams: [exam], now: soon, sent: new Set(['start:a']) })).toEqual([])
    expect(dueReminders({ sessions: [session('a', '2026-12-13', 18 * 60, { status: 'done' })], exams: [exam], now: soon, sent: new Set() })).toEqual([])
  })

  it('names a review session by its course', () => {
    const out = dueReminders({ sessions: [session('r', '2026-12-13', 18 * 60, { kind: 'review', topicId: null })], exams: [exam], now: { date: '2026-12-13', minute: 17 * 60 + 55 }, sent: new Set() })
    expect(out[0].title).toBe('Review General Chemistry at 18:00')
  })

  it('nudges once a day, after 9:00, when earlier sessions were never marked', () => {
    const sessions = [session('old1', '2026-12-12', 10 * 60), session('old2', '2026-12-12', 14 * 60), session('old3', '2026-12-12', 16 * 60, { status: 'done' })]
    const early = { date: '2026-12-13', minute: 7 * 60 }
    expect(dueReminders({ sessions, exams: [exam], now: early, sent: new Set() })).toEqual([])
    const morning = { date: '2026-12-13', minute: 9 * 60 + 5 }
    const out = dueReminders({ sessions, exams: [exam], now: morning, sent: new Set() })
    expect(out).toHaveLength(1)
    expect(out[0].id).toBe('nudge:2026-12-13')
    expect(out[0].body).toContain('2 sessions')
    expect(dueReminders({ sessions, exams: [exam], now: morning, sent: new Set(['nudge:2026-12-13']) })).toEqual([])
  })
})
