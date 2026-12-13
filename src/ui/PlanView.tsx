import type { Exam, ISODate, StudySession, StudyUnit } from '../scheduler'
import { clock, duration, longDayLabel } from './format'

interface Props {
  exams: Exam[]
  sessions: StudySession[]
  unscheduled: StudyUnit[]
  today: ISODate
  onMark: (id: string, status: 'done' | 'missed') => void
}

/** The plan as days, today first, with Done and Missed on every session. */
export function PlanView({ exams, sessions, unscheduled, today, onMark }: Props) {
  const examOf = (id: string) => exams.find((e) => e.id === id)
  const topicOf = (s: StudySession) =>
    s.topicId === null ? 'Review' : (examOf(s.examId)?.topics.find((t) => t.id === s.topicId)?.name ?? 'Topic')

  const visible = sessions.filter((s) => s.date >= today || s.status !== 'planned')
  const days = [...new Set(visible.map((s) => s.date))].filter((d) => d >= today)
  const examDays = new Map(exams.map((e) => [e.date, e]))
  const missingMin = unscheduled.reduce((sum, u) => sum + u.minutes, 0)

  return (
    <section className="plan" aria-labelledby="plan-title">
      <h2 id="plan-title">Your plan</h2>
      {missingMin > 0 && (
        <p className="warning">
          {duration(missingMin)} of study did not fit before the exams. Skip or shorten a topic
          above, raise your daily limit, or accept that some topics get less time.
        </p>
      )}
      {days.length === 0 && <p className="lede">Nothing to study yet. Add an exam to get a plan.</p>}
      {days.map((date) => {
        const exam = examDays.get(date)
        const daySessions = visible.filter((s) => s.date === date)
        const total = daySessions.filter((s) => s.status !== 'missed').reduce((m, s) => m + s.endMin - s.startMin, 0)
        return (
          <article key={date} className={`day${date === today ? ' is-today' : ''}`}>
            <header className="day-head">
              <h3>{date === today ? 'Today' : longDayLabel(date)}</h3>
              <span className="day-total">{duration(total)}</span>
            </header>
            {exam && (
              <p className="exam-flag">
                {exam.course} exam at {clock(exam.startMin)}
              </p>
            )}
            <ul className="sessions">
              {daySessions.map((s) => (
                <li key={s.id} className={`session is-${s.status} is-${s.kind}`}>
                  <span className="session-time">
                    {clock(s.startMin)}
                    <span className="session-end">{clock(s.endMin)}</span>
                  </span>
                  <span className="session-what">
                    <span className="session-topic">{topicOf(s)}</span>
                    <span className="session-course">{examOf(s.examId)?.course}</span>
                  </span>
                  {s.status === 'planned' ? (
                    <span className="session-actions">
                      <button type="button" onClick={() => onMark(s.id, 'done')}>
                        Done
                      </button>
                      <button type="button" className="quiet" onClick={() => onMark(s.id, 'missed')}>
                        Missed
                      </button>
                    </span>
                  ) : (
                    <span className="session-state">{s.status === 'done' ? 'Done' : 'Missed, moved later'}</span>
                  )}
                </li>
              ))}
            </ul>
          </article>
        )
      })}
    </section>
  )
}
