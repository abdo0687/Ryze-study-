import { describe, expect, it } from 'vitest'
import { capacityCheck } from './capacity'
import { DEFAULT_SETTINGS, type Exam, type PlannerInput, type Topic } from './types'

const h = (hours: number, minutes = 0) => hours * 60 + minutes

// Awake 08:00 to 23:00 (900 free minutes), cap 240 a day, no commitments.
// A full day is therefore worth exactly 240 study minutes.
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

// Exam A on Tue 15 Dec at 14:00. Capacity before it, from Sun 13 Dec 08:00:
// Sun 240 + Mon 240 + Tue 08:00-13:00 (250 packed, capped to 240) = 720.
const examA = (topics: Topic[]): Exam => ({
  id: 'A',
  course: 'Chemistry',
  date: '2026-12-15',
  startMin: h(14),
  durationMin: 120,
  topics,
})

const input = (exams: Exam[]): PlannerInput => ({
  exams,
  commitments: [],
  settings,
  from: { date: '2026-12-13', minute: h(8) },
})

describe('capacityCheck', () => {
  it('is green when the load fits comfortably', () => {
    // 500 learn + 100 review = 600 needed, 720 available: load 0.83
    const [a] = capacityCheck(input([examA([topic('t1', 'A', { baseMinutes: 500 })])]))
    expect(a.capacityMin).toBe(720)
    expect(a.demandMin).toBe(600)
    expect(a.status).toBe('green')
    expect(a.shortfallMin).toBe(0)
    expect(a.cuts).toEqual([])
  })

  it('is tight when the load is above 85% but still fits', () => {
    // 575 learn + 115 review = 690 needed of 720: load 0.96
    const [a] = capacityCheck(input([examA([topic('t1', 'A', { baseMinutes: 575 })])]))
    expect(a.status).toBe('tight')
  })

  it('is overloaded with a shortfall when it does not fit', () => {
    // 750 learn + 150 review = 900 needed of 720
    const [a] = capacityCheck(input([examA([topic('t1', 'A', { baseMinutes: 750 })])]))
    expect(a.status).toBe('overloaded')
    expect(a.shortfallMin).toBe(180)
  })

  it('counts earlier exams against the time before later ones', () => {
    // Exam B on Wed 16 Dec at 10:00. Before it: 720 (as above) + Tue after
    // exam A shares Tue's cap, so adds 0 + Wed 08:00-09:00 (50, light day) = 770.
    const examB: Exam = {
      id: 'B',
      course: 'System analysis',
      date: '2026-12-16',
      startMin: h(10),
      durationMin: 120,
      topics: [topic('b1', 'B', { baseMinutes: 130 })], // 130 + 30 review = 160
    }
    const [a, b] = capacityCheck(
      input([examB, examA([topic('t1', 'A', { baseMinutes: 500 })])]),
    )
    expect(a.examId).toBe('A')
    expect(b.examId).toBe('B')
    expect(b.capacityMin).toBe(770)
    expect(b.demandMin).toBe(760) // 600 for A plus 160 for B
    expect(b.status).toBe('tight')
  })

  it('suggests cutting known minor topics first, trimming the last one', () => {
    // learn: major 450 + minor 60 + mid 150 = 660; review 135; total 795.
    // Shortfall 75: cut minor (saves 60), then trim mid by 15.
    const [a] = capacityCheck(
      input([
        examA([
          topic('major', 'A', { baseMinutes: 300, confidence: 1, weight: 3 }),
          topic('minor', 'A', { baseMinutes: 120, confidence: 5, weight: 1 }),
          topic('mid', 'A', { baseMinutes: 200, confidence: 4, weight: 2 }),
        ]),
      ]),
    )
    expect(a.shortfallMin).toBe(75)
    expect(a.cuts).toEqual([
      { examId: 'A', topicId: 'minor', action: 'cut', minutesSaved: 60 },
      { examId: 'A', topicId: 'mid', action: 'trim', minutesSaved: 15 },
    ])
  })

  it('leaves out exams that have already started', () => {
    const past: Exam = { ...examA([topic('t1', 'A')]), id: 'P', date: '2026-12-12' }
    expect(capacityCheck(input([past]))).toEqual([])
  })
})
