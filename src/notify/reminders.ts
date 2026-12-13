import { t } from '../i18n/i18n'
import type { Exam, StudySession } from '../scheduler'

export interface Reminder {
  /** Stable id, so the same reminder is never shown twice. */
  id: string
  title: string
  body: string
}

interface Input {
  sessions: StudySession[]
  exams: Exam[]
  now: { date: string; minute: number }
  /** Ids of reminders already shown. */
  sent: Set<string>
  /** How many minutes before a session to remind. */
  leadMin?: number
}

const NUDGE_FROM_MIN = 9 * 60
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

function sessionName(s: StudySession, exams: Exam[]): { name: string; course: string } {
  const exam = exams.find((e) => e.id === s.examId)
  const course = exam?.course ?? t('your exam')
  const topic = exam?.topics.find((t) => t.id === s.topicId)
  return { name: topic ? topic.name : t('Review {course}', { course }), course }
}

/** The reminders to show right now: sessions about to start, and one nudge a day for sessions never marked. */
export function dueReminders({ sessions, exams, now, sent, leadMin = 10 }: Input): Reminder[] {
  const out: Reminder[] = []
  for (const s of sessions) {
    if (s.status !== 'planned' || s.date !== now.date) continue
    const wait = s.startMin - now.minute
    const id = `start:${s.id}`
    if (wait < 0 || wait > leadMin || sent.has(id)) continue
    const { name, course } = sessionName(s, exams)
    out.push({ id, title: t('{topic} at {time}', { topic: name, time: hhmm(s.startMin) }), body: t('{course}, {n} min. Tap Done in Crunchless when you finish.', { course, n: s.endMin - s.startMin }) })
  }
  const unmarked = sessions.filter((s) => s.status === 'planned' && s.date < now.date).length
  const nudge = `nudge:${now.date}`
  if (unmarked > 0 && now.minute >= NUDGE_FROM_MIN && !sent.has(nudge)) {
    const n = unmarked === 1 ? t('1 session') : t('{n} sessions', { n: unmarked })
    out.push({
      id: nudge,
      title: t('Your plan slipped a little'),
      body: t("{n} from before today aren't marked. Open Crunchless to mark them, and it moves what's left into the days ahead.", { n }),
    })
  }
  return out
}
