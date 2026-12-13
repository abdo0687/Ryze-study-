import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { confidenceAfterQuiz, requestQuiz, type QuizQuestion } from '../quiz/quiz'
import type { Confidence } from '../scheduler'
import type { PlanChange } from '../state/planner'
import { duration } from './format'

const LEVELS: { value: Confidence; label: string }[] = [
  { value: 1, label: 'Lost' },
  { value: 2, label: 'Shaky' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Solid' },
]

interface Props {
  course: string
  topic: string
  confidence: Confidence
  style?: CSSProperties
  /** Mark the session done, with a new confidence or `null` to keep it. Returns how the plan moved. */
  onFinish: (confidence: Confidence | null) => PlanChange[]
  onClose: () => void
}

type Phase =
  | { kind: 'loading' }
  | { kind: 'asking'; questions: QuizQuestion[]; index: number; picked: number | null; correct: number }
  | { kind: 'rating'; reason: string | null }
  | { kind: 'result'; correct: number | null; total: number; after: Confidence; changes: PlanChange[] }

/** End-of-session check: a short AI quiz, or a self-rating when the AI can't help. */
export function QuizPanel({ course, topic, confidence, style, onFinish, onClose }: Props) {
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' })
  // The topic's confidence changes when the session is finished; keep the starting value.
  const [before] = useState(confidence)
  const dialog = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let live = true
    requestQuiz(course, topic)
      .then((questions) => live && setPhase({ kind: 'asking', questions, index: 0, picked: null, correct: 0 }))
      .catch((e: unknown) => live && setPhase({ kind: 'rating', reason: e instanceof Error ? e.message : null }))
    return () => {
      live = false
    }
  }, [course, topic])

  useEffect(() => {
    dialog.current?.querySelector<HTMLElement>('h2')?.focus()
  }, [phase.kind])

  const finish = (after: Confidence | null, correct: number | null, total: number) => {
    const changes = onFinish(after)
    setPhase({ kind: 'result', correct, total, after: after ?? before, changes })
  }
  const skip = () => {
    onFinish(null)
    onClose()
  }

  return (
    <div className="quiz-backdrop">
      <div className="quiz" role="dialog" aria-modal="true" aria-labelledby="quiz-title" ref={dialog} style={style}>
        {phase.kind === 'loading' && (
          <>
            <p className="quiz-kicker">{course}</p>
            <h2 id="quiz-title" tabIndex={-1}>
              Quick check on {topic}
            </h2>
            <p className="quiz-wait" aria-live="polite">
              Writing five questions and checking the answers. This takes about 20 seconds.
            </p>
            <div className="form-actions">
              <button type="button" className="quiet" onClick={() => setPhase({ kind: 'rating', reason: null })}>
                Rate myself instead
              </button>
              <button type="button" className="quiet" onClick={skip}>
                Skip, just mark done
              </button>
            </div>
          </>
        )}

        {phase.kind === 'asking' && (
          <Question
            topic={topic}
            phase={phase}
            onPick={(i) =>
              setPhase({
                ...phase,
                picked: i,
                correct: phase.correct + (i === phase.questions[phase.index].answer ? 1 : 0),
              })
            }
            onNext={() => {
              const total = phase.questions.length
              if (phase.index + 1 < total) {
                setPhase({ ...phase, index: phase.index + 1, picked: null })
              } else {
                finish(confidenceAfterQuiz(before, phase.correct, total), phase.correct, total)
              }
            }}
          />
        )}

        {phase.kind === 'rating' && (
          <SelfRating topic={topic} reason={phase.reason} onRate={(c) => finish(c, null, 0)} onSkip={skip} />
        )}

        {phase.kind === 'result' && (
          <QuizResult
            topic={topic}
            correct={phase.correct}
            total={phase.total}
            before={before}
            after={phase.after}
            changes={phase.changes}
            onClose={onClose}
          />
        )}
      </div>
    </div>
  )
}

function Question({
  topic,
  phase,
  onPick,
  onNext,
}: {
  topic: string
  phase: Extract<Phase, { kind: 'asking' }>
  onPick: (i: number) => void
  onNext: () => void
}) {
  const q = phase.questions[phase.index]
  const answered = phase.picked !== null
  const last = phase.index + 1 === phase.questions.length
  return (
    <>
      <div className="quiz-progress">
        <p className="quiz-kicker">
          {topic}, question {phase.index + 1} of {phase.questions.length}
        </p>
        <span className="segments" aria-hidden="true">
          {phase.questions.map((_, i) => (
            <span key={i} className={i < phase.index || (i === phase.index && answered) ? 'is-done' : ''} />
          ))}
        </span>
      </div>
      <h2 id="quiz-title" tabIndex={-1}>
        {q.question}
      </h2>
      <ol className="options">
        {q.options.map((o, i) => {
          const state = !answered ? '' : i === q.answer ? ' is-right' : i === phase.picked ? ' is-wrong' : ''
          return (
            <li key={i}>
              <button type="button" className={`option${state}`} disabled={answered} onClick={() => onPick(i)}>
                <span className="option-letter" aria-hidden="true">
                  {'ABCDE'[i]}
                </span>
                {o}
              </button>
            </li>
          )
        })}
      </ol>
      {answered && (
        <div className="feedback" aria-live="polite">
          <p className="feedback-verdict">{phase.picked === q.answer ? 'Right.' : `Not quite. It's ${'ABCDE'[q.answer]}.`}</p>
          {q.explain && <p>{q.explain}</p>}
          <div className="form-actions">
            <button type="button" onClick={onNext}>
              {last ? 'See my result' : 'Next question'}
            </button>
          </div>
        </div>
      )}
    </>
  )
}

/** Fallback when the AI can't write a quiz, or the student would rather say. */
export function SelfRating({
  topic,
  reason = null,
  onRate,
  onSkip,
}: {
  topic: string
  reason?: string | null
  onRate: (c: Confidence) => void
  onSkip: () => void
}) {
  return (
    <>
      {reason && <p className="quiz-kicker">{reason}</p>}
      <h2 id="quiz-title" tabIndex={-1}>
        How sure do you feel about {topic} now?
      </h2>
      <div className="rates" role="group" aria-label="How sure you feel">
        {LEVELS.map((l) => (
          <button key={l.value} type="button" className="rate" onClick={() => onRate(l.value)}>
            <span className="rate-num">{l.value}</span>
            {l.label}
          </button>
        ))}
      </div>
      <p className="fine">Your answer sets how much more time the plan gives this topic.</p>
      <div className="form-actions">
        <button type="button" className="quiet" onClick={onSkip}>
          Skip, just mark done
        </button>
      </div>
    </>
  )
}

/** What the check showed and what it changed in the plan. */
export function QuizResult({
  topic,
  correct,
  total,
  before,
  after,
  changes,
  onClose,
}: {
  topic: string
  correct: number | null
  total: number
  before: Confidence
  after: Confidence
  changes: PlanChange[]
  onClose: () => void
}) {
  return (
    <>
      <p className="quiz-kicker">{topic}</p>
      <h2 id="quiz-title" tabIndex={-1}>
        {correct === null ? 'Session done' : `${correct} of ${total} right`}
      </h2>
      <p className="quiz-confidence">
        {before === after
          ? `Your confidence stays at ${after} out of 5.`
          : `Your confidence went from ${before} to ${after} out of 5.`}
      </p>
      {changes.length === 0 ? (
        <p>Your plan stays the same.</p>
      ) : (
        <>
          <h3 className="changes-title">Your plan changed</h3>
          <ul className="changes">
            {changes.slice(0, 5).map((c) => (
              <li key={`${c.examId}|${c.topicId}`} className={c.deltaMin > 0 ? 'is-more' : 'is-less'}>
                <span className="change-name">{c.name}</span>
                <span className="change-delta">
                  {duration(Math.abs(c.deltaMin))} {c.deltaMin > 0 ? 'more' : 'less'}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="form-actions">
        <button type="button" onClick={onClose}>
          Back to my plan
        </button>
      </div>
    </>
  )
}
