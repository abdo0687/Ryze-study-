import type { CSSProperties } from 'react'
import type { Exam, ExamCheck, ISODate, StudySession } from '../scheduler'
import { daysBetween } from '../scheduler/dates'
import { readiness } from '../insight/readiness'
import { courseColor } from './colors'
import { t, tParts } from '../i18n/i18n'
import { clock, dayLabel, percent } from './format'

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
  /** Missed quiz questions kept for each exam, by exam id. */
  mistakes?: Record<string, number>
  onPractise?: (examId: string) => void
}

type TopicState = 'done' | 'started' | 'none'

/** Each topic of an exam: all its study sessions done, some done, or none yet. Finished topics come first. */
function topicStates(exam: Exam, sessions: StudySession[]): TopicState[] {
  const rank: Record<TopicState, number> = { done: 0, started: 1, none: 2 }
  return exam.topics
    .map((tp): TopicState => {
      const own = sessions.filter((s) => s.examId === exam.id && s.topicId === tp.id && s.kind === 'learn')
      const doneCount = own.filter((s) => s.status === 'done').length
      if (own.length > 0 && doneCount === own.length) return 'done'
      return doneCount > 0 ? 'started' : 'none'
    })
    .sort((a, b) => rank[a] - rank[b])
}

/** Each coming exam: days left, when it is, whether the study fits, and topics done so far. */
export function ExamCountdown({ exams, checks, today, sessions = [], mistakes = {}, onPractise }: Props) {
  const coming = exams
    .filter((e) => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)
  if (coming.length === 0) return null
  return (
    <section className="countdown" aria-labelledby="countdown-title">
      <h2 id="countdown-title">{t('Your exams')}</h2>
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
                <span className="count-num">{days <= 0 ? t('Today') : days}</span>
                {days > 0 && <span className="count-unit">{days === 1 ? t('day') : t('days')}</span>}
              </span>
              <span className="count-body">
                <span className="count-course">{e.course}</span>
                <span className="count-when">
                  {dayLabel(e.date)}, {clock(e.startMin)}
                </span>
                <span className="count-ready">
                  <svg className="ring" viewBox="0 0 36 36" aria-hidden="true">
                    <circle className="ring-track" cx="18" cy="18" r="15" pathLength={100} />
                    <circle className="ring-fill" cx="18" cy="18" r="15" pathLength={100} strokeDasharray={`${Math.round(ready.percent)} 100`} strokeLinecap={ready.percent > 0 ? "round" : "butt"} />
                  </svg>
                  <span className="count-ready-text">
                    <span>{tParts('{percent} ready', { percent: <strong key="p">{percent(ready.percent)}</strong> })}</span>
                    {ready.weakest && ready.percent < 100 && <span className="count-weakest">{t('Weakest: {topic}', { topic: ready.weakest.name })}</span>}
                  </span>
                </span>
                {e.topics.length > 0 && (
                  <span className="count-progress">
                    <span className="segments" aria-hidden="true">
                      {states.map((st, i) => (
                        <span key={i} className={st === 'none' ? '' : `is-${st}`} />
                      ))}
                    </span>
                    <span className="count-topics">
                      {t('{done} of {total} topics finished', { done, total: e.topics.length })}
                      {started > 0 && t(', {n} started', { n: started })}
                    </span>
                  </span>
                )}
                {onPractise && (mistakes[e.id] ?? 0) > 0 && (
                  <button type="button" className="quiet count-practise" onClick={() => onPractise(e.id)}>
                    {mistakes[e.id] === 1 ? t('Practise 1 mistake') : t('Practise {n} mistakes', { n: mistakes[e.id] })}
                  </button>
                )}
              </span>
              {check && <span className="pill">{t(STATUS_TEXT[check.status])}</span>}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
