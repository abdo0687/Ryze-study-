import type { CSSProperties } from 'react'
import type { CutSuggestion, Exam, ExamCheck, ISODate } from '../scheduler'
import { daysBetween } from '../scheduler/dates'
import { courseColor } from './colors'
import { t, tParts } from '../i18n/i18n'
import { clock, dayLabel, duration, hours } from './format'
import { paceLine } from './pace'

const STATUS_TEXT: Record<ExamCheck['status'], string> = {
  green: 'Fits',
  tight: 'Tight',
  overloaded: 'Does not fit',
}

interface Props {
  exams: Exam[]
  checks: ExamCheck[]
  today?: ISODate
  /** The student's own pace against the estimates. */
  paceFactor?: number
  onAcceptCut: (cut: CutSuggestion) => void
}

const inDays = (today: ISODate | undefined, date: ISODate) => {
  if (!today) return ''
  const n = daysBetween(today, date)
  return n <= 0 ? t('today') : n === 1 ? t('tomorrow') : t('in {n} days', { n })
}

/**
 * Does it fit? One row per exam: the study it (and every earlier exam) needs
 * against the hours there are before it. The tick marks the hours available.
 */
export function LoadChart({ exams, checks, today, paceFactor = 1, onAcceptCut }: Props) {
  const pace = paceLine(paceFactor)
  const examOf = (id: string) => exams.find((e) => e.id === id)
  const topicName = (cut: CutSuggestion) => examOf(cut.examId)?.topics.find((tp) => tp.id === cut.topicId)?.name ?? t('Topic')
  const over = checks.filter((c) => c.status === 'overloaded')
  const summary =
    over.length === 0
      ? checks.some((c) => c.status === 'tight')
        ? t('It fits, with little room to spare.')
        : t('It fits, with room to spare.')
      : over.length === 1
        ? t('One exam needs more time than you have.')
        : t('{n} exams need more time than you have.', { n: over.length })

  return (
    <section className="fit" aria-labelledby="fit-title">
      <h2 id="fit-title">{t('Does it fit?')}</h2>
      <p className="fit-summary">{summary}</p>
      {pace && <p className="fit-pace">{pace}</p>}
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
                <span className="pill">{t(STATUS_TEXT[c.status])}</span>
              </div>
              <p className="fit-when">
                {t('{day} at {time}', { day: dayLabel(exam.date), time: clock(exam.startMin) })}, {inDays(today, exam.date)}
              </p>
              <div className="meter" role="img" aria-label={t('{need} hours needed, {free} hours available', { need: hours(c.demandMin), free: hours(c.capacityMin) })}>
                <span className="meter-fill" style={{ width: `${fitPct}%` }} />
                {c.demandMin > c.capacityMin && <span className="meter-over" style={{ left: `${capPct}%` }} />}
              </div>
              <p className="fit-figures">
                {t('{need} h of study for {free} h free', { need: hours(c.demandMin), free: hours(c.capacityMin) })}
                {c.shortfallMin > 0 && t(', {time} short', { time: duration(c.shortfallMin) })}
              </p>
              {c.cuts.length > 0 && (
                <div className="cuts">
                  <p>{t('To make room, you could:')}</p>
                  <ul>
                    {c.cuts.map((cut) => (
                      <li key={`${cut.topicId}-${cut.action}`}>
                        <span>
                          {tParts(
                            cut.action === 'cut'
                              ? cut.examId !== c.examId
                                ? 'Skip {topic} from {course}, saving {time}'
                                : 'Skip {topic}, saving {time}'
                              : cut.examId !== c.examId
                                ? 'Shorten {topic} from {course} by {time}'
                                : 'Shorten {topic} by {time}',
                            { topic: <strong key="t">{topicName(cut)}</strong>, course: examOf(cut.examId)?.course ?? '', time: duration(cut.minutesSaved) },
                          )}
                        </span>
                        <button type="button" className="quiet small" onClick={() => onAcceptCut(cut)}>
                          {cut.action === 'cut' ? t('Skip it') : t('Shorten it')}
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
