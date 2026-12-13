import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { t } from '../i18n/i18n'
import type { Mistake } from '../quiz/mistakes'
import type { Exam, ISODate } from '../scheduler'
import { daysBetween } from '../scheduler/dates'
import { clock } from './format'
import { Question } from './QuizPanel'

/** The card on the plan when an exam's missed questions come back, the day before it and on the day. */
export function MistakeDue({
  exam,
  count,
  today,
  style,
  onReview,
}: {
  exam: Exam
  count: number
  today: ISODate
  style?: CSSProperties
  onReview: () => void
}) {
  const time = clock(exam.startMin)
  const when = daysBetween(today, exam.date) <= 0 ? t('today at {time}', { time }) : t('tomorrow at {time}', { time })
  return (
    <section className="mistake-due" style={style} aria-labelledby={`due-${exam.id}`}>
      <p className="mistake-due-kicker">{t('{course} is {when}', { course: exam.course, when })}</p>
      <h2 id={`due-${exam.id}`}>
        {count === 1 ? t('1 question you missed comes back') : t('{n} questions you missed come back', { n: count })}
      </h2>
      <p className="fine">{t('Answer each one again. The ones you get right leave your deck.')}</p>
      <div className="form-actions">
        <button type="button" onClick={onReview}>
          {t('Review my mistakes')}
        </button>
      </div>
    </section>
  )
}

/** How a review went. */
export function MistakeResult({ fixed, total, onClose }: { fixed: number; total: number; onClose: () => void }) {
  const left = total - fixed
  return (
    <>
      <p className="quiz-kicker">{t('Mistake review')}</p>
      <h2 id="quiz-title" tabIndex={-1}>
        {t('You fixed {n} of {total}.', { n: fixed, total })}
      </h2>
      <p className="quiz-confidence">
        {left === 0
          ? t('Your deck for this exam is empty.')
          : left === 1
            ? t('1 stays in your deck for another try.')
            : t('{n} stay in your deck for another try.', { n: left })}
      </p>
      <div className="form-actions">
        <button type="button" onClick={onClose}>
          {t('Back to my plan')}
        </button>
      </div>
    </>
  )
}

/** Goes through an exam's missed questions once. Right answers leave the deck when the review closes. */
export function MistakeReview({
  course,
  mistakes,
  style,
  onDone,
  onClose,
}: {
  course: string
  mistakes: Mistake[]
  style?: CSSProperties
  onDone: (results: { id: string; right: boolean }[]) => void
  onClose: () => void
}) {
  // Keep the questions as they were when the review opened.
  const [deck] = useState(mistakes)
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [results, setResults] = useState<{ id: string; right: boolean }[]>([])
  const [finished, setFinished] = useState(false)
  const dialog = useRef<HTMLDivElement>(null)

  useEffect(() => {
    dialog.current?.querySelector<HTMLElement>('h2')?.focus()
  }, [index, finished])

  // Answers count when the review closes, so the deck doesn't change under it.
  const close = () => {
    if (results.length > 0) onDone(results)
    onClose()
  }
  const closeRef = useRef(close)
  useEffect(() => {
    closeRef.current = close
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const current = deck[index]
  const pick = (i: number) => {
    setPicked(i)
    setResults((r) => [...r, { id: current.id, right: i === current.answer }])
  }
  const next = () => {
    if (index + 1 < deck.length) {
      setIndex(index + 1)
      setPicked(null)
    } else {
      setFinished(true)
    }
  }

  return (
    <div className="quiz-backdrop">
      <div className="quiz" role="dialog" aria-modal="true" aria-labelledby="quiz-title" ref={dialog} style={style}>
        {finished ? (
          <MistakeResult fixed={results.filter((r) => r.right).length} total={deck.length} onClose={close} />
        ) : (
          <>
            <p className="mistake-course">{course}</p>
            <Question topic={current.topic} questions={deck} index={index} picked={picked} onPick={pick} onNext={next} />
            <div className="form-actions">
              <button type="button" className="quiet" onClick={close}>
                {t('Stop for now')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
