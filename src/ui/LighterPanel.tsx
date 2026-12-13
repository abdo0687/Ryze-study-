import { useEffect, useRef } from 'react'
import { t } from '../i18n/i18n'
import { duration } from './format'

interface OfferProps {
  missed: number
  fromMin: number
  toMin: number
  onLighter: () => void
  onNotNow: () => void
}

/** After a run of missed sessions, offer a lighter plan in one tap. */
export function LighterOffer({ missed, fromMin, toMin, onLighter, onNotNow }: OfferProps) {
  const same = toMin >= fromMin
  const box = useRef<HTMLElement>(null)
  // The offer appears at the top while the student is usually scrolled down
  // at the session they just marked, so bring it into view once.
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    box.current?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
  }, [])
  return (
    <section ref={box} className="lighter" aria-labelledby="lighter-title" role="region">
      <h2 id="lighter-title">{t('You missed the last {n} sessions.', { n: missed })}</h2>
      <p>
        {same
          ? t("That happens. Your days are already at the lightest plan of {to}. If something no longer fits, Does it fit? shows what you could drop.", { to: duration(toMin) })
          : t('That happens. A lighter plan keeps each day to {to} of study instead of {from}, and spreads the rest out again. If something no longer fits, Does it fit? shows what you could drop.', {
              to: duration(toMin),
              from: duration(fromMin),
            })}
      </p>
      <div className="form-actions">
        {!same && (
          <button type="button" onClick={onLighter}>
            {t('Make my plan lighter')}
          </button>
        )}
        <button type="button" className="quiet" onClick={onNotNow}>
          {same ? t('Got it') : t('Not now')}
        </button>
      </div>
    </section>
  )
}

interface DoneProps {
  toMin: number
  onClose: () => void
}

/** What changed, and where to change it back. */
export function LighterDone({ toMin, onClose }: DoneProps) {
  return (
    <section className="lighter is-done" role="status">
      <p>
        {t('Your days now have {to} of study at most. You can change this any time in My week.', { to: duration(toMin) })}
      </p>
      <button type="button" className="quiet small" onClick={onClose}>
        {t('Got it')}
      </button>
    </section>
  )
}
