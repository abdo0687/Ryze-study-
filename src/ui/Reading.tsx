import { useEffect, useRef, useState } from 'react'
import { getLang, t } from '../i18n/i18n'
import { SIZES, type ReadingPrefs } from '../reading/reading'
import { browserSynth, speak } from '../reading/speak'

const SIZE_LABEL: Record<ReadingPrefs['size'], string> = { normal: 'Normal', large: 'Large', larger: 'Larger' }

/** A small button that reads the given text aloud in the app's language. */
export function ReadAloud({
  text,
  label = 'Read aloud',
  available = browserSynth() !== null,
}: {
  text: string
  label?: string
  available?: boolean
}) {
  if (!available) return null
  return (
    <button type="button" className="read-aloud" aria-label={t(label)} title={t(label)} onClick={() => speak(text, getLang())}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
      </svg>
    </button>
  )
}

/** Header control for text size and easier reading. */
export function ReadingMenu({
  prefs,
  onChange,
  defaultOpen = false,
}: {
  prefs: ReadingPrefs
  onChange: (prefs: ReadingPrefs) => void
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  return (
    <div className="reading" ref={box}>
      <button
        type="button"
        className="reading-toggle"
        aria-expanded={open}
        aria-controls="reading-panel"
        aria-label={t('Reading comfort')}
        title={t('Reading comfort')}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden="true">Aa</span>
      </button>
      {open && (
        <div id="reading-panel" className="reading-panel" role="group" aria-label={t('Reading comfort')}>
          <p className="reading-label">{t('Text size')}</p>
          <div className="reading-sizes">
            {SIZES.map((size) => (
              <button key={size} type="button" aria-pressed={prefs.size === size} onClick={() => onChange({ ...prefs, size })}>
                {t(SIZE_LABEL[size])}
              </button>
            ))}
          </div>
          <label className="reading-easy">
            <input type="checkbox" checked={prefs.easy} onChange={(e) => onChange({ ...prefs, easy: e.target.checked })} />
            <span>
              <strong>{t('Easier reading')}</strong>
              <span>{t('More space between letters, words and lines.')}</span>
            </span>
          </label>
        </div>
      )}
    </div>
  )
}
