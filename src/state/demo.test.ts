import { afterEach, describe, expect, it } from 'vitest'
import { setLang } from '../i18n/i18n'
import { demoState } from './demo'

afterEach(() => setLang('en'))

describe('demo week', () => {
  it('comes with a few missed questions for the first exam, so the deck can be shown', () => {
    const s = demoState(new Date('2026-12-13T17:00'))
    expect(s.mistakes.length).toBeGreaterThanOrEqual(2)
    expect(s.mistakes.every((m) => m.examId === 'demo-chem')).toBe(true)
    expect(s.mistakes.every((m) => s.exams[0].topics.some((tp) => tp.id === m.topicId && tp.name === m.topic))).toBe(true)
  })

  it('is written in Turkish when the app is in Turkish', () => {
    setLang('tr')
    const s = demoState(new Date('2026-12-13T17:00'))
    expect(s.exams.map((e) => e.course)).toEqual(['Genel Kimya', 'Sistem Analizi'])
    expect(s.exams[0].topics[1].name).toBe('Kimyasal bağlar')
    expect(s.commitments[0].title).toBe('Dersler')
    expect(s.mistakes[0].question).toMatch(/elektron/)
  })
})
