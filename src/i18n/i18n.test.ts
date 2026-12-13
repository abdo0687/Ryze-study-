import { afterEach, describe, expect, it } from 'vitest'
import { getLang, setLang, t, pickLang } from './i18n'
import { dayLabel, duration, longDayLabel } from '../ui/format'

afterEach(() => setLang('en'))

describe('t', () => {
  it('fills placeholders in English', () => {
    expect(t('{course} exam in {n} days', { course: 'Chemistry', n: 2 })).toBe('Chemistry exam in 2 days')
  })

  it('uses the Turkish text when the language is Turkish', () => {
    setLang('tr')
    expect(getLang()).toBe('tr')
    expect(t('Done, quiz me')).toBe('Bitti, beni sına')
  })

  it('falls back to English for text with no Turkish yet', () => {
    setLang('tr')
    expect(t('A line nobody translated {x}', { x: 1 })).toBe('A line nobody translated 1')
  })
})

describe('formatting follows the language', () => {
  it('writes durations and dates in Turkish', () => {
    setLang('tr')
    expect(duration(135)).toBe('2 sa 15 dk')
    expect(dayLabel('2026-12-15')).toBe('15 Ara Sal')
    expect(longDayLabel('2026-12-13')).toBe('13 Aralık Pazar')
  })
})

describe('pickLang', () => {
  it('prefers a saved choice, then a Turkish browser, then English', () => {
    expect(pickLang('en', ['tr-TR'])).toBe('en')
    expect(pickLang(null, ['tr-TR', 'en'])).toBe('tr')
    expect(pickLang(null, ['de-DE'])).toBe('en')
    expect(pickLang('xx', [])).toBe('en')
  })
})

import { tParts } from './i18n'
describe('tParts', () => {
  it('keeps element placeholders in the order the language needs', () => {
    const bold = { b: 'Gas laws' }
    expect(tParts('Skip {topic}, saving {time}', { topic: bold, time: '30 min' })).toEqual(['Skip ', bold, ', saving ', '30 min'])
  })

  it('writes decimals and percentages the Turkish way', async () => {
    const { hours, percent } = await import('../ui/format')
    setLang('tr')
    try {
      expect(hours(588)).toBe('9,8')
      expect(percent(25)).toBe('%25')
    } finally {
      setLang('en')
    }
    expect(hours(588)).toBe('9.8')
    expect(percent(25)).toBe('25%')
  })
})
