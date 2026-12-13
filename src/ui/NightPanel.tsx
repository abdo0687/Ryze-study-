import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { t } from '../i18n/i18n'
import type { NightMode } from '../insight/night'
import type { Confidence } from '../scheduler'
import { clock, duration } from './format'

const FEEL: Record<Confidence, string> = { 1: 'Lost', 2: 'Shaky', 3: 'Okay', 4: 'Good', 5: 'Solid' }

/** The plan's top card the evening before an exam and on exam day, until it starts. */
export function NightPanel({
  night,
  style,
  onReview,
  onBreathe,
}: {
  night: NightMode
  style?: CSSProperties
  onReview: () => void
  onBreathe: () => void
}) {
  const { exam } = night
  if (night.kind === 'exam-day') {
    return (
      <section className="night is-exam-day" style={style} aria-labelledby="night-title">
        <p className="night-kicker">{t('Exam day')}</p>
        <h2 id="night-title">
          {t('{course} at {time}, in {left}', { course: exam.course, time: clock(exam.startMin), left: duration(night.minutesLeft) })}
        </h2>
        <p>{t('Eat something, pack your ID, pens and a water bottle, and leave with time to spare.')}</p>
        <div className="form-actions">
          <button type="button" onClick={onBreathe}>
            {t('Breathe for a minute')}
          </button>
        </div>
      </section>
    )
  }

  const lightsOut = t('Lights out at {time}.', { time: clock(night.sleepAt) })
  if (night.phase === 'sleep') {
    return (
      <section className="night is-sleep" style={style} aria-labelledby="night-title">
        <p className="night-kicker">{t('{course} is tomorrow at {time}', { course: exam.course, time: clock(exam.startMin) })}</p>
        <h2 id="night-title">{t('Time to sleep')}</h2>
        <p>{t('The work is done. Sleep is when your brain keeps what you studied, so it helps more than another hour now.')}</p>
        <p className="fine">{lightsOut}</p>
      </section>
    )
  }

  return (
    <section className="night" style={style} aria-labelledby="night-title">
      <p className="night-kicker">{t('{course} is tomorrow at {time}', { course: exam.course, time: clock(exam.startMin) })}</p>
      <h2 id="night-title">{t('No new material tonight')}</h2>
      <p>{t('Go over what you got wrong and your weakest topics, then rest.')}</p>
      {night.weakest.length > 0 && (
        <ul className="night-topics">
          {night.weakest.map((tp) => (
            <li key={tp.id}>
              <span>{tp.name}</span>
              <span className="night-feel">{t(FEEL[tp.confidence])}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="fine">{lightsOut}</p>
      {night.mistakes > 0 && (
        <div className="form-actions">
          <button type="button" onClick={onReview}>
            {night.mistakes === 1 ? t('Review my 1 mistake') : t('Review my {n} mistakes', { n: night.mistakes })}
          </button>
        </div>
      )}
    </section>
  )
}

const STEPS = ['Breathe in', 'Hold', 'Breathe out', 'Hold']
const STEP_SECONDS = 4
const ROUNDS = 4

/** One minute of box breathing: in, hold, out, hold, four seconds each. */
export function Breathing({ onClose }: { onClose: () => void }) {
  const [tick, setTick] = useState(0)
  const total = STEPS.length * STEP_SECONDS * ROUNDS
  const done = tick >= total
  const step = Math.floor(tick / STEP_SECONDS) % STEPS.length
  const count = STEP_SECONDS - (tick % STEP_SECONDS)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })
  useEffect(() => {
    if (done) return
    const id = window.setTimeout(() => setTick((n) => n + 1), 1000)
    return () => window.clearTimeout(id)
  }, [tick, done])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="quiz-backdrop">
      <div className="quiz breathing" role="dialog" aria-modal="true" aria-labelledby="breath-title">
        <p className="quiz-kicker">{t('Box breathing')}</p>
        {done ? (
          <h2 id="breath-title">{t('Well done. You are ready.')}</h2>
        ) : (
          <>
            <div className={`breath-box step-${step}`} aria-hidden="true">
              <span className="breath-count">{count}</span>
            </div>
            <h2 id="breath-title" aria-live="polite">
              {t(STEPS[step])}
            </h2>
            <p className="fine">{t('Round {n} of {total}', { n: Math.min(ROUNDS, Math.floor(tick / (STEPS.length * STEP_SECONDS)) + 1), total: ROUNDS })}</p>
          </>
        )}
        <div className="form-actions">
          <button type="button" className={done ? '' : 'quiet'} onClick={onClose}>
            {done ? t('Back to my plan') : t('Stop')}
          </button>
        </div>
      </div>
    </div>
  )
}
