import type { CutSuggestion, Exam, ExamCheck } from '../scheduler'
import { dayLabel, clock, duration, hours } from './format'

const STATUS_TEXT: Record<ExamCheck['status'], string> = {
  green: 'Fits',
  tight: 'Tight',
  overloaded: 'Does not fit',
}

interface Props {
  exams: Exam[]
  checks: ExamCheck[]
  onAcceptCut: (cut: CutSuggestion) => void
}

/**
 * One row per exam: the study it (and every earlier exam) needs, drawn
 * against the time there is before it. The line marks the capacity; a bar
 * that runs past it does not fit.
 */
export function LoadChart({ exams, checks, onAcceptCut }: Props) {
  const scale = Math.max(...checks.map((c) => Math.max(c.demandMin, c.capacityMin)), 1)
  const topicName = (cut: CutSuggestion) =>
    exams.find((e) => e.id === cut.examId)?.topics.find((t) => t.id === cut.topicId)?.name ?? 'Topic'

  return (
    <section className="load" aria-labelledby="load-title">
      <h2 id="load-title">Does your exam week fit?</h2>
      <p className="lede">
        Study needed against the hours you really have, after classes, sleep and your daily limit.
        Each exam counts the ones before it too.
      </p>
      <ol className="load-rows">
        {checks.map((c) => {
          const exam = exams.find((e) => e.id === c.examId)!
          const capPct = (c.capacityMin / scale) * 100
          const fitPct = (Math.min(c.demandMin, c.capacityMin) / scale) * 100
          const overPct = (Math.max(0, c.demandMin - c.capacityMin) / scale) * 100
          return (
            <li key={c.examId} className={`load-row is-${c.status}`}>
              <div className="load-head">
                <span className="load-course">{exam.course}</span>
                <span className="load-when">
                  {dayLabel(exam.date)}, {clock(exam.startMin)}
                </span>
              </div>
              <div
                className="bar"
                role="img"
                aria-label={`${hours(c.demandMin)} hours needed, ${hours(c.capacityMin)} hours available`}
              >
                <span className="bar-fit" style={{ width: `${fitPct}%` }} />
                <span className="bar-over" style={{ left: `${capPct}%`, width: `${overPct}%` }} />
                <span className="bar-cap" style={{ left: `${capPct}%` }} />
              </div>
              <div className="load-foot">
                <span className="status">{STATUS_TEXT[c.status]}</span>
                <span className="figures">
                  {hours(c.demandMin)} h needed of {hours(c.capacityMin)} h
                  {c.shortfallMin > 0 && <>, short by {duration(c.shortfallMin)}</>}
                </span>
              </div>
              {c.cuts.length > 0 && (
                <div className="cuts">
                  <p>To make it fit, drop what you already know or what counts least:</p>
                  <ul>
                    {c.cuts.map((cut) => (
                      <li key={`${cut.topicId}-${cut.action}`}>
                        <span>
                          {cut.action === 'cut' ? 'Skip ' : 'Shorten '}
                          <strong>{topicName(cut)}</strong>
                          {cut.action === 'cut' ? ', saves ' : ' by '}
                          {duration(cut.minutesSaved)}
                        </span>
                        <button type="button" className="quiet" onClick={() => onAcceptCut(cut)}>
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
