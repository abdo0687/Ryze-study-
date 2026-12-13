import { describe, expect, it } from 'vitest'
import { parseSnap, requestSnap, snapToPlan, sameExam } from './snap'

const today = '2026-12-13'

describe('parseSnap', () => {
  it('keeps exams with a real course and date, with times and topics cleaned up', () => {
    const out = parseSnap(
      {
        exams: [
          { course: ' CHEM 101  General Chemistry ', date: '2026-12-15', start: '18:30', minutes: 90, topics: ['Gas laws', 'gas laws', ' Bonding '] },
          { course: 'Calculus', date: '2026-12-21', start: '', minutes: 0, topics: [] },
          { course: '', date: '2026-12-21', start: '10:00', minutes: 60, topics: [] },
          { course: 'Past exam', date: '2026-12-01', start: '10:00', minutes: 60, topics: [] },
          { course: 'Bad date', date: '2026-13-40', start: '10:00', minutes: 60, topics: [] },
        ],
        classes: [],
      },
      today,
    )
    expect(out.exams).toEqual([
      { course: 'CHEM 101 General Chemistry', date: '2026-12-15', startMin: 18 * 60 + 30, durationMin: 90, topics: ['Gas laws', 'Bonding'] },
      { course: 'Calculus', date: '2026-12-21', startMin: 9 * 60, durationMin: 120, topics: [] },
    ])
  })

  it('reads weekly classes, one per weekday, and drops ones with no usable time', () => {
    const out = parseSnap(
      {
        exams: [],
        classes: [
          { title: 'CHEM 101', days: ['mon', 'Wednesday'], start: '09:00', end: '10:30' },
          { title: 'Broken', days: ['mon'], start: '11:00', end: '10:00' },
          { title: 'No day', days: ['someday'], start: '11:00', end: '12:00' },
        ],
      },
      today,
    )
    expect(out.classes).toEqual([
      { title: 'CHEM 101', weekday: 1, startMin: 540, endMin: 630 },
      { title: 'CHEM 101', weekday: 3, startMin: 540, endMin: 630 },
    ])
  })

  it('accepts a JSON string and returns nothing for junk', () => {
    expect(parseSnap(JSON.stringify({ exams: [], classes: [] }), today)).toEqual({ exams: [], classes: [] })
    expect(parseSnap('not json', today)).toEqual({ exams: [], classes: [] })
    expect(parseSnap(null, today)).toEqual({ exams: [], classes: [] })
  })
})

describe('snapToPlan', () => {
  it('makes exams with middle-confidence topics and weekly commitments', () => {
    let n = 0
    const plan = snapToPlan(
      {
        exams: [{ course: 'Chemistry', date: '2026-12-15', startMin: 1110, durationMin: 90, topics: ['Gas laws'] }],
        classes: [{ title: 'CHEM 101', weekday: 1, startMin: 540, endMin: 630 }],
      },
      () => `id${++n}`,
    )
    expect(plan.exams).toEqual([
      {
        id: 'id1',
        course: 'Chemistry',
        date: '2026-12-15',
        startMin: 1110,
        durationMin: 90,
        topics: [{ id: 'id2', examId: 'id1', name: 'Gas laws', baseMinutes: 60, confidence: 3, weight: 2 }],
      },
    ])
    expect(plan.commitments).toEqual([{ id: 'id3', kind: 'weekly', title: 'CHEM 101', weekday: 1, startMin: 540, endMin: 630 }])
  })
})

describe('requestSnap', () => {
  it('posts the picture with today and parses the answer', async () => {
    let sent: { url: string; body: unknown } | undefined
    const fetchFn = async (url: string, init?: RequestInit) => {
      sent = { url, body: JSON.parse(String(init?.body)) }
      return new Response(JSON.stringify({ response: { exams: [{ course: 'Chem', date: '2026-12-15', start: '10:00', minutes: 60, topics: [] }], classes: [] } }))
    }
    const out = await requestSnap({ image: 'data:image/jpeg;base64,AAAA' }, today, fetchFn)
    expect(sent).toEqual({ url: '/api/snap', body: { image: 'data:image/jpeg;base64,AAAA', today } })
    expect(out.exams).toHaveLength(1)
  })

  it('throws a message fit to show when nothing was found or the call fails', async () => {
    const empty = async () => new Response(JSON.stringify({ response: { exams: [], classes: [] } }))
    await expect(requestSnap({ pdf: 'AAAA' }, today, empty)).rejects.toThrow(/couldn't find/)
    const down = async () => new Response('{}', { status: 502 })
    await expect(requestSnap({ pdf: 'AAAA' }, today, down)).rejects.toThrow(/by hand/)
  })
})

describe('sameExam', () => {
  it('matches a course code prefix on the same date', () => {
    expect(sameExam({ course: 'CHEM 101 General Chemistry', date: '2026-12-15' }, { course: 'General Chemistry', date: '2026-12-15' })).toBe(true)
    expect(sameExam({ course: 'chem 101', date: '2026-12-15' }, { course: 'CHEM101', date: '2026-12-15' })).toBe(true)
  })
  it('keeps different courses or dates apart', () => {
    expect(sameExam({ course: 'General Chemistry', date: '2026-12-16' }, { course: 'General Chemistry', date: '2026-12-15' })).toBe(false)
    expect(sameExam({ course: 'Calculus I', date: '2026-12-15' }, { course: 'General Chemistry', date: '2026-12-15' })).toBe(false)
  })
})
