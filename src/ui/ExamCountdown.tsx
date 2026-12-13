import type { CSSProperties } from 'react'
import type { Exam, ExamCheck, ISODate, StudySession } from '../scheduler'
import { daysBetween } from '../scheduler/dates'
import { readiness } from '../insight/readiness'
import { courseColor } from './colors'
import { clock, dayLabel } from './format'

const STATUS_TEXT: Record<ExamCheck['status'], string> = {
  green: 'Fits',
  tight: 'Tight',
  overloaded: 'Does not fit',
}

interface Props {
  exams: Exam[]
  checks: ExamCheck[]
  today: ISODate
  sessions?: StudySession[]
}

type TopicState = 'done' | 'started' | 'none'

/** Each topic of an exam: all its study sessions done, some done, or none yet. Finished topics come first. */
function topicStates(exam: Exam, sessions: StudySession[]): TopicState[] {
  const rank: Record<TopicState, number> = { done: 0, started: 1, none: 2 }
  return exam.topics
    .map((t): TopicState => {
      const own = sessions.filter((s) => s.examId === exam.id && s.topicId === t.id && s.kind === 'learn')
      const doneCount = own.filter((s) => s.status === 'done').length
      if (own.length > 0 && doneCount === own.length) return 'done'
      return doneCount > 0 ? 'started' : 'none'
    })
    .sort((a, b) => rank[a] - rank[b])
}

/** Each coming exam: days left, when it is, whether the study fits, and topics done so far. */
export function ExamCountdown({ exams, checks, today, sessions = [] }: Props) {
  const coming = exams
    .filter((e) => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)
  if (coming.length === 0) return null
  return (
    <section className="countdown" aria-labelledby="countdown-title">
      <h2 id="countdown-title">Your exams</h2>
      <ol className="counts">
        {coming.map((e) => {
          const days = daysBetween(today, e.date)
          const check = checks.find((c) => c.examId === e.id)
          const states = topicStates(e, sessions)
          const done = states.filter((x) => x === 'done').length
          const started = states.filter((x) => x === 'started').length
          const ready = readiness(e, sessions)
          return (
            <li key={e.id} className={`count is-${check?.status ?? 'green'}`} style={{ '--course': courseColor(exams, e.id) } as CSSProperties}>
              <span className="count-left">
                <span className="count-num">{days <= 0 ? 'Today' : days}</span>
                {days > 0 && <span className="count-unit">{days === 1 ? 'day' : 'days'}</span>}
              </span>
              <span className="count-body">
                <span className="count-course">{e.course}</span>
                <span className="count-when">
                  {dayLabel(e.date)}, {clock(e.startMin)}
                </span>
                <span className="count-ready">
                  <strong>{ready.percent}%</strong> ready
                  {ready.weakest && ready.percent < 100 && <span className="count-weakest">Weakest: {ready.weakest.name}</span>}
                </span>
                {e.topics.length > 0 && (
                  <span className="count-progress">
                    <span className="segments" aria-hidden="true">
                      {states.map((st, i) => (
                        <span key={i} className={st === 'none' ? '' : `is-${st}`} />
                      ))}
                    </span>
                    <span className="count-topics">
                      {done} of {e.topics.length} topics finished{started > 0 && `, ${started} started`}
                    </span>
                  </span>
                )}
              </span>
              {check && <span className="pill">{STATUS_TEXT[check.status]}</span>}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
