import { useState, type CSSProperties } from 'react'
import type { Exam, ISODate, MinuteOfDay, StudySession, StudyUnit } from '../scheduler'
import { dayLoads, examHeadline, groupBlocks, laterDays, nextUp, startsIn, type Block } from './agenda'
import { courseColor } from './colors'
import { clock, dayLabel, duration, longDayLabel } from './format'

interface Props {
  exams: Exam[]
  sessions: StudySession[]
  unscheduled: StudyUnit[]
  today: ISODate
  minute?: MinuteOfDay
  onMark: (id: string, status: 'done' | 'missed') => void
  /** Finish a learn session with a quick check. Without it, Done just marks it done. */
  onQuiz?: (id: string) => void
  /** Start a focus timer for a session today. */
  onFocus?: (id: string) => void
  /** The session a timer is running for, if any. */
  focusingId?: string | null
}

const weekdayShort = (d: ISODate) => dayLabel(d).split(' ')[0]
const dayNumber = (d: ISODate) => Number(d.slice(8, 10))

/** The plan: what to do now, the week at a glance, and one day in detail. */
export function PlanView({ exams, sessions, unscheduled, today, minute = 0, onMark, onQuiz, onFocus, focusingId = null }: Props) {
  const [picked, setPicked] = useState<ISODate | null>(null)
  const examOf = (id: string) => exams.find((e) => e.id === id)
  const topicOf = (examId: string, topicId: string | null) =>
    topicId === null ? 'Review' : (examOf(examId)?.topics.find((t) => t.id === topicId)?.name ?? 'Topic')
  const color = (examId: string) => ({ '--course': courseColor(exams, examId) }) as CSSProperties

  const lastExam = exams.map((e) => e.date).sort().at(-1) ?? today
  const loads = lastExam >= today ? dayLoads(sessions, today, lastExam) : []
  const maxLoad = Math.max(...loads.map((l) => l.studyMin), 60)
  const examsOn = (d: ISODate) => exams.filter((e) => e.date === d)
  const day = picked && picked >= today && picked <= lastExam ? picked : today
  const blocks = groupBlocks(sessions.filter((s) => s.date === day))
  const next = nextUp(sessions, { date: today, minute })
  const later = laterDays(sessions, today, 4)
  const missingByExam = new Map<string, number>()
  for (const u of unscheduled) missingByExam.set(u.examId, (missingByExam.get(u.examId) ?? 0) + u.minutes)
  const missing = [...missingByExam]
    .map(([examId, min]) => `${duration(min)} of ${examOf(examId)?.course ?? 'exam'} study`)
    .join(' and ')

  return (
    <section className="plan" aria-labelledby="plan-title">
      <header className="home-head">
        <p className="home-date">{longDayLabel(today)}</p>
        <h2 id="plan-title">{examHeadline(exams, today)}</h2>
      </header>
      <NextCard next={next} topicOf={topicOf} examOf={examOf} color={color} today={today} minute={minute} onMark={onMark} onQuiz={onQuiz} onFocus={onFocus} focusingId={focusingId} />

      {loads.length > 0 && (
        <div className="strip" role="group" aria-label="Days until your last exam">
          {loads.map((l) => {
            const dayExams = examsOn(l.date)
            return (
              <button
                key={l.date}
                type="button"
                className={`strip-day${l.date === day ? ' is-picked' : ''}${dayExams.length ? ' has-exam' : ''}`}
                aria-pressed={l.date === day}
                aria-label={`${longDayLabel(l.date)}, ${duration(l.studyMin)} of study${dayExams.map((e) => `, ${e.course} exam`).join('')}`}
                onClick={() => setPicked(l.date)}
              >
                <span className="strip-name">{l.date === today ? 'Today' : weekdayShort(l.date)}</span>
                <span className="strip-num">{dayNumber(l.date)}</span>
                <span className="strip-bar" aria-hidden="true">
                  <span style={{ height: `${(l.studyMin / maxLoad) * 100}%` }} />
                </span>
                <span className="strip-exams" aria-hidden="true">
                  {dayExams.map((e) => (
                    <span key={e.id} className="exam-dot" style={color(e.id)} />
                  ))}
                  {dayExams.length > 0 && <span className="strip-exam-word">Exam</span>}
                </span>
              </button>
            )
          })}
        </div>
      )}

      <div className="day-view">
        <header className="day-head">
          <h3>{day === today ? 'Today' : longDayLabel(day)}</h3>
          <span className="day-total">{duration(blocks.filter((b) => b.status !== 'missed').reduce((m, b) => m + b.studyMin, 0))} of study</span>
        </header>
        {examsOn(day).map((e) => (
          <p key={e.id} className="exam-flag" style={color(e.id)}>
            {e.course} exam at {clock(e.startMin)}. Good luck.
          </p>
        ))}
        {blocks.length === 0 ? (
          <p className="empty-day">{day === today ? 'Nothing left to study today. Rest counts too.' : 'A free day.'}</p>
        ) : (
          <ol className="blocks">
            {blocks.map((b) => (
              <BlockRow key={b.sessionIds[0]} block={b} topic={topicOf(b.examId, b.topicId)} course={examOf(b.examId)?.course ?? ''} style={color(b.examId)} />
            ))}
          </ol>
        )}
        {missing && (
          <p className="note">
            No free slot before the exam for {missing}. Skip or shorten a topic under Does it fit, or raise your daily limit in My week.
          </p>
        )}
      </div>

      {later.length > 0 && (
        <section className="later" aria-labelledby="later-title">
          <h3 id="later-title">Later this week</h3>
          <ol>
            {later.map((d) => (
              <li key={d.date}>
                <button type="button" className={`later-day${d.date === day ? ' is-picked' : ''}`} onClick={() => setPicked(d.date)}>
                  <span className="later-date">
                    <span>{weekdayShort(d.date)}</span>
                    <strong>{dayNumber(d.date)}</strong>
                  </span>
                  <span className="later-what">
                    <span className="later-topics">
                      {d.topics.map((b, i) => (
                        <span key={b.sessionIds[0]} style={color(b.examId)}>
                          {i > 0 && ', '}
                          {b.kind === 'review' ? `Review ${examOf(b.examId)?.course ?? ''}` : topicOf(b.examId, b.topicId)}
                        </span>
                      ))}
                    </span>
                    <span className="later-meta">
                      {duration(d.studyMin)} of study
                      {examsOn(d.date).map((e) => `, ${e.course} exam at ${clock(e.startMin)}`).join('')}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
    </section>
  )
}

function BlockRow({ block, topic, course, style }: { block: Block; topic: string; course: string; style: CSSProperties }) {
  const breaks = block.sessionIds.length - 1
  return (
    <li className={`block is-${block.status} is-${block.kind}`} style={style}>
      <span className="block-time">
        {clock(block.startMin)}
        <span>{clock(block.endMin)}</span>
      </span>
      <span className="block-what">
        <span className="block-topic">{block.kind === 'review' ? `Review ${course}` : topic}</span>
        <span className="block-meta">
          {block.kind === 'review' ? 'Go over every topic' : course}, {duration(block.studyMin)}
          {breaks > 0 && `, ${breaks === 1 ? 'a break' : `${breaks} breaks`} included`}
        </span>
      </span>
      {block.status !== 'planned' && <span className="block-state">{block.status === 'done' ? 'Done' : 'Moved later'}</span>}
    </li>
  )
}

interface NextProps {
  next: ReturnType<typeof nextUp>
  today: ISODate
  minute: MinuteOfDay
  topicOf: (examId: string, topicId: string | null) => string
  examOf: (id: string) => Exam | undefined
  color: (examId: string) => CSSProperties
  onMark: (id: string, status: 'done' | 'missed') => void
  onQuiz?: (id: string) => void
  onFocus?: (id: string) => void
  focusingId: string | null
}

function NextCard({ next, today, minute, topicOf, examOf, color, onMark, onQuiz, onFocus, focusingId }: NextProps) {
  if (!next) {
    return (
      <div className="next is-clear">
        <p className="next-label">All caught up</p>
        <p className="next-topic">Nothing left in your plan.</p>
        <p className="next-meta">Add an exam or check your week to plan more.</p>
      </div>
    )
  }
  const { session: s, state } = next
  const course = examOf(s.examId)?.course ?? ''
  const topic = s.kind === 'review' ? `Review ${course}` : topicOf(s.examId, s.topicId)
  const label = state === 'overdue' ? 'Did you study this?' : state === 'now' ? 'Studying now' : 'Up next'
  const when =
    state === 'overdue'
      ? 'earlier today'
      : state === 'now'
        ? `until ${clock(s.endMin)}`
        : startsIn(s.date, s.startMin, { date: today, minute })
  return (
    <div className={`next is-${state}`} style={color(s.examId)}>
      <p className="next-top">
        <span className="next-label">{label}</span>
        <span className="next-course">{s.kind === 'review' ? 'Every topic' : course}</span>
      </p>
      <p className="next-time">
        <span className="next-clock">{clock(s.startMin)}</span>
        <span className="next-in">{when}</span>
      </p>
      <p className="next-topic">{topic}</p>
      <p className="next-meta">
        {s.date === today ? '' : `${dayLabel(s.date)}, `}
        {clock(s.startMin)} to {clock(s.endMin)}, {duration(s.endMin - s.startMin)}
      </p>
      <div className="next-actions">
        {onQuiz && s.kind === 'learn' ? (
          <button type="button" onClick={() => onQuiz(s.id)}>
            Done, quiz me
          </button>
        ) : (
          <button type="button" onClick={() => onMark(s.id, 'done')}>
            {state === 'overdue' ? 'Yes, done' : 'Mark done'}
          </button>
        )}
        <button type="button" className="quiet" onClick={() => onMark(s.id, 'missed')}>
          {state === 'upcoming' ? "Can't make it, move it" : 'Missed it, move it'}
        </button>
        {onFocus && state !== 'overdue' && s.date === today && focusingId !== s.id && (
          <button type="button" className="quiet" onClick={() => onFocus(s.id)}>
            Start a focus timer
          </button>
        )}
      </div>
    </div>
  )
}
