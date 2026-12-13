import { describe, expect, it } from 'vitest'
import worker, { AI_REQUESTS_PER_MINUTE, MAX_BODY_BYTES, MODEL } from './_worker.js'

const fakeEnv = (run) => ({
  AI: { run },
  ASSETS: { fetch: async (req) => new Response(`asset ${new URL(req.url).pathname}`) },
})
const post = (body) =>
  new Request('https://crunchless.test/api/breakdown', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
const syllabus = 'Ch 1 Gas laws. Ch 2 Thermochemistry and Hess law.'

describe('worker', () => {
  it('serves the app for every other path', async () => {
    const res = await worker.fetch(new Request('https://crunchless.test/'), fakeEnv(async () => ({})))
    expect(await res.text()).toBe('asset /')
  })

  it('asks the model for topics and returns its answer', async () => {
    let call
    const env = fakeEnv(async (model, input) => {
      call = { model, input }
      return { response: { topics: [{ name: 'Gas laws', minutes: 40 }] } }
    })
    const res = await worker.fetch(post({ course: 'Chemistry', syllabus }), env)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ response: { topics: [{ name: 'Gas laws', minutes: 40 }] } })
    expect(call.model).toBe(MODEL)
    expect(call.input.response_format.type).toBe('json_schema')
    expect(call.input.messages.at(-1).content).toContain(syllabus)
    expect(call.input.messages.at(-1).content).toContain('Chemistry')
  })

  it('rejects anything but a POST with a usable syllabus', async () => {
    const env = fakeEnv(async () => {
      throw new Error('should not be called')
    })
    const get = await worker.fetch(new Request('https://crunchless.test/api/breakdown'), env)
    expect(get.status).toBe(405)
    expect((await worker.fetch(post('not json'), env)).status).toBe(400)
    expect((await worker.fetch(post({ syllabus: 'short' }), env)).status).toBe(400)
    expect((await worker.fetch(post({ syllabus: 'x'.repeat(8001) }), env)).status).toBe(413)
  })

  it('answers 502 without details when the model fails', async () => {
    const env = fakeEnv(async () => {
      throw new Error('secret internals')
    })
    const res = await worker.fetch(post({ course: 'C', syllabus }), env)
    expect(res.status).toBe(502)
    expect(await res.text()).not.toContain('secret internals')
  })
})

const quizPost = (body) =>
  new Request('https://crunchless.test/api/quiz', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })

describe('worker quiz', () => {
  const q = (question, answer) => ({ question, options: ['a', 'b', 'c', 'd'], answer, explain: 'x' })

  it('writes questions, has them answered blind, and keeps only the ones both agree on', async () => {
    const calls = []
    const written = { questions: [q('Q1?', 1), q('Q2?', 0), q('Q3?', 3), q('Q4?', 2)] }
    const env = fakeEnv(async (model, input) => {
      calls.push({ model, input })
      return calls.length === 1 ? { response: written } : { response: { answers: [1, 2, 3, 2] } }
    })
    const res = await worker.fetch(quizPost({ course: 'Chemistry', topic: "Hess's law" }), env)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ response: { questions: [q('Q1?', 1), q('Q3?', 3), q('Q4?', 2)] } })
    expect(calls).toHaveLength(2)
    expect(calls[0].input.response_format.json_schema.required).toEqual(['questions'])
    expect(calls[0].input.messages.at(-1).content).toContain("Hess's law")
    expect(calls[0].input.messages.at(-1).content).toContain('Chemistry')
    // The checker sees the options but never the answer key.
    const checkPrompt = calls[1].input.messages.at(-1).content
    expect(checkPrompt).toContain('Q2?')
    expect(checkPrompt).not.toContain('explain')
    expect(JSON.stringify(calls[1].input)).not.toContain('"answer"')
  })

  it('writes questions from the student\'s own notes and gives the checker the same notes', async () => {
    const calls = []
    const env = fakeEnv(async (model, input) => {
      calls.push(input)
      return calls.length === 1 ? { response: { questions: [q('Q1?', 1)] } } : { response: { answers: [1] } }
    })
    const notes = 'Enthalpy change of a reaction is the same whatever the route (Hess).'
    const res = await worker.fetch(quizPost({ course: 'Chemistry', topic: 'Thermochemistry', notes }), env)
    expect(res.status).toBe(200)
    expect(calls[0].messages[0].content).toMatch(/only on the student's notes/)
    expect(calls[0].messages.at(-1).content).toContain(notes)
    expect(calls[1].messages.at(-1).content).toContain(notes)
  })

  it('writes the quiz in Turkish when the app is in Turkish, and in English otherwise', async () => {
    const calls = []
    const env = fakeEnv(async (model, input) => {
      calls.push(input)
      return calls.length % 2 === 1 ? { response: { questions: [q('Q1?', 1)] } } : { response: { answers: [1] } }
    })
    await worker.fetch(quizPost({ course: 'Kimya', topic: 'Gaz yasaları', lang: 'tr' }), env)
    expect(calls[0].messages[0].content).toMatch(/in Turkish/)
    await worker.fetch(quizPost({ course: 'Chemistry', topic: 'Gas laws', lang: 'xx' }), env)
    expect(calls[2].messages[0].content).not.toMatch(/Turkish/)
  })

  it('reads notes from a PDF and sends the text back so the app can keep it', async () => {
    let n = 0
    const env = fakeEnv(async (model, input) => (++n === 1 ? { response: { questions: [q('Q1?', 1)] }, input } : { response: { answers: [1] } }))
    env.AI.toMarkdown = async () => [{ format: 'markdown', data: '# Lecture 4\nGibbs free energy decides if a reaction is spontaneous.' }]
    const res = await worker.fetch(quizPost({ topic: 'Thermochemistry', notesPdf: 'JVBERi0xLjQK' }), env)
    const body = await res.json()
    expect(body.response.questions).toHaveLength(1)
    expect(body.response.notes).toContain('Gibbs free energy')
  })

  it('says so when the notes PDF has no text', async () => {
    const env = fakeEnv(async () => ({}))
    env.AI.toMarkdown = async () => [{ format: 'markdown', data: '  ' }]
    expect((await worker.fetch(quizPost({ topic: 'T', notesPdf: 'JVBERi0xLjQK' }), env)).status).toBe(422)
  })

  it('accepts the checker answer as a JSON string', async () => {
    let n = 0
    const env = fakeEnv(async () => (++n === 1 ? { response: { questions: [q('Q1?', 1)] } } : { response: '{"answers":[1]}' }))
    const res = await worker.fetch(quizPost({ topic: 'Gas laws' }), env)
    expect((await res.json()).response.questions).toHaveLength(1)
  })

  it('answers 502 when the check fails, so no unchecked answer key reaches a student', async () => {
    let n = 0
    const env = fakeEnv(async () => {
      if (++n === 1) return { response: { questions: [q('Q1?', 1)] } }
      throw new Error('checker down')
    })
    expect((await worker.fetch(quizPost({ topic: 'Gas laws' }), env)).status).toBe(502)
  })

  it('rejects anything but a POST with a topic of sensible length', async () => {
    const env = fakeEnv(async () => {
      throw new Error('should not be called')
    })
    expect((await worker.fetch(new Request('https://crunchless.test/api/quiz'), env)).status).toBe(405)
    expect((await worker.fetch(quizPost('not json'), env)).status).toBe(400)
    expect((await worker.fetch(quizPost({ topic: '  ' }), env)).status).toBe(400)
    expect((await worker.fetch(quizPost({ topic: 'x'.repeat(121) }), env)).status).toBe(400)
  })

  it('answers 502 without details when the model fails', async () => {
    const env = fakeEnv(async () => {
      throw new Error('secret internals')
    })
    const res = await worker.fetch(quizPost({ topic: 'Gas laws' }), env)
    expect(res.status).toBe(502)
    expect(await res.text()).not.toContain('secret internals')
  })
})

const snapPost = (body) =>
  new Request('https://crunchless.test/api/snap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
const tinyJpeg = 'data:image/jpeg;base64,' + 'A'.repeat(400)
const found = { exams: [{ course: 'Chemistry', date: '2026-12-15', start: '18:30', minutes: 90, topics: ['Gas laws'] }], classes: [] }

describe('worker snap', () => {
  it('sends a picture to the model with today and returns what it read', async () => {
    let call
    const env = fakeEnv(async (model, input) => {
      call = { model, input }
      return { response: found }
    })
    const res = await worker.fetch(snapPost({ image: tinyJpeg, today: '2026-12-13' }), env)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ response: found })
    expect(call.model).toBe(MODEL)
    expect(call.input.response_format.type).toBe('json_schema')
    const user = call.input.messages.at(-1).content
    expect(user[0].text).toContain('2026-12-13')
    expect(user[1]).toEqual({ type: 'image_url', image_url: { url: tinyJpeg } })
  })

  it('turns a PDF into text first, then reads the text', async () => {
    let text
    const env = {
      ...fakeEnv(async (_model, input) => {
        text = input.messages.at(-1).content
        return { response: found }
      }),
    }
    env.AI.toMarkdown = async (files) => {
      expect(files[0].blob.type).toBe('application/pdf')
      return [{ format: 'markdown', data: 'CHEM 101 midterm Tue 15 Dec 18:30' }]
    }
    const res = await worker.fetch(snapPost({ pdf: btoa('%PDF-1.4 fake'), today: '2026-12-13' }), env)
    expect(res.status).toBe(200)
    expect(text).toContain('CHEM 101 midterm')
    expect(text).toContain('2026-12-13')
  })

  it('rejects requests without a picture or PDF, or with a bad date or one too large', async () => {
    const env = fakeEnv(async () => {
      throw new Error('should not be called')
    })
    expect((await worker.fetch(new Request('https://crunchless.test/api/snap'), env)).status).toBe(405)
    expect((await worker.fetch(snapPost('nope'), env)).status).toBe(400)
    expect((await worker.fetch(snapPost({ today: '2026-12-13' }), env)).status).toBe(400)
    expect((await worker.fetch(snapPost({ image: 'https://evil.test/x.png', today: '2026-12-13' }), env)).status).toBe(400)
    expect((await worker.fetch(snapPost({ image: tinyJpeg, today: 'soon' }), env)).status).toBe(400)
    const huge = 'data:image/jpeg;base64,' + 'A'.repeat(6_000_000)
    expect((await worker.fetch(snapPost({ image: huge, today: '2026-12-13' }), env)).status).toBe(413)
  })

  it('answers 502 without details when the model fails', async () => {
    const env = fakeEnv(async () => {
      throw new Error('secret internals')
    })
    const res = await worker.fetch(snapPost({ image: tinyJpeg, today: '2026-12-13' }), env)
    expect(res.status).toBe(502)
    expect(await res.text()).not.toContain('secret internals')
  })
})

describe('limits against misuse', () => {
  const from = (ip, body = { course: 'Chemistry', syllabus }) =>
    new Request('https://crunchless.test/api/breakdown', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify(body),
    })
  const ok = fakeEnv(async () => ({ response: { topics: [] } }))

  it('turns away a connection that sends too many AI requests in a minute', async () => {
    const statuses = []
    for (let i = 0; i < AI_REQUESTS_PER_MINUTE + 2; i++) statuses.push((await worker.fetch(from('203.0.113.7'), ok)).status)
    expect(statuses.slice(0, AI_REQUESTS_PER_MINUTE).every((s) => s === 200)).toBe(true)
    expect(statuses.at(-1)).toBe(429)
    // Someone else is not affected.
    expect((await worker.fetch(from('203.0.113.8'), ok)).status).toBe(200)
  })

  it('refuses a body that is too large before reading it', async () => {
    const big = new Request('https://crunchless.test/api/quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': String(MAX_BODY_BYTES + 1) },
      body: '{}',
    })
    expect((await worker.fetch(big, ok)).status).toBe(413)
  })

  it('never limits the app pages', async () => {
    for (let i = 0; i < AI_REQUESTS_PER_MINUTE + 2; i++) {
      const res = await worker.fetch(new Request('https://crunchless.test/', { headers: { 'CF-Connecting-IP': '203.0.113.9' } }), ok)
      expect(res.status).toBe(200)
    }
  })
})
