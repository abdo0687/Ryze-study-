import { describe, expect, it } from 'vitest'
import { addDays } from './dates'
import { examDemand } from './demand'
import { generatePlan, replan, type PlanResult } from './plan'
import { dayCap, freeIntervals } from './supply'
import {
  DEFAULT_SETTINGS,
  type Commitment,
  type Exam,
  type PlannerInput,
  type StudySession,
  type Topic,
} from './types'

const h = (hours: number, minutes = 0) => hours * 60 + minutes

// Awake 08:00 to 23:00, cap 240 a day, 50-minute sessions, 10-minute breaks.
const settings = { ...DEFAULT_SETTINGS, dailyCapMin: 240, sleep: { startMin: h(23), endMin: h(8) } }

const topic = (id: string, examId: string, over: Partial<Topic> = {}): Topic => ({
  id,
  examId,
  name: id,
  baseMinutes: 100,
  confidence: 3,
  weight: 2,
  ...over,
})

const exam = (id: string, date: string, startMin: number, topics: Topic[]): Exam => ({
  id,
  course: id,
  date,
  startMin,
  durationMin: 120,
  topics,
})

const input = (
  exams: Exam[],
  over: Partial<PlannerInput> = {},
): PlannerInput => ({
  exams,
  commitments: [],
  settings,
  from: { date: '2026-12-13', minute: h(8) },
  ...over,
})

const minutes = (s: StudySession) => s.endMin - s.startMin
const total = (sessions: StudySession[]) => sessions.reduce((sum, s) => sum + minutes(s), 0)
const unscheduledTotal = (r: PlanResult) => r.unscheduled.reduce((sum, u) => sum + u.minutes, 0)

// A busy two-exam week used by several tests.
const lecture: Commitment = {
  id: 'lec',
  kind: 'weekly',
  title: 'Lecture',
  weekday: 1,
  startMin: h(10),
  endMin: h(12),
}
const busyWeek = input(
  [
    // A needs 390 minutes, B needs 420; 870 exist before B.
    exam('A', '2026-12-15', h(14), [
      topic('a1', 'A', { baseMinutes: 200, confidence: 2 }),
      topic('a2', 'A', { baseMinutes: 100, confidence: 4 }),
    ]),
    exam('B', '2026-12-17', h(10), [
      topic('b1', 'B', { baseMinutes: 200, confidence: 1, weight: 3 }),
      topic('b2', 'B', { baseMinutes: 100, confidence: 5, weight: 1 }),
    ]),
  ],
  { commitments: [lecture] },
)

describe('generatePlan', () => {
  it('never schedules above the daily cap, or the lighter cap after an exam', () => {
    const { sessions } = generatePlan(busyWeek)
    const perDay = new Map<string, number>()
    for (const s of sessions) perDay.set(s.date, (perDay.get(s.date) ?? 0) + minutes(s))
    for (const [date, used] of perDay) {
      const afterExam = busyWeek.exams.some((e) => addDays(e.date, 1) === date)
      expect(used, date).toBeLessThanOrEqual(dayCap(settings, afterExam))
    }
  })

  it('never overlaps sleep, commitments, exams or the buffer before an exam', () => {
    const { sessions } = generatePlan(busyWeek)
    expect(sessions.length).toBeGreaterThan(0)
    for (const s of sessions) {
      const free = freeIntervals(s.date, busyWeek)
      const inside = free.some(([a, b]) => s.startMin >= a && s.endMin <= b)
      expect(inside, `${s.id}`).toBe(true)
    }
  })

  it('never puts sessions for an exam after it starts', () => {
    const { sessions } = generatePlan(busyWeek)
    for (const s of sessions) {
      const e = busyWeek.exams.find((x) => x.id === s.examId)!
      const before = s.date < e.date || (s.date === e.date && s.endMin <= e.startMin)
      expect(before, s.id).toBe(true)
    }
  })

  it('never double-books a minute', () => {
    const { sessions } = generatePlan(busyWeek)
    const byDay = new Map<string, StudySession[]>()
    for (const s of sessions) byDay.set(s.date, [...(byDay.get(s.date) ?? []), s])
    for (const day of byDay.values()) {
      const sorted = [...day].sort((a, b) => a.startMin - b.startMin)
      for (let i = 1; i < sorted.length; i++) {
        expect(sorted[i].startMin).toBeGreaterThanOrEqual(sorted[i - 1].endMin)
      }
    }
  })

  it('schedules everything when the week fits', () => {
    const result = generatePlan(busyWeek)
    const demand = busyWeek.exams.reduce((sum, e) => sum + examDemand(e).totalMin, 0)
    expect(result.unscheduled).toEqual([])
    expect(total(result.sessions)).toBe(demand)
  })

  it('starts with the weakest topic', () => {
    const { sessions } = generatePlan(
      input([
        exam('A', '2026-12-16', h(14), [
          topic('strong', 'A', { confidence: 5 }),
          topic('weak', 'A', { confidence: 1 }),
          topic('middle', 'A', { confidence: 3 }),
        ]),
      ]),
    )
    expect(sessions[0].topicId).toBe('weak')
  })

  it('breaks confidence ties by weight', () => {
    const { sessions } = generatePlan(
      input([
        exam('A', '2026-12-16', h(14), [
          topic('minor', 'A', { confidence: 2, weight: 1 }),
          topic('major', 'A', { confidence: 2, weight: 3 }),
        ]),
      ]),
    )
    expect(sessions[0].topicId).toBe('major')
  })

  it('spaces review three days and one day before the exam', () => {
    const { sessions } = generatePlan(
      input([exam('A', '2026-12-18', h(14), [topic('t', 'A', { baseMinutes: 100 })])]),
    )
    const reviewDays = sessions.filter((s) => s.kind === 'review').map((s) => s.date)
    expect(reviewDays).toEqual(['2026-12-15', '2026-12-17'])
    expect(sessions.filter((s) => s.kind === 'review').every((s) => s.topicId === null)).toBe(true)
  })

  it('still fits review in when the exam is tomorrow', () => {
    const { sessions, unscheduled } = generatePlan(
      input([exam('A', '2026-12-14', h(14), [topic('t', 'A', { baseMinutes: 100 })])]),
    )
    expect(unscheduled).toEqual([])
    expect(sessions.filter((s) => s.kind === 'review').length).toBeGreaterThan(0)
  })

  it('gives a later, heavier exam time before a nearer, lighter one is finished', () => {
    // A needs 120 of the 720 minutes before it; B needs 600 of 770. Working
    // only on A first would waste B's tighter margin, so B starts at once.
    const result = generatePlan(
      input([
        exam('A', '2026-12-15', h(14), [topic('a', 'A', { baseMinutes: 100 })]),
        exam('B', '2026-12-16', h(10), [topic('b', 'B', { baseMinutes: 500 })]),
      ]),
    )
    expect(result.sessions[0].examId).toBe('B')
    expect(result.unscheduled).toEqual([])
  })

  it('reports what does not fit instead of breaking the cap', () => {
    const overloaded = input([exam('A', '2026-12-15', h(14), [topic('t', 'A', { baseMinutes: 900 })])])
    const result = generatePlan(overloaded)
    // 900 + 180 review needed; 720 minutes exist before the exam.
    expect(total(result.sessions)).toBe(720)
    expect(unscheduledTotal(result)).toBe(1080 - 720)
  })

  it('does not let a later exam that cannot fit take time a nearer exam needs', () => {
    // A fits on its own: 390 minutes needed, 480 before it.
    // B is hopeless: 1200 minutes needed and only 720 more exist before it.
    const week = input([
      exam('A', '2026-12-15', h(8), [
        topic('a1', 'A', { baseMinutes: 200, confidence: 2 }),
        topic('a2', 'A', { baseMinutes: 100, confidence: 4 }),
      ]),
      exam('B', '2026-12-18', h(8), [topic('b1', 'B', { baseMinutes: 1000 })]),
    ])
    const { sessions, unscheduled } = generatePlan(week)
    const forA = sessions.filter((s) => s.examId === 'A')
    expect(total(forA)).toBe(examDemand(week.exams[0]).totalMin)
    expect(unscheduled.every((u) => u.examId === 'B')).toBe(true)
  })

  it('keeps the slots of two exams on the same day apart', () => {
    const sameDay = input([
      exam('A', '2026-12-15', h(10), [topic('a', 'A', { baseMinutes: 200 })]),
      exam('C', '2026-12-15', h(16), [topic('c', 'C', { baseMinutes: 200 })]),
    ])
    const { sessions } = generatePlan(sameDay)
    const onTheDay = sessions.filter((s) => s.date === '2026-12-15')
    // Exam A blocks 09:00 to 12:00 (buffer included).
    expect(onTheDay.every((s) => s.endMin <= h(9) || s.startMin >= h(12))).toBe(true)
  })

  it('starts tomorrow when it is already too late tonight', () => {
    const lateNight = input([exam('A', '2026-12-16', h(14), [topic('t', 'A')])], {
      from: { date: '2026-12-13', minute: h(22, 50) },
    })
    expect(generatePlan(lateNight).sessions[0].date).toBe('2026-12-14')
  })

  it('ignores a topic with no study time', () => {
    const { sessions, unscheduled } = generatePlan(
      input([exam('A', '2026-12-16', h(14), [topic('empty', 'A', { baseMinutes: 0 })])]),
    )
    expect(sessions).toEqual([])
    expect(unscheduled).toEqual([])
  })

  it('skips the minutes already done', () => {
    const done: StudySession[] = [
      {
        id: 'old',
        examId: 'A',
        topicId: 't',
        kind: 'learn',
        date: '2026-12-12',
        startMin: h(9),
        endMin: h(9, 50),
        status: 'done',
      },
    ]
    const plain = generatePlan(input([exam('A', '2026-12-16', h(14), [topic('t', 'A')])]))
    const withDone = generatePlan(input([exam('A', '2026-12-16', h(14), [topic('t', 'A')])]), done)
    const learn = (r: PlanResult) => total(r.sessions.filter((s) => s.kind === 'learn'))
    expect(learn(plain) - learn(withDone)).toBe(50)
  })

  it('learns every topic of an exam before reviewing it', () => {
    const { sessions } = generatePlan(busyWeek)
    for (const e of busyWeek.exams) {
      const own = sessions.filter((s) => s.examId === e.id)
      const firstReview = own.findIndex((s) => s.kind === 'review')
      const lastLearn = own.map((s) => s.kind).lastIndexOf('learn')
      if (firstReview >= 0) expect(firstReview, e.id).toBeGreaterThan(lastLearn)
    }
  })

  it('finishes learning before the exam day when there is room', () => {
    const { sessions } = generatePlan(busyWeek)
    for (const e of busyWeek.exams) {
      const learnOnExamDay = sessions.filter(
        (s) => s.examId === e.id && s.kind === 'learn' && s.date === e.date,
      )
      expect(learnOnExamDay, e.id).toEqual([])
    }
  })

  it('never cuts learning into pieces shorter than 10 minutes', () => {
    // Topic sizes that do not line up with 50-minute sessions or the class gap.
    const week = input(
      [
        exam('A', '2026-12-15', h(18, 30), [
          topic('a1', 'A', { baseMinutes: 95, confidence: 3 }),
          topic('a2', 'A', { baseMinutes: 65, confidence: 3 }),
          topic('a3', 'A', { baseMinutes: 85, confidence: 3 }),
          topic('a4', 'A', { baseMinutes: 40, confidence: 3 }),
        ]),
      ],
      { commitments: [{ ...lecture, weekday: 1, startMin: h(9), endMin: h(12, 50) }], from: { date: '2026-12-13', minute: h(16, 32) } },
    )
    const { sessions } = generatePlan(week)
    const learn = sessions.filter((s) => s.kind === 'learn')
    expect(learn.length).toBeGreaterThan(0)
    for (const s of learn) expect(minutes(s), `${s.topicId} on ${s.date} at ${s.startMin}`).toBeGreaterThanOrEqual(10)
  })

  it('merges back-to-back pieces of the same work into one session', () => {
    const { sessions } = generatePlan(busyWeek)
    for (let i = 1; i < sessions.length; i++) {
      const [a, b] = [sessions[i - 1], sessions[i]]
      const sameWork = a.examId === b.examId && a.kind === b.kind && a.topicId === b.topicId
      const touching = a.date === b.date && a.endMin === b.startMin
      expect(sameWork && touching, b.id).toBe(false)
    }
  })

  it('gives the same plan for the same input', () => {
    expect(generatePlan(busyWeek)).toEqual(generatePlan(busyWeek))
  })
})

describe('replan', () => {
  const oneExam = (from = { date: '2026-12-13', minute: h(8) }) =>
    input([exam('A', '2026-12-16', h(14), [topic('t', 'A', { baseMinutes: 200 })])], { from })

  const mark = (sessions: StudySession[], id: string, status: 'done' | 'missed') =>
    sessions.map((s) => (s.id === id ? { ...s, status } : s))

  it('changes nothing when nothing was marked', () => {
    const plan = generatePlan(busyWeek)
    expect(replan(busyWeek, plan.sessions)).toEqual(plan)
  })

  it('keeps done sessions and plans only the rest', () => {
    const plan = generatePlan(oneExam())
    const first = plan.sessions[0]
    const after = replan(oneExam({ date: first.date, minute: first.endMin }), mark(plan.sessions, first.id, 'done'))
    expect(after.sessions[0]).toEqual({ ...first, status: 'done' })
    const learnPlanned = total(after.sessions.filter((s) => s.status === 'planned' && s.kind === 'learn'))
    expect(learnPlanned).toBe(200 - minutes(first))
  })

  it('moves the work of a missed session later', () => {
    const plan = generatePlan(oneExam())
    const first = plan.sessions[0]
    const after = replan(oneExam({ date: first.date, minute: first.endMin }), mark(plan.sessions, first.id, 'missed'))
    expect(after.sessions[0]).toEqual({ ...first, status: 'missed' })
    const learnPlanned = total(after.sessions.filter((s) => s.status === 'planned' && s.kind === 'learn'))
    expect(learnPlanned).toBe(200)
    expect(after.unscheduled).toEqual([])
  })

  it('does not reuse the slot of an upcoming session marked missed', () => {
    const plan = generatePlan(oneExam())
    const third = plan.sessions[2]
    const after = replan(oneExam(), mark(plan.sessions, third.id, 'missed'))
    const clash = after.sessions.filter(
      (s) => s.status === 'planned' && s.date === third.date && s.startMin < third.endMin && s.endMin > third.startMin,
    )
    expect(clash).toEqual([])
  })

  it('counts study already done today against today\'s cap', () => {
    const plan = generatePlan(busyWeek)
    const today = plan.sessions.filter((s) => s.date === '2026-12-13')
    let marked = plan.sessions
    for (const s of today.slice(0, 2)) marked = mark(marked, s.id, 'done')
    const after = replan({ ...busyWeek, from: { date: '2026-12-13', minute: today[1].endMin } }, marked)
    const usedToday = total(after.sessions.filter((s) => s.date === '2026-12-13' && s.status !== 'missed'))
    expect(usedToday).toBeLessThanOrEqual(settings.dailyCapMin)
  })

  it('plans only review once every topic of an exam is done', () => {
    const plan = generatePlan(oneExam())
    const learned = plan.sessions.map((s) => (s.kind === 'learn' ? { ...s, status: 'done' as const } : s))
    const after = replan(oneExam({ date: '2026-12-14', minute: h(8) }), learned)
    const planned = after.sessions.filter((s) => s.status === 'planned')
    expect(planned.length).toBeGreaterThan(0)
    expect(planned.every((s) => s.kind === 'review')).toBe(true)
  })
})
