import { t } from '../i18n/i18n'
import type { Commitment, Exam, ISODate, MinuteOfDay, Settings } from '../scheduler'
import { courseColor } from './colors'
import { clock, duration, longDayLabel, weekdayShort } from './format'
import { weekGlance } from './glance'

interface Props {
  today: ISODate
  /** Minute of the day now: today counts only the room still left. */
  nowMin?: MinuteOfDay
  settings: Settings
  commitments: Commitment[]
  exams: Exam[]
}

/** The next seven days as bars from waking to sleep, with what is busy and how much study fits. */
export function WeekGlance({ today, nowMin, settings, commitments, exams }: Props) {
  const days = weekGlance(today, { settings, commitments, exams }, nowMin)
  const [from, to] = days[0].span
  const at = (min: number) => `${((min - from) / (to - from)) * 100}%`
  const width = (a: number, b: number) => `${((b - a) / (to - from)) * 100}%`

  return (
    <section className="glance" aria-labelledby="glance-title">
      <h3 id="glance-title">{t('Next seven days')}</h3>
      <p className="hint">{t('Grey is your classes and plans. On the right is how much study each day can hold.')}</p>
      <ol className="glance-days">
        {days.map((d, i) => {
          const examId = d.exam && exams.find((e) => e.date === d.date)?.id
          return (
            <li key={d.date} className={d.exam ? 'glance-day has-exam' : 'glance-day'}>
              <span className="glance-label">
                <span>{i === 0 ? t('Today') : weekdayShort(d.date)}</span>
                <strong>{Number(d.date.slice(8))}</strong>
              </span>
              <span
                className="glance-bar"
                role="img"
                aria-label={[
                  longDayLabel(d.date),
                  ...d.busy.map((b) => t('{title}, {from} to {to}', { title: b.title, from: clock(b.from), to: clock(b.to) })),
                  d.exam && t('{course} exam at {time}', { course: d.exam.course, time: clock(d.exam.startMin) }),
                  t('room for {time} of study', { time: duration(d.studyMin) }),
                ]
                  .filter(Boolean)
                  .join(', ')}
              >
                {d.busy.map((b) => (
                  <span key={`${b.from}-${b.title}`} className="glance-busy" style={{ left: at(b.from), width: width(b.from, b.to) }} />
                ))}
                {d.exam && (
                  <span
                    className="glance-exam"
                    style={{ left: at(d.exam.startMin), ['--course' as string]: examId ? courseColor(exams, examId) : undefined }}
                  >
                    {t('Exam')}
                  </span>
                )}
              </span>
              <span className={d.studyMin === 0 ? 'glance-study is-none' : 'glance-study'}>{duration(d.studyMin)}</span>
            </li>
          )
        })}
      </ol>
      <p className="glance-axis" aria-hidden="true">
        <span>{clock(from)}</span>
        <span>{clock(Math.round((from + to) / 2 / 60) * 60)}</span>
        <span>{clock(to)}</span>
      </p>
    </section>
  )
}
