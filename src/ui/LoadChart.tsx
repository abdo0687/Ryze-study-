import type { CSSProperties } from 'react'
import type { CutSuggestion, Exam, ExamCheck, ISODate } from '../scheduler'
import { daysBetween } from '../scheduler/dates'
import { courseColor } from './colors'
import { clock, dayLabel, duration, hours } from './format'

const STATUS_TEXT: Record<ExamCheck['status'], string> = {
  green: 'Fits',
  tight: 'Tight',
  overloaded: 'Does not fit',
}

interface Props {
  exams: Exam[]
  checks: ExamCheck[]
  today?: ISODate
  onAcceptCut: (cut: CutSuggestion) => void
}

const inDays = (today: ISODate | undefined, date: ISODate) => {
  if (!today) return ''
  const n = daysBetween(today, date)
  return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`
}

/**
 * Does it fit? One row per exam: the study it (and every earlier exam) needs
 * against the hours there are before it. The tick marks the hours available.
 */
export function LoadChart({ exams, checks, today, onAcceptCut }: Props) {
  const examOf = (id: string) => exams.find((e) => e.id === id)
  const topicName = (cut: CutSuggestion) => examOf(cut.examId)?.topics.find((t) => t.id === cut.topicId)?.name ?? 'Topic'
  const over = checks.filter((c) => c.status === 'overloaded')
  const summary =
    over.length === 0
      ? checks.some((c) => c.status === 'tight')
        ? 'It fits, with little room to spare.'
        : 'It fits, with room to spare.'
      : `${over.length === 1 ? 'One exam needs' : `${over.length} exams need`} more time than you have.`

  return (
    <section className="fit" aria-labelledby="fit-title">
      <h2 id="fit-title">Does it fit?</h2>
      <p className="fit-summary">{summary}</p>
      <ol className="fit-rows">
        {checks.map((c) => {
          const exam = examOf(c.examId)!
          const scale = Math.max(c.demandMin, c.capacityMin, 1)
          const fitPct = (Math.min(c.demandMin, c.capacityMin) / scale) * 100
          const capPct = (c.capacityMin / scale) * 100
          return (
            <li key={c.examId} className={`fit-row is-${c.status}`} style={{ '--course': courseColor(exams, c.examId) } as CSSProperties}>
              <div className="fit-head">
                <span className="course-name">{exam.course}</span>
                <span className="pill">{STATUS_TEXT[c.status]}</span>
              </div>
              <p className="fit-when">
                {dayLabel(exam.date)} at {clock(exam.startMin)}, {inDays(today, exam.date)}
              </p>
              <div className="meter" role="img" aria-label={`${hours(c.demandMin)} hours needed, ${hours(c.capacityMin)} hours available`}>
                <span className="meter-fill" style={{ width: `${fitPct}%` }} />
                {c.demandMin > c.capacityMin && <span className="meter-over" style={{ left: `${capPct}%` }} />}
              </div>
              <p className="fit-figures">
                {hours(c.demandMin)} h of study for {hours(c.capacityMin)} h free
                {c.shortfallMin > 0 && <>, {duration(c.shortfallMin)} short</>}
              </p>
              {c.cuts.length > 0 && (
                <div className="cuts">
                  <p>To make room, you could:</p>
                  <ul>
                    {c.cuts.map((cut) => (
                      <li key={`${cut.topicId}-${cut.action}`}>
                        <span>
                          {cut.action === 'cut' ? 'Skip ' : 'Shorten '}
                          <strong>{topicName(cut)}</strong>
                          {cut.examId !== c.examId && <> from {examOf(cut.examId)?.course}</>}
                          {cut.action === 'cut' ? ', saving ' : ' by '}
                          {duration(cut.minutesSaved)}
                        </span>
                        <button type="button" className="quiet small" onClick={() => onAcceptCut(cut)}>
                          {cut.action === 'cut' ? 'Skip it' : 'Shorten it'}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
