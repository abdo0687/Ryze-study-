/** How the student likes text shown. Kept in this browser only. */
export interface ReadingPrefs {
  size: 'normal' | 'large' | 'larger'
  /** Wider letter, word and line spacing, everything left aligned. */
  easy: boolean
}

export const READING_KEY = 'crunchless:reading'
export const DEFAULT_READING: ReadingPrefs = { size: 'normal', easy: false }
export const SIZES: ReadingPrefs['size'][] = ['normal', 'large', 'larger']

export function loadReading(raw: string | null): ReadingPrefs {
  if (raw === null) return { ...DEFAULT_READING }
  try {
    const data = JSON.parse(raw) as Partial<Record<keyof ReadingPrefs, unknown>>
    const size = SIZES.find((s) => s === data?.size)
    return { size: size ?? 'normal', easy: data?.easy === true }
  } catch {
    return { ...DEFAULT_READING }
  }
}

export const saveReading = (prefs: ReadingPrefs): string => JSON.stringify(prefs)

/** Mark the page so the styles grow the text and open up the spacing. */
export function applyReading(prefs: ReadingPrefs, el: { dataset: Record<string, string | undefined> }) {
  if (prefs.size === 'normal') delete el.dataset.text
  else el.dataset.text = prefs.size
  if (prefs.easy) el.dataset.easy = 'true'
  else delete el.dataset.easy
}
