import { getLang, t } from '../i18n/i18n'
import type { Confidence } from '../scheduler'
import { aiTimeout } from '../ai/timeout'

/** One multiple-choice question, as shown to the student. */
export interface QuizQuestion {
  question: string
  options: string[]
  /** Index into `options` of the right answer. */
  answer: number
  /** One or two sentences on why the answer is right. */
  explain: string
}

export const MIN_QUESTIONS = 3
export const MAX_QUESTIONS = 5
const MIN_OPTIONS = 2
const MAX_OPTIONS = 5
const MAX_TEXT = 300

const clean = (v: unknown): string =>
  typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, MAX_TEXT) : ''

/**
 * Turn whatever the AI sent back into a short quiz. The model's output is
 * never trusted: a question needs text, two to five distinct options and an
 * answer that points at one of them. Fewer than three usable questions is
 * no quiz at all, so the app falls back to a self-rating.
 */
export function parseQuiz(raw: unknown): QuizQuestion[] {
  let value = raw
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return []
    }
  }
  const list = (value as { questions?: unknown } | null)?.questions
  if (!Array.isArray(list)) return []

  const seen = new Set<string>()
  const out: QuizQuestion[] = []
  for (const item of list) {
    if (typeof item !== 'object' || item === null) continue
    const { question, options, answer, explain } = item as Record<string, unknown>
    const text = clean(question)
    if (text === '' || seen.has(text.toLowerCase())) continue
    if (!Array.isArray(options)) continue
    const opts = options.map(clean)
    const distinct = new Set(opts.map((o) => o.toLowerCase()))
    if (opts.length < MIN_OPTIONS || opts.length > MAX_OPTIONS || opts.includes('') || distinct.size !== opts.length) continue
    if (typeof answer !== 'number' || !Number.isInteger(answer) || answer < 0 || answer >= opts.length) continue
    seen.add(text.toLowerCase())
    out.push({ question: text, options: opts, answer, explain: clean(explain) })
    if (out.length === MAX_QUESTIONS) break
  }
  return out.length >= MIN_QUESTIONS ? out : []
}

const clamp = (n: number): Confidence => Math.min(5, Math.max(1, n)) as Confidence

/**
 * Confidence after a quiz. The score says where the student stands (none
 * right is a 1, all right is a 5); the new confidence moves halfway from the
 * old one toward that, so one lucky or unlucky quiz does not swing the plan.
 */
export function confidenceAfterQuiz(before: Confidence, correct: number, total: number): Confidence {
  if (total <= 0) return before
  const shown = 1 + Math.round((Math.min(correct, total) / total) * 4)
  return clamp(Math.round((before + shown) / 2))
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

const FAILED = 'The AI could not write a quiz just now. You can rate yourself instead.'

/** Ask the server for a short quiz on one topic. Throws a message fit to show. */
export async function requestQuiz(course: string, topic: string, fetchFn: Fetch = fetch): Promise<QuizQuestion[]> {
  let res: Response
  try {
    res = await fetchFn('/api/quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: aiTimeout(),
      body: JSON.stringify({ course: course.trim(), topic: topic.trim(), lang: getLang() }),
    })
  } catch {
    throw new Error(t(FAILED))
  }
  if (!res.ok) throw new Error(t(FAILED))
  const body = (await res.json().catch(() => null)) as { response?: unknown } | null
  const questions = parseQuiz(body?.response)
  if (questions.length === 0) throw new Error(t(FAILED))
  return questions
}

export type NotesSource = { notes: string } | { notesPdf: string }

/**
 * Ask for a quiz built only from the student's own notes, pasted or as a PDF.
 * Returns the questions and the notes text, so the app can reuse it next time.
 */
export async function requestQuizFromNotes(
  course: string,
  topic: string,
  source: NotesSource,
  fetchFn: Fetch = fetch,
): Promise<{ questions: QuizQuestion[]; notes: string }> {
  let res: Response
  try {
    res = await fetchFn('/api/quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: aiTimeout(),
      body: JSON.stringify({ course: course.trim(), topic: topic.trim(), lang: getLang(), ...source }),
    })
  } catch {
    throw new Error(t(FAILED))
  }
  if (res.status === 422) throw new Error(t('I found no text in that PDF. Try pasting the notes instead.'))
  if (res.status === 413) throw new Error(t('Those notes are too large. Paste the part for this topic.'))
  if (!res.ok) throw new Error(t(FAILED))
  const body = (await res.json().catch(() => null)) as { response?: { notes?: unknown } } | null
  const questions = parseQuiz(body?.response)
  if (questions.length === 0) {
    throw new Error(t("I couldn't write checked questions from those notes. Add a bit more on this topic, or rate yourself instead."))
  }
  const notes = typeof body?.response?.notes === 'string' ? body.response.notes : 'notes' in source ? source.notes : ''
  return { questions, notes }
}
