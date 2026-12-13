import { t } from '../i18n/i18n'
import type { Exam, ISODate, MinuteOfDay, SessionKind, SessionStatus, StudySession } from '../scheduler'
import { addDays, daysBetween } from '../scheduler/dates'
import { duration } from './format'

/** Back-to-back sessions of one topic, shown as one block in the day view. */
export interface Block {
  examId: string
  topicId: string | null
  kind: SessionKind
  status: SessionStatus
  date: ISODate
  startMin: MinuteOfDay
  endMin: MinuteOfDay
  /** Study minutes, breaks left out. */
  studyMin: number
  sessionIds: string[]
}

/** Longest gap between two sessions that still counts as the same sitting. */
const JOIN_GAP_MIN = 15

/** Groups one day's sessions (any order) into blocks for display. */
export function groupBlocks(sessions: StudySession[]): Block[] {
  const sorted = [...sessions].sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)
  const blocks: Block[] = []
  for (const s of sorted) {
    const last = blocks.at(-1)
    if (
      last &&
      last.date === s.date &&
      last.examId === s.examId &&
      last.topicId === s.topicId &&
      last.kind === s.kind &&
      last.status === s.status &&
      s.startMin - last.endMin <= JOIN_GAP_MIN
    ) {
      last.endMin = s.endMin
      last.studyMin += s.endMin - s.startMin
      last.sessionIds.push(s.id)
    } else {
      blocks.push({
        examId: s.examId,
        topicId: s.topicId,
        kind: s.kind,
        status: s.status,
        date: s.date,
        startMin: s.startMin,
        endMin: s.endMin,
        studyMin: s.endMin - s.startMin,
        sessionIds: [s.id],
      })
    }
  }
  return blocks
}

export interface NextUp {
  session: StudySession
  /** overdue: ended earlier today, not marked. now: under way. upcoming: later. */
  state: 'overdue' | 'now' | 'upcoming'
}

/** The one session the student should act on next, or null when the plan is done. */
export function nextUp(sessions: StudySession[], now: { date: ISODate; minute: MinuteOfDay }): NextUp | null {
  const open = sessions
    .filter((s) => s.status === 'planned' && s.date >= now.date)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)
  const today = open.filter((s) => s.date === now.date)
  const overdue = today.find((s) => s.endMin <= now.minute)
  if (overdue) return { session: overdue, state: 'overdue' }
  const running = today.find((s) => s.startMin <= now.minute && now.minute < s.endMin)
  if (running) return { session: running, state: 'now' }
  const next = open.find((s) => s.date > now.date || s.startMin > now.minute)
  return next ? { session: next, state: 'upcoming' } : null
}

/** Study minutes per day from `from` to `to`, both included; missed sessions don't count. */
export function dayLoads(sessions: StudySession[], from: ISODate, to: ISODate): { date: ISODate; studyMin: number }[] {
  const out: { date: ISODate; studyMin: number }[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const studyMin = sessions
      .filter((s) => s.date === d && s.status !== 'missed')
      .reduce((m, s) => m + s.endMin - s.startMin, 0)
    out.push({ date: d, studyMin })
  }
  return out
}

/** How long until a start: "in 25 min", "in 2 h 15 min", "tomorrow", "in 3 days", or "now". */
export function startsIn(date: ISODate, startMin: MinuteOfDay, now: { date: ISODate; minute: MinuteOfDay }): string {
  const days = daysBetween(now.date, date)
  if (days > 1) return t('in {n} days', { n: days })
  if (days === 1) return t('tomorrow')
  const min = startMin - now.minute
  return min <= 0 ? t('now') : t('in {time}', { time: duration(min) })
}

const dayWord = (n: number) => (n <= 0 ? t('today') : n === 1 ? t('tomorrow') : t('in {n} days', { n }))

/** One line for the top of the plan: the nearest exam, and how many more fall in the next seven days. */
export function examHeadline(exams: Exam[], today: ISODate): string {
  const coming = exams
    .filter((e) => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)
  const first = coming[0]
  if (!first) return t('No exams coming up.')
  const more = coming.slice(1).filter((e) => daysBetween(today, e.date) < 7).length
  const when = dayWord(daysBetween(today, first.date))
  return more > 0
    ? t('{course} exam {when}, and {n} more this week.', { course: first.course, when, n: more })
    : t('{course} exam {when}.', { course: first.course, when })
}

/** The next days after `today` that have study planned, with their blocks; missed sessions left out. */
export function laterDays(
  sessions: StudySession[],
  today: ISODate,
  limit: number,
): { date: ISODate; studyMin: number; blocks: Block[]; topics: Block[] }[] {
  const byDay = new Map<ISODate, StudySession[]>()
  for (const x of sessions) {
    if (x.date <= today || x.status === 'missed') continue
    byDay.set(x.date, [...(byDay.get(x.date) ?? []), x])
  }
  return [...byDay.keys()]
    .sort()
    .slice(0, limit)
    .map((date) => {
      const blocks = groupBlocks(byDay.get(date)!)
      const seen = new Set<string>()
      const topics = blocks.filter((b) => {
        const key = `${b.examId}:${b.kind}:${b.topicId}`
        return seen.has(key) ? false : (seen.add(key), true)
      })
      return { date, studyMin: blocks.reduce((m, b) => m + b.studyMin, 0), blocks, topics }
    })
}
