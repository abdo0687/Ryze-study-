import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Exam, type Topic } from '../scheduler'
import { nightMode, EVENING_FROM } from './night'

const h = (hours: number, minutes = 0) => hours * 60 + minutes
const topic = (id: string, confidence: Topic['confidence'], weight: Topic['weight'] = 2): Topic => ({
  id,
  examId: 'A',
  name: id,
  baseMinutes: 60,
  confidence,
  weight,
})
const exam: Exam = {
  id: 'A',
  course: 'Chemistry',
  date: '2026-12-14',
  startMin: h(18, 30),
  durationMin: 90,
  topics: [topic('strong', 5), topic('shaky', 2, 1), topic('lost', 1), topic('okay', 3), topic('shaky-major', 2, 3)],
}
const mistakes = [{ examId: 'A' }, { examId: 'A' }, { examId: 'B' }]
const at = (date: string, minute: number) => ({ date, minute })

describe('nightMode', () => {
  it('stays off during the day before an exam', () => {
    expect(nightMode([exam], mistakes, DEFAULT_SETTINGS, at('2026-12-13', h(15)))).toBeNull()
  })

  it('turns on the evening before: weakest topics first and that exam mistakes', () => {
    const night = nightMode([exam], mistakes, DEFAULT_SETTINGS, at('2026-12-13', EVENING_FROM))
    expect(night).toMatchObject({ kind: 'night-before', phase: 'review', mistakes: 2, sleepAt: h(23, 30) })
    expect(night?.exam.id).toBe('A')
    expect(night?.kind === 'night-before' && night.weakest.map((t) => t.id)).toEqual(['lost', 'shaky-major', 'shaky'])
  })

  it('says it is time to sleep from 15 minutes before the sleep window', () => {
    expect(nightMode([exam], mistakes, DEFAULT_SETTINGS, at('2026-12-13', h(23, 15)))).toMatchObject({ phase: 'sleep' })
    expect(nightMode([exam], mistakes, DEFAULT_SETTINGS, at('2026-12-13', h(23, 10)))).toMatchObject({ phase: 'review' })
  })

  it('still says sleep after midnight, before the exam-day wake-up', () => {
    expect(nightMode([exam], mistakes, DEFAULT_SETTINGS, at('2026-12-14', h(1)))).toMatchObject({ kind: 'night-before', phase: 'sleep' })
  })

  it('shows exam morning from wake-up until the exam starts', () => {
    expect(nightMode([exam], mistakes, DEFAULT_SETTINGS, at('2026-12-14', h(8)))).toMatchObject({
      kind: 'exam-day',
      minutesLeft: h(10, 30),
    })
    expect(nightMode([exam], mistakes, DEFAULT_SETTINGS, at('2026-12-14', h(18, 30)))).toBeNull()
  })

  it('picks the earliest exam when two are close', () => {
    const later = { ...exam, id: 'B', course: 'Physics', date: '2026-12-14', startMin: h(20) }
    expect(nightMode([later, exam], mistakes, DEFAULT_SETTINGS, at('2026-12-13', h(20)))?.exam.id).toBe('A')
  })
})
