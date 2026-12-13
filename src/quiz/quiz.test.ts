import { describe, expect, it } from 'vitest'
import { confidenceAfterQuiz, parseQuiz, requestQuiz, requestQuizFromNotes } from './quiz'

const q = (question: string, answer = 0) => ({
  question,
  options: ['Negative', 'Positive', 'Zero', 'Depends on pressure'],
  answer,
  explain: 'Heat leaving the system makes the change negative.',
})

describe('parseQuiz', () => {
  it('keeps well-formed questions from an object or a JSON string', () => {
    const raw = { questions: [q('One?'), q('Two?', 1), q('Three?', 3)] }
    expect(parseQuiz(raw)).toHaveLength(3)
    expect(parseQuiz(JSON.stringify(raw))).toHaveLength(3)
    expect(parseQuiz(raw)[1]).toEqual({ ...q('Two?', 1) })
  })

  it('drops questions with a missing answer, an answer out of range or too few options', () => {
    const raw = {
      questions: [
        q('Good one?'),
        q('Good two?'),
        q('Good three?'),
        { ...q('Out of range?'), answer: 4 },
        { ...q('No answer?'), answer: undefined },
        { ...q('One option?'), options: ['Only'] },
        { ...q('Duplicate options?'), options: ['A', 'a', 'B', 'C'] },
        { question: '', options: ['A', 'B'], answer: 0 },
      ],
    }
    expect(parseQuiz(raw).map((x) => x.question)).toEqual(['Good one?', 'Good two?', 'Good three?'])
  })

  it('keeps at most five questions and drops repeats', () => {
    const raw = { questions: ['A?', 'B?', 'a?', 'C?', 'D?', 'E?', 'F?'].map((s) => q(s)) }
    expect(parseQuiz(raw).map((x) => x.question)).toEqual(['A?', 'B?', 'C?', 'D?', 'E?'])
  })

  it('gives nothing when fewer than three usable questions come back, or for junk', () => {
    expect(parseQuiz({ questions: [q('One?'), q('Two?')] })).toEqual([])
    expect(parseQuiz('not json')).toEqual([])
    expect(parseQuiz(null)).toEqual([])
    expect(parseQuiz({ questions: 'nope' })).toEqual([])
  })
})

describe('confidenceAfterQuiz', () => {
  it('moves confidence halfway toward what the score shows', () => {
    expect(confidenceAfterQuiz(2, 3, 4)).toBe(3)
    expect(confidenceAfterQuiz(2, 4, 4)).toBe(4)
    expect(confidenceAfterQuiz(3, 0, 4)).toBe(2)
    expect(confidenceAfterQuiz(5, 1, 4)).toBe(4)
    expect(confidenceAfterQuiz(1, 0, 3)).toBe(1)
    expect(confidenceAfterQuiz(5, 5, 5)).toBe(5)
  })

  it('keeps the old confidence when there were no questions', () => {
    expect(confidenceAfterQuiz(3, 0, 0)).toBe(3)
  })
})

describe('requestQuiz', () => {
  const ok = (body: unknown) => async () => new Response(JSON.stringify(body), { status: 200 })

  it('posts the course and topic and returns the parsed questions', async () => {
    let sent: { url: string; body: unknown } | undefined
    const fetchFn = async (url: string, init?: RequestInit) => {
      sent = { url, body: JSON.parse(String(init?.body)) }
      return new Response(JSON.stringify({ response: { questions: [q('A?'), q('B?'), q('C?')] } }))
    }
    const questions = await requestQuiz('General Chemistry', 'Thermochemistry', fetchFn)
    expect(questions).toHaveLength(3)
    expect(sent).toEqual({ url: '/api/quiz', body: { course: 'General Chemistry', topic: 'Thermochemistry', lang: 'en' } })
  })

  it('throws a message fit to show when the AI fails or sends nothing usable', async () => {
    await expect(requestQuiz('C', 'T', async () => new Response('{}', { status: 502 }))).rejects.toThrow(/rate yourself/)
    await expect(requestQuiz('C', 'T', ok({ response: { questions: [] } }))).rejects.toThrow(/rate yourself/)
    await expect(
      requestQuiz('C', 'T', async () => {
        throw new Error('offline')
      }),
    ).rejects.toThrow(/rate yourself/)
  })
})

describe('requestQuizFromNotes', () => {
  it('sends pasted notes with the topic', async () => {
    let body: unknown
    const fetchFn = async (_url: string, init?: RequestInit) => {
      body = JSON.parse(String(init?.body))
      return new Response(JSON.stringify({ response: { questions: [q('A?'), q('B?'), q('C?')] } }))
    }
    const out = await requestQuizFromNotes('Chemistry', 'Thermochemistry', { notes: 'Hess: same total enthalpy by any route.' }, fetchFn)
    expect(body).toEqual({ course: 'Chemistry', topic: 'Thermochemistry', lang: 'en', notes: 'Hess: same total enthalpy by any route.' })
    expect(out.questions).toHaveLength(3)
    expect(out.notes).toBe('Hess: same total enthalpy by any route.')
  })

  it('sends a PDF and keeps the text the server read from it', async () => {
    const fetchFn = async () => new Response(JSON.stringify({ response: { questions: [q('A?'), q('B?'), q('C?')], notes: 'Lecture 4 text' } }))
    const out = await requestQuizFromNotes('C', 'T', { notesPdf: 'JVBERi0xLjQK' }, fetchFn)
    expect(out.notes).toBe('Lecture 4 text')
  })

  it('explains an empty PDF and a quiz the notes could not support', async () => {
    await expect(requestQuizFromNotes('C', 'T', { notesPdf: 'JVBERi0xLjQK' }, async () => new Response('{}', { status: 422 }))).rejects.toThrow(/no text/i)
    await expect(requestQuizFromNotes('C', 'T', { notes: 'x' }, async () => new Response(JSON.stringify({ response: { questions: [] } })))).rejects.toThrow(/notes/)
  })
})
