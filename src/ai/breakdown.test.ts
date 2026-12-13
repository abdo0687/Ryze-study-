import { describe, expect, it } from 'vitest'
import { MAX_SYLLABUS_CHARS, parseBreakdown, requestBreakdown, toTopics } from './breakdown'

describe('parseBreakdown', () => {
  it('reads the topics from an object or a JSON string', () => {
    const topics = [{ name: 'Stoichiometry', minutes: 100 }]
    expect(parseBreakdown({ topics })).toEqual(topics)
    expect(parseBreakdown(JSON.stringify({ topics }))).toEqual(topics)
  })

  it('rounds minutes to 5 and keeps them between 10 and 300', () => {
    const got = parseBreakdown({ topics: [{ name: 'A', minutes: 3 }, { name: 'B', minutes: 999 }, { name: 'C', minutes: 62 }] })
    expect(got.map((t) => t.minutes)).toEqual([10, 300, 60])
  })

  it('drops blank, broken and repeated topics, trims names, and keeps at most 15', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ name: `Topic ${i}`, minutes: 30 }))
    expect(parseBreakdown({ topics: many })).toHaveLength(15)
    const got = parseBreakdown({
      topics: [{ name: '  Gas laws  ', minutes: 40 }, { name: 'gas laws', minutes: 50 }, { name: '', minutes: 30 }, { minutes: 30 }, { name: 'X', minutes: 'lots' }, 'nonsense'],
    })
    expect(got).toEqual([{ name: 'Gas laws', minutes: 40 }])
    expect(parseBreakdown({ topics: [{ name: 'y'.repeat(200), minutes: 30 }] })[0].name).toHaveLength(80)
  })

  it('gives an empty list for anything that is not a topic list', () => {
    for (const raw of [null, undefined, 'not json', 42, {}, { topics: 'x' }]) expect(parseBreakdown(raw)).toEqual([])
  })
})

describe('toTopics', () => {
  it('makes editable topics with middle confidence and normal weight', () => {
    const [t] = toTopics([{ name: 'Gas laws', minutes: 40 }], 'exam-1', () => 'id-1')
    expect(t).toEqual({ id: 'id-1', examId: 'exam-1', name: 'Gas laws', baseMinutes: 40, confidence: 3, weight: 2 })
  })
})

describe('requestBreakdown', () => {
  const syllabus = 'Ch 1 Gas laws. Ch 2 Thermochemistry and Hess law.'
  const reply = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status })

  it('posts the course and syllabus and returns the parsed topics', async () => {
    let sent: { url: string; body: unknown } | undefined
    const fetchFn = async (url: string | URL | Request, init?: RequestInit) => {
      sent = { url: String(url), body: JSON.parse(String(init?.body)) }
      return new Response(JSON.stringify({ response: { topics: [{ name: 'Gas laws', minutes: 40 }] } }))
    }
    const got = await requestBreakdown('Chemistry', syllabus, fetchFn)
    expect(sent).toEqual({ url: '/api/breakdown', body: { course: 'Chemistry', syllabus } })
    expect(got).toEqual([{ name: 'Gas laws', minutes: 40 }])
  })

  it('refuses a syllabus that is too short or too long before calling anything', async () => {
    const never = async () => {
      throw new Error('should not be called')
    }
    await expect(requestBreakdown('C', 'short', never)).rejects.toThrow(/Paste a bit more/)
    await expect(requestBreakdown('C', 'x'.repeat(MAX_SYLLABUS_CHARS + 1), never)).rejects.toThrow(/too long/)
  })

  it('fails with a plain message when the server fails or finds no topics', async () => {
    await expect(requestBreakdown('C', syllabus, reply(502, { error: 'AI down' }))).rejects.toThrow(/could not split/)
    await expect(requestBreakdown('C', syllabus, reply(200, { response: { topics: [] } }))).rejects.toThrow(/no topics/)
    const offline = async () => {
      throw new TypeError('Failed to fetch')
    }
    await expect(requestBreakdown('C', syllabus, offline)).rejects.toThrow(/could not split/)
  })
})
