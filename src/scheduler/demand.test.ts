import { describe, expect, it } from 'vitest'
import { examDemand, learnMinutes } from './demand'
import type { Exam, Topic } from './types'

const topic = (over: Partial<Topic> = {}): Topic => ({
  id: 't1',
  examId: 'e1',
  name: 'Topic',
  baseMinutes: 120,
  confidence: 3,
  weight: 2,
  ...over,
})

describe('learnMinutes', () => {
  it('keeps the base estimate at middling confidence', () => {
    expect(learnMinutes(topic({ confidence: 3 }))).toBe(120)
  })

  it('needs more time for weak topics and less for strong ones', () => {
    expect(learnMinutes(topic({ confidence: 1 }))).toBe(180)
    expect(learnMinutes(topic({ confidence: 5 }))).toBe(60)
  })

  it('rounds up to whole 5-minute steps', () => {
    // 50 x 1.25 = 62.5, rounded up to 65
    expect(learnMinutes(topic({ baseMinutes: 50, confidence: 2 }))).toBe(65)
  })
})

describe('examDemand', () => {
  const exam: Exam = {
    id: 'e1',
    course: 'Chemistry',
    date: '2026-12-14',
    startMin: 18 * 60 + 30,
    durationMin: 90,
    topics: [
      topic({ id: 'a', baseMinutes: 100, confidence: 3 }),
      topic({ id: 'b', baseMinutes: 100, confidence: 1 }),
    ],
  }

  it('adds 20% review on top of the learn minutes', () => {
    const d = examDemand(exam)
    expect(d.learnMin).toBe(250)
    expect(d.reviewMin).toBe(50)
    expect(d.totalMin).toBe(300)
  })

  it('needs nothing for an exam with no topics', () => {
    expect(examDemand({ ...exam, topics: [] }).totalMin).toBe(0)
  })
})
