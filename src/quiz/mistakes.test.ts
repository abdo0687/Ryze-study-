import { describe, expect, it } from 'vitest'
import type { Exam } from '../scheduler'
import { addMistakes, afterReview, dueReviews, keepLiveMistakes, type Mistake } from './mistakes'

const exam = (id: string, date: string, startMin = 18 * 60 + 30): Exam => ({ id, course: id.toUpperCase(), date, startMin, durationMin: 120, topics: [] })
const chem = exam('chem', '2026-12-15')
const sys = exam('sys', '2026-12-18', 10 * 60)
const q = (question: string) => ({ question, options: ['a', 'b', 'c'], answer: 1, explain: 'because' })

const base: Mistake[] = addMistakes([], { examId: 'chem', topicId: 'chem-1', topic: 'Gas laws', today: '2026-12-13' }, [q('What is PV?'), q('Boyle?')])

describe('addMistakes', () => {
  it('keeps each wrong answer with its exam, topic and the day it was missed', () => {
    expect(base).toHaveLength(2)
    expect(base[0]).toMatchObject({ examId: 'chem', topicId: 'chem-1', topic: 'Gas laws', question: 'What is PV?', answer: 1, missedOn: '2026-12-13' })
    expect(new Set(base.map((m) => m.id)).size).toBe(2)
  })

  it('does not add the same question twice for one exam', () => {
    const again = addMistakes(base, { examId: 'chem', topicId: 'chem-1', topic: 'Gas laws', today: '2026-12-14' }, [q('what is  PV?'), q('Charles?')])
    expect(again.map((m) => m.question)).toEqual(['What is PV?', 'Boyle?', 'Charles?'])
  })
})

describe('dueReviews', () => {
  const deck = addMistakes(base, { examId: 'sys', topicId: null, topic: 'ER diagrams', today: '2026-12-13' }, [q('Crow foot?')])

  it('brings an exam\'s mistakes back from the day before until it starts', () => {
    expect(dueReviews(deck, [chem, sys], { date: '2026-12-13', minute: 20 * 60 })).toEqual([])
    const due = dueReviews(deck, [chem, sys], { date: '2026-12-14', minute: 9 * 60 })
    expect(due.map((d) => [d.exam.id, d.mistakes.length])).toEqual([['chem', 2]])
    expect(dueReviews(deck, [chem, sys], { date: '2026-12-15', minute: 17 * 60 })).toHaveLength(1)
    expect(dueReviews(deck, [chem, sys], { date: '2026-12-15', minute: 18 * 60 + 30 })).toEqual([])
  })

  it('lists nothing for an exam with an empty deck', () => {
    expect(dueReviews([], [chem], { date: '2026-12-14', minute: 9 * 60 })).toEqual([])
  })
})

describe('afterReview', () => {
  it('takes out what was answered right and keeps the rest', () => {
    const left = afterReview(base, [{ id: base[0].id, right: true }, { id: base[1].id, right: false }])
    expect(left.map((m) => m.question)).toEqual(['Boyle?'])
  })
})

describe('keepLiveMistakes', () => {
  it('drops mistakes of deleted or finished exams', () => {
    const deck = addMistakes(base, { examId: 'gone', topicId: null, topic: 'x', today: '2026-12-13' }, [q('Lost?')])
    expect(keepLiveMistakes(deck, [chem], { date: '2026-12-14', minute: 0 })).toHaveLength(2)
    expect(keepLiveMistakes(deck, [chem], { date: '2026-12-15', minute: 21 * 60 })).toHaveLength(0)
  })
})
