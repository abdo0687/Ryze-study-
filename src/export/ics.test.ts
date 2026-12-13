import { describe, expect, it } from 'vitest'
import type { Exam, StudySession } from '../scheduler'
import { planToIcs } from './ics'

const exams: Exam[] = [
  { id: 'chem', course: 'Chemistry, general; I', date: '2026-12-15', startMin: 18 * 60 + 30, durationMin: 90, topics: [{ id: 'gas', examId: 'chem', name: 'Gas laws', baseMinutes: 60, confidence: 2, weight: 2 }] },
]
const s = (id: string, date: string, start: number, status: StudySession['status'] = 'planned', extra: Partial<StudySession> = {}): StudySession => ({
  id,
  examId: 'chem',
  topicId: 'gas',
  kind: 'learn',
  date,
  startMin: start,
  endMin: start + 50,
  status,
  ...extra,
})
const now = new Date(Date.UTC(2026, 11, 13, 18, 0, 0))

describe('planToIcs', () => {
  const ics = planToIcs(exams, [s('a', '2026-12-14', 600), s('b', '2026-12-14', 700, 'done'), s('c', '2026-12-12', 600), s('r', '2026-12-15', 540, 'planned', { kind: 'review', topicId: null })], '2026-12-13', now)

  it('wraps events in a calendar with CRLF line ends', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true)
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true)
  })

  it('adds each open session from today on, and each coming exam', () => {
    expect(ics.match(/BEGIN:VEVENT/g)?.length).toBe(3)
    expect(ics).toContain('UID:a@crunchless')
    expect(ics).not.toContain('UID:b@crunchless')
    expect(ics).not.toContain('UID:c@crunchless')
    expect(ics).toContain('UID:exam-chem@crunchless')
  })

  it('writes local times and names the topic and course, escaped', () => {
    expect(ics).toContain('DTSTART:20261214T100000')
    expect(ics).toContain('DTEND:20261214T105000')
    expect(ics).toContain('SUMMARY:Study Gas laws (Chemistry\\, general\\; I)')
    expect(ics).toContain('SUMMARY:Review Chemistry\\, general\\; I')
    expect(ics).toContain('SUMMARY:Exam: Chemistry\\, general\\; I')
    expect(ics).toContain('DTEND:20261215T200000')
    expect(ics).toContain('DTSTAMP:20261213T180000Z')
  })

  it('rolls an exam that ends after midnight into the next day', () => {
    const late = planToIcs([{ ...exams[0], startMin: 23 * 60, durationMin: 120 }], [], '2026-12-13', now)
    expect(late).toContain('DTEND:20261216T010000')
  })
})
