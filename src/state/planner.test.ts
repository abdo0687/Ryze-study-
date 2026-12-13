import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Exam } from '../scheduler'
import {
  applyCut,
  emptyState,
  loadState,
  markSession,
  momentOf,
  saveState,
  withPlan,
  type PlannerState,
} from './planner'

const h = (hours: number, minutes = 0) => hours * 60 + minutes

const exam: Exam = {
  id: 'A',
  course: 'Chemistry',
  date: '2026-12-16',
  startMin: h(14),
  durationMin: 120,
  topics: [
    { id: 't1', examId: 'A', name: 'Bonding', baseMinutes: 200, confidence: 2, weight: 3 },
    { id: 't2', examId: 'A', name: 'Gases', baseMinutes: 100, confidence: 4, weight: 1 },
  ],
}
const now = { date: '2026-12-13', minute: h(9) }

describe('loadState', () => {
  it('starts empty when nothing is saved', () => {
    expect(loadState(null)).toEqual(emptyState())
    expect(emptyState().settings).toEqual(DEFAULT_SETTINGS)
  })

  it('starts empty when the saved data is broken', () => {
    expect(loadState('not json')).toEqual(emptyState())
    expect(loadState('[1,2]')).toEqual(emptyState())
  })

  it('fills in settings added after the data was saved', () => {
    const old = JSON.stringify({ ...emptyState(), settings: { dailyCapMin: 120 } })
    expect(loadState(old).settings).toEqual({ ...DEFAULT_SETTINGS, dailyCapMin: 120 })
  })

  it('reads back what it saved', () => {
    const state = withPlan({ ...emptyState(), exams: [exam] }, now)
    expect(loadState(saveState(state))).toEqual(state)
  })
})

describe('momentOf', () => {
  it('reads the local date and minute of a clock time', () => {
    expect(momentOf(new Date(2026, 11, 13, 9, 30))).toEqual({ date: '2026-12-13', minute: h(9, 30) })
  })
})

describe('withPlan', () => {
  it('plans every exam and records what does not fit', () => {
    const state = withPlan({ ...emptyState(), exams: [exam] }, now)
    expect(state.sessions.length).toBeGreaterThan(0)
    expect(state.unscheduled).toEqual([])
  })
})

describe('markSession', () => {
  it('marks a session missed and moves its work later', () => {
    const planned = withPlan({ ...emptyState(), exams: [exam] }, now)
    const first = planned.sessions[0]
    const after = markSession(planned, first.id, 'missed', { date: first.date, minute: first.endMin })
    expect(after.sessions.find((s) => s.id === first.id)?.status).toBe('missed')
    const learnLeft = after.sessions
      .filter((s) => s.status === 'planned' && s.kind === 'learn')
      .reduce((sum, s) => sum + s.endMin - s.startMin, 0)
    expect(learnLeft).toBe(250 + 75) // nothing learned yet
  })
})

describe('applyCut', () => {
  const base: PlannerState = { ...emptyState(), exams: [exam] }

  it('drops a cut topic', () => {
    const after = applyCut(base, { examId: 'A', topicId: 't2', action: 'cut', minutesSaved: 75 }, now)
    expect(after.exams[0].topics.map((t) => t.id)).toEqual(['t1'])
  })

  it('shortens a trimmed topic by the minutes saved', () => {
    // t1 needs 250 learn minutes at confidence 2 (factor 1.25); saving 50
    // leaves 200, so its base drops to 160.
    const after = applyCut(base, { examId: 'A', topicId: 't1', action: 'trim', minutesSaved: 50 }, now)
    expect(after.exams[0].topics[0].baseMinutes).toBe(160)
  })
})
