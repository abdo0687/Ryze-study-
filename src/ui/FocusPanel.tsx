import type { CSSProperties } from 'react'
import { t } from '../i18n/i18n'
import { countdown, timeLeft, type FocusTimer } from '../focus/timer'

interface Props {
  timer: FocusTimer
  now: number
  course: string
  topic: string
  style?: CSSProperties
  onPause: () => void
  onResume: () => void
  onFinishEarly: () => void
  onStop: () => void
}

/** A calm countdown for the session in progress. When it ends, the session is finished the usual way. */
export function FocusPanel({ timer, now, course, topic, style, onPause, onResume, onFinishEarly, onStop }: Props) {
  const left = timeLeft(timer, now)
  const paused = timer.endsAt === null
  const share = timer.totalMs > 0 ? 1 - left / timer.totalMs : 0
  return (
    <section className="focus" aria-label={t('Focus timer')} style={{ ...style, '--done': share } as CSSProperties}>
      <div className="focus-text">
        <p className="focus-kicker">{paused ? t('Paused') : t('Focusing on')}</p>
        <p className="focus-topic">{topic}</p>
        <p className="focus-course">{course}</p>
      </div>
      <p className="focus-clock" role="timer" aria-live="off">
        {countdown(left)}
      </p>
      <div className="focus-bar" aria-hidden="true">
        <span />
      </div>
      <div className="focus-actions">
        {paused ? (
          <button type="button" className="small" onClick={onResume}>
            {t('Resume')}
          </button>
        ) : (
          <button type="button" className="small" onClick={onPause}>
            {t('Pause')}
          </button>
        )}
        <button type="button" className="quiet small" onClick={onFinishEarly}>
          {t('I\'m done')}
        </button>
        <button type="button" className="quiet small" onClick={onStop}>
          {t('Stop timer')}
        </button>
      </div>
      <p className="fine">{t('When the time is up, the session counts as done and the quick check opens. Breaks in the plan are inside this time.')}</p>
    </section>
  )
}
