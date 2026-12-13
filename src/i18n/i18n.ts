import { TR } from './tr'

export type Lang = 'en' | 'tr'
export const LANGS: Lang[] = ['en', 'tr']

let current: Lang = 'en'

export const getLang = (): Lang => current
export const setLang = (lang: Lang) => {
  current = lang
}

/** Saved choice first, then a Turkish browser, then English. */
export function pickLang(saved: string | null, browser: readonly string[]): Lang {
  if (saved === 'en' || saved === 'tr') return saved
  return browser.some((l) => l.toLowerCase().startsWith('tr')) ? 'tr' : 'en'
}

/**
 * The English text is the key, so a missing translation still reads well.
 * Placeholders look like {name}.
 */
export function t(key: string, vars?: Record<string, string | number>): string {
  const text = current === 'tr' ? (TR[key] ?? key) : key
  return vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text
}

export const locale = () => (current === 'tr' ? 'tr-TR' : 'en-GB')

/** Like t, but placeholders may be elements (such as a bold name), so word order can change by language. */
export function tParts<T>(key: string, vars: Record<string, string | number | T>): (string | number | T)[] {
  const text = current === 'tr' ? (TR[key] ?? key) : key
  return text.split(/(\{\w+\})/).filter(Boolean).map((piece) => {
    const m = /^\{(\w+)\}$/.exec(piece)
    return m && m[1] in vars ? vars[m[1]] : piece
  })
}
