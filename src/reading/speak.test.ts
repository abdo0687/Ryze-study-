import { describe, expect, it } from 'vitest'
import { speak, type Synth } from './speak'

const fakeSynth = (voices: { lang: string; name: string }[] = []) => {
  const calls: string[] = []
  const spoken: { text: string; lang: string; voice: unknown }[] = []
  const synth: Synth = {
    cancel: () => calls.push('cancel'),
    speak: (u) => {
      calls.push('speak')
      spoken.push({ text: u.text, lang: u.lang, voice: u.voice })
    },
    getVoices: () => voices as SpeechSynthesisVoice[],
  }
  return { synth, calls, spoken }
}
const make = (text: string) => ({ text, lang: '', voice: null as SpeechSynthesisVoice | null, rate: 1 })

describe('speak', () => {
  it('stops anything still being read, then reads the text in the app language', () => {
    const { synth, calls, spoken } = fakeSynth()
    expect(speak('Organic chemistry, 50 minutes', 'en', synth, make)).toBe(true)
    expect(calls).toEqual(['cancel', 'speak'])
    expect(spoken[0]).toMatchObject({ text: 'Organic chemistry, 50 minutes', lang: 'en-GB' })
  })

  it('uses a Turkish voice when the app is in Turkish and one is installed', () => {
    const tr = { lang: 'tr-TR', name: 'Yelda' }
    const { synth, spoken } = fakeSynth([{ lang: 'en-US', name: 'Sam' }, tr])
    speak('Organik kimya', 'tr', synth, make)
    expect(spoken[0].lang).toBe('tr-TR')
    expect(spoken[0].voice).toBe(tr)
  })

  it('does nothing when the browser cannot read aloud', () => {
    expect(speak('Hi', 'en', null, make)).toBe(false)
  })
})
