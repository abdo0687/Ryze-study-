import { addDays, type Exam, type ISODate, type MinuteOfDay } from '../scheduler'
import type { QuizQuestion } from './quiz'

/** A quiz question the student got wrong, kept to practise before the exam. */
export interface Mistake extends QuizQuestion {
  id: string
  examId: string
  topicId: string | null
  topic: string
  missedOn: ISODate
}

type Moment = { date: ISODate; minute: MinuteOfDay }

const key = (examId: string, question: string) => `${examId}|${question.toLowerCase().replace(/\s+/g, ' ').trim()}`

let counter = 0
const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `m-${Date.now()}-${++counter}`

/** Add the questions missed in one quiz. A question already in the deck for that exam is not added again. */
export function addMistakes(
  deck: Mistake[],
  from: { examId: string; topicId: string | null; topic: string; today: ISODate },
  wrong: QuizQuestion[],
): Mistake[] {
  const seen = new Set(deck.map((m) => key(m.examId, m.question)))
  const added: Mistake[] = []
  for (const q of wrong) {
    const k = key(from.examId, q.question)
    if (seen.has(k)) continue
    seen.add(k)
    added.push({ ...q, id: newId(), examId: from.examId, topicId: from.topicId, topic: from.topic, missedOn: from.today })
  }
  return [...deck, ...added]
}

const started = (exam: Exam, now: Moment) =>
  exam.date < now.date || (exam.date === now.date && now.minute >= exam.startMin)

/**
 * Exams whose mistakes come back now: from the day before the exam until it
 * starts, nearest exam first.
 */
export function dueReviews(deck: Mistake[], exams: Exam[], now: Moment): { exam: Exam; mistakes: Mistake[] }[] {
  return exams
    .filter((e) => !started(e, now) && (e.date === now.date || e.date === addDays(now.date, 1)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)
    .map((exam) => ({ exam, mistakes: deck.filter((m) => m.examId === exam.id) }))
    .filter((d) => d.mistakes.length > 0)
}

/** After a review: questions answered right leave the deck, the others stay. */
export function afterReview(deck: Mistake[], results: { id: string; right: boolean }[]): Mistake[] {
  const fixed = new Set(results.filter((r) => r.right).map((r) => r.id))
  return deck.filter((m) => !fixed.has(m.id))
}

/** Keep only mistakes of exams that still exist and have not ended. */
export function keepLiveMistakes(deck: Mistake[], exams: Exam[], now: Moment): Mistake[] {
  const live = new Set(
    exams
      .filter((e) => e.date > now.date || (e.date === now.date && now.minute < e.startMin + e.durationMin))
      .map((e) => e.id),
  )
  return deck.filter((m) => live.has(m.examId))
}
