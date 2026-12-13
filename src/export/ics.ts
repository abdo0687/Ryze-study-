import type { Exam, ISODate, MinuteOfDay, StudySession } from '../scheduler'
import { addDays } from '../scheduler/dates'

const pad = (n: number) => String(n).padStart(2, '0')

/** Local "floating" time: calendars show it at that clock time wherever the student is. */
function stamp(date: ISODate, minute: MinuteOfDay): string {
  const day = addDays(date, Math.floor(minute / 1440))
  const m = ((minute % 1440) + 1440) % 1440
  return `${day.replaceAll('-', '')}T${pad(Math.floor(m / 60))}${pad(m % 60)}00`
}

const utcStamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`

const escape = (text: string) => text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** Lines over 75 characters continue on the next line after a space, as the format asks. */
function fold(line: string): string {
  const parts: string[] = []
  for (let i = 0; i < line.length; i += 74) parts.push((i === 0 ? '' : ' ') + line.slice(i, i + 74))
  return parts.join('\r\n')
}

/** The plan from `today` on as an iCalendar file: every open study session and every coming exam. */
export function planToIcs(exams: Exam[], sessions: StudySession[], today: ISODate, now: Date): string {
  const course = (id: string) => exams.find((e) => e.id === id)?.course ?? 'Exam'
  const topic = (s: StudySession) => exams.find((e) => e.id === s.examId)?.topics.find((t) => t.id === s.topicId)?.name ?? 'Topic'
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Crunchless//Study plan//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Crunchless study plan']
  const event = (uid: string, date: ISODate, start: MinuteOfDay, end: MinuteOfDay, summary: string) =>
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}@crunchless`,
      `DTSTAMP:${utcStamp(now)}`,
      `DTSTART:${stamp(date, start)}`,
      `DTEND:${stamp(date, end)}`,
      `SUMMARY:${escape(summary)}`,
      'END:VEVENT',
    )
  for (const s of [...sessions].sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)) {
    if (s.status !== 'planned' || s.date < today) continue
    const summary = s.kind === 'review' ? `Review ${course(s.examId)}` : `Study ${topic(s)} (${course(s.examId)})`
    event(s.id, s.date, s.startMin, s.endMin, summary)
  }
  for (const e of exams) {
    if (e.date < today) continue
    event(`exam-${e.id}`, e.date, e.startMin, e.startMin + e.durationMin, `Exam: ${e.course}`)
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}
