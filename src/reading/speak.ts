import type { Lang } from '../i18n/i18n'

/** The parts of the browser's speech synthesis this app uses. */
export interface Synth {
  cancel: () => void
  speak: (u: Utterance) => void
  getVoices: () => SpeechSynthesisVoice[]
}

export interface Utterance {
  text: string
  lang: string
  voice: SpeechSynthesisVoice | null
  rate: number
}

const LANG_TAG: Record<Lang, string> = { en: 'en-GB', tr: 'tr-TR' }

export const browserSynth = (): Synth | null =>
  typeof window !== 'undefined' && 'speechSynthesis' in window ? (window.speechSynthesis as unknown as Synth) : null

const browserUtterance = (text: string): Utterance => new SpeechSynthesisUtterance(text) as unknown as Utterance

/**
 * Read text aloud in the app's language, stopping anything still being read.
 * Returns false when the browser can't read aloud.
 */
export function speak(
  text: string,
  lang: Lang,
  synth: Synth | null = browserSynth(),
  make: (text: string) => Utterance = browserUtterance,
): boolean {
  if (!synth) return false
  synth.cancel()
  const u = make(text)
  u.lang = LANG_TAG[lang]
  const prefix = lang + '-'
  u.voice = synth.getVoices().find((v) => v.lang === LANG_TAG[lang] || v.lang.toLowerCase().startsWith(prefix)) ?? null
  u.rate = 0.95
  synth.speak(u)
  return true
}

export const stopSpeaking = (synth: Synth | null = browserSynth()) => synth?.cancel()
