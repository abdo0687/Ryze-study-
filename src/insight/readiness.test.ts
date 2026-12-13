import { describe, expect, it } from 'vitest'
import type { Confidence, Exam, StudySession, Topic, Weight } from '../scheduler'
import { readiness } from './readiness'

const topic = (id: string, confidence: Confidence, baseMinutes = 60, weight: Weight = 2): Topic => ({
  id,
  examId: 'chem',
  name: id,
  baseMinutes,
  confidence,
  weight,
})
const exam = (topics: Topic[]): Exam => ({ id: 'chem', course: 'Chemistry', date: '2026-12-15', startMin: 600, durationMin: 90, topics })
const sess = (id: string, topicId: string, status: StudySession['status'], min = 50): StudySession => ({
  id,
  examId: 'chem',
  topicId,
  kind: 'learn',
  date: '2026-12-14',
  startMin: 600,
  endMin: 600 + min,
  status,
})

describe('readiness', () => {
  it('is 0 before any study when every topic feels lost', () => {
    expect(readiness(exam([topic('a', 1), topic('b', 1)]), [sess('1', 'a', 'planned')]).percent).toBe(0)
  })

  it('is 100 when every session is done and every topic feels solid', () => {
    expect(readiness(exam([topic('a', 5)]), [sess('1', 'a', 'done')]).percent).toBe(100)
  })

  it('blends study done and how sure the student feels, half and half', () => {
    const r = readiness(exam([topic('a', 3)]), [sess('1', 'a', 'done'), sess('2', 'a', 'planned')])
    expect(r.percent).toBe(50)
  })

  it('counts bigger and heavier topics more', () => {
    const r = readiness(exam([topic('big', 5, 120, 3), topic('small', 1, 30, 1)]), [sess('1', 'big', 'done'), sess('2', 'small', 'planned')])
    expect(r.percent).toBe(92)
  })

  it('leaves missed sessions out of both sides', () => {
    const r = readiness(exam([topic('a', 1)]), [sess('1', 'a', 'done'), sess('2', 'a', 'missed')])
    expect(r.studiedPct).toBe(100)
  })

  it('names the weakest topic, or none when there are no topics', () => {
    expect(readiness(exam([topic('a', 4), topic('b', 2)]), []).weakest?.id).toBe('b')
    expect(readiness(exam([]), []).weakest).toBeNull()
    expect(readiness(exam([]), []).percent).toBe(0)
  })
})
