import { describe, expect, it } from 'vitest'
import worker, { MODEL } from './_worker.js'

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
