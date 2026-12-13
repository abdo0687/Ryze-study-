import { afterEach, describe, expect, it } from 'vitest'
import { setLang } from '../i18n/i18n'
import { DEFAULT_SETTINGS, type Exam } from '../scheduler'
import {
  applyCut,
  emptyState,
  finishSession,
  loadState,
  markSession,
  momentOf,
  planChanges,
  recordPace,
  saveState,
  withPlan,
  type PlannerState,
  makeLighter,
  skipLighter,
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

describe('finishSession', () => {
  const planned = () => withPlan({ ...emptyState(), exams: [exam] }, now)
  const firstLearn = (s: PlannerState, topicId: string) =>
    s.sessions.find((x) => x.topicId === topicId && x.kind === 'learn' && x.status === 'planned')!
  const plannedMinutes = (s: PlannerState, topicId: string) =>
    s.sessions.filter((x) => x.topicId === topicId && x.status === 'planned').reduce((m, x) => m + x.endMin - x.startMin, 0)

  it('marks the session done and stores the new confidence of its topic', () => {
    const before = planned()
    const session = firstLearn(before, 't1')
    const after = finishSession(before, session.id, 4, now)
    expect(after.sessions.find((x) => x.id === session.id)?.status).toBe('done')
    expect(after.exams[0].topics.find((t) => t.id === 't1')?.confidence).toBe(4)
    expect(after.exams[0].topics.find((t) => t.id === 't2')?.confidence).toBe(4)
  })

  it('gives a topic more time when the quiz shows it is weaker than rated', () => {
    const before = planned()
    const session = firstLearn(before, 't2')
    const same = finishSession(before, session.id, null, now)
    const weaker = finishSession(before, session.id, 2, now)
    expect(plannedMinutes(weaker, 't2')).toBeGreaterThan(plannedMinutes(same, 't2'))
  })

  it('only marks the session done when there is no new confidence', () => {
    const before = planned()
    const session = firstLearn(before, 't1')
    const after = finishSession(before, session.id, null, now)
    expect(after.exams).toEqual(before.exams)
    expect(after.sessions.find((x) => x.id === session.id)?.status).toBe('done')
  })
})

describe('planChanges', () => {
  it('lists, per topic, how many planned minutes were added or removed', () => {
    const before = withPlan({ ...emptyState(), exams: [exam] }, now)
    const session = before.sessions.find((x) => x.topicId === 't2' && x.status === 'planned')!
    const after = finishSession(before, session.id, 2, now)
    const changes = planChanges(before, after)
    const gases = changes.find((c) => c.topicId === 't2')
    expect(gases?.name).toBe('Gases')
    expect(gases!.deltaMin).toBeGreaterThan(0)
    expect(changes.every((c) => c.deltaMin !== 0)).toBe(true)
  })

  it('does not count the finished session itself as a change', () => {
    const before = withPlan({ ...emptyState(), exams: [exam] }, now)
    const session = before.sessions.find((x) => x.topicId === 't1' && x.status === 'planned')!
    const after = finishSession(before, session.id, null, now)
    expect(planChanges(before, after).find((c) => c.topicId === 't1')).toBeUndefined()
  })

  it('names an exam review in the app language', () => {
    const before = withPlan({ ...emptyState(), exams: [exam] }, now)
    const after = { ...before, sessions: before.sessions.filter((x) => x.topicId !== null) }
    setLang('tr')
    const review = planChanges(before, after).find((c) => c.topicId === null)
    expect(review?.name).toBe('Chemistry tekrarı')
  })

  afterEach(() => setLang('en'))
})

describe('mistake deck in the saved state', () => {
  const wrong = { id: 'm1', examId: 'A', topicId: 't1', topic: 'Bonding', question: 'Q?', options: ['a', 'b'], answer: 0, explain: '', missedOn: '2026-12-13' }

  it('reads an older save without a deck as an empty deck, and keeps a saved deck', () => {
    const { mistakes: _, ...old } = emptyState()
    expect(loadState(JSON.stringify(old)).mistakes).toEqual([])
    const state = withPlan({ ...emptyState(), exams: [exam], mistakes: [wrong] }, now)
    expect(loadState(saveState(state)).mistakes).toEqual([wrong])
  })

  it('drops the mistakes of an exam that was deleted or has ended', () => {
    expect(withPlan({ ...emptyState(), exams: [], mistakes: [wrong] }, now).mistakes).toEqual([])
    expect(withPlan({ ...emptyState(), exams: [exam], mistakes: [wrong] }, { date: '2026-12-16', minute: h(17) }).mistakes).toEqual([])
  })
})

describe('recordPace', () => {
  const planned = () => withPlan({ ...emptyState(), exams: [exam] }, now)
  const planMinutes = (s: PlannerState) =>
    s.sessions.filter((x) => x.status === 'planned').reduce((m, x) => m + x.endMin - x.startMin, 0)
  const wanted = (s: PlannerState) => planMinutes(s) + s.unscheduled.reduce((m, u) => m + u.minutes, 0)

  it('starts with no pace answers and the plain estimate', () => {
    expect(planned().paceLog).toEqual([])
    expect(planned().settings.paceFactor).toBe(1)
  })

  it('stretches the rest of the plan when sessions take longer', () => {
    const before = planned()
    const after = recordPace(recordPace(before, 'longer', now), 'longer', now)
    expect(after.paceLog).toEqual([1.35, 1.35])
    expect(after.settings.paceFactor).toBe(1.25)
    expect(wanted(after)).toBeGreaterThan(wanted(before))
  })

  it('shrinks the rest of the plan when sessions are quicker', () => {
    const before = planned()
    const after = recordPace(before, 'shorter', now)
    expect(after.settings.paceFactor).toBe(0.9)
    expect(wanted(after)).toBeLessThan(wanted(before))
  })

  it('trims a topic by the shown minutes even at a slower pace', () => {
    const slow = withPlan({ ...emptyState(), exams: [exam], settings: { ...DEFAULT_SETTINGS, paceFactor: 1.5 } }, now)
    const t1 = slow.exams[0].topics[0]
    const after = applyCut(slow, { examId: 'A', topicId: 't1', action: 'trim', minutesSaved: 150 }, now)
    // 200 base x 1.25 confidence x 1.5 pace = 375; minus 150 leaves 225 = 120 base.
    expect(t1.baseMinutes).toBe(200)
    expect(after.exams[0].topics[0].baseMinutes).toBe(120)
  })

  it('reads an older save without pace answers', () => {
    const old = JSON.stringify({ ...emptyState(), paceLog: undefined })
    expect(loadState(old).paceLog).toEqual([])
  })
})

describe('lighter plan', () => {
  const planned = withPlan({ ...emptyState(), exams: [exam], settings: { ...DEFAULT_SETTINGS, dailyCapMin: 240 } }, now)

  it('takes a quarter off the daily limit and remembers the answer', () => {
    const after = makeLighter(planned, 'missed-2', now)
    expect(after.settings.dailyCapMin).toBe(180)
    expect(after.lighterAnsweredFor).toBe('missed-2')
    expect(after.sessions.length).toBeGreaterThan(0)
  })

  it('keeps the limit when the student says not now', () => {
    const after = skipLighter(planned, 'missed-2')
    expect(after.settings.dailyCapMin).toBe(240)
    expect(after.lighterAnsweredFor).toBe('missed-2')
  })

  it('keeps the answer across a reload', () => {
    const saved = saveState(makeLighter(planned, 'missed-2', now))
    expect(loadState(saved).lighterAnsweredFor).toBe('missed-2')
    expect(loadState('{}').lighterAnsweredFor).toBeNull()
  })
})
