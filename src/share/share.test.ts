import { describe, expect, it } from 'vitest'
import type { Exam } from '../scheduler'
import { compareCards, decodeShare, encodeShare, makeShareCard, readShareFromHash, sharedExamToExam } from './share'

const exam = (id: string, course: string, date: string): Exam => ({
  id,
  course,
  date,
  startMin: 600,
  durationMin: 120,
  topics: [
    { id: `${id}-1`, examId: id, name: 'Gas laws', baseMinutes: 60, confidence: 5, weight: 2 },
    { id: `${id}-2`, examId: id, name: 'Thermochemistry', baseMinutes: 90, confidence: 1, weight: 3 },
  ],
})

describe('share cards', () => {
  it('keeps upcoming exams with readiness and topic names, and nothing else', () => {
    const card = makeShareCard('Abdo', [exam('a', 'Chemistry', '2026-12-15'), exam('b', 'Old', '2026-12-01')], [], '2026-12-13')
    expect(card.name).toBe('Abdo')
    expect(card.exams).toHaveLength(1)
    expect(card.exams[0]).toMatchObject({ course: 'Chemistry', date: '2026-12-15', topics: [{ name: 'Gas laws', baseMinutes: 60 }, { name: 'Thermochemistry', baseMinutes: 90 }] })
    expect(card.exams[0].readiness).toBeGreaterThan(0)
    expect(JSON.stringify(card)).not.toContain('confidence')
  })

  it('round-trips through a link, Turkish letters included', () => {
    const card = makeShareCard('Ayşe Öztürk', [exam('a', 'Kimya ğüş', '2026-12-15')], [], '2026-12-13')
    const back = decodeShare(encodeShare(card))
    expect(back).toEqual(card)
    expect(encodeShare(card)).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(readShareFromHash(`#share=${encodeShare(card)}`)).toEqual(card)
    expect(readShareFromHash('#other')).toBeNull()
  })

  it('refuses broken or oversized links instead of trusting them', () => {
    expect(decodeShare('not-a-card')).toBeNull()
    expect(decodeShare(encodeShare({ v: 1, name: 'x', exams: [{ course: '', date: 'nope' }] } as never))?.exams).toEqual([])
    const big = { v: 1, name: 'x'.repeat(500), exams: Array.from({ length: 50 }, (_, i) => ({ course: `C${i}`, date: '2026-12-20', startMin: 600, durationMin: 60, readiness: 50, topics: [] })) }
    const card = decodeShare(encodeShare(big as never))
    expect(card?.name.length).toBeLessThanOrEqual(40)
    expect(card?.exams.length).toBeLessThanOrEqual(12)
  })

  it('lines up the same exam side by side and lists the rest', () => {
    const mine = makeShareCard('', [exam('a', 'General Chemistry', '2026-12-15')], [], '2026-12-13')
    const theirs = makeShareCard('Ali', [exam('x', 'CHEM 101 General Chemistry', '2026-12-15'), exam('y', 'Calculus I', '2026-12-21')], [], '2026-12-13')
    const rows = compareCards(mine, theirs)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ course: 'General Chemistry', mine: expect.any(Number), theirs: expect.any(Number) })
    expect(rows[1]).toMatchObject({ course: 'Calculus I', mine: null })
  })

  it('turns a friend\'s exam into one of mine with middling confidence', () => {
    const card = makeShareCard('Ali', [exam('x', 'Calculus I', '2026-12-21')], [], '2026-12-13')
    let n = 0
    const e = sharedExamToExam(card.exams[0], () => `id${++n}`)
    expect(e.course).toBe('Calculus I')
    expect(e.topics.map((t) => [t.name, t.confidence, t.weight])).toEqual([['Gas laws', 3, 2], ['Thermochemistry', 3, 2]])
    expect(e.topics.every((t) => t.examId === e.id)).toBe(true)
  })
})
