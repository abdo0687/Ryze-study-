import { t } from '../i18n/i18n'
import type { Exam, ISODate, MinuteOfDay, WeeklyCommitment } from '../scheduler'
import { aiTimeout } from './timeout'

/** An exam as read from a photo or PDF, before the student checks it. */
export interface SnapExam {
  course: string
  date: ISODate
  startMin: MinuteOfDay
  durationMin: number
  topics: string[]
}

/** One weekly class on one weekday (0 = Sunday), as read from a timetable. */
export interface SnapClass {
  title: string
  weekday: number
  startMin: MinuteOfDay
  endMin: MinuteOfDay
}

export interface SnapResult {
  exams: SnapExam[]
  classes: SnapClass[]
}

const NOTHING: SnapResult = { exams: [], classes: [] }
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const MAX_ITEMS = 20
const MAX_TOPICS = 15

const clean = (v: unknown, max = 80) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '')

/** `HH:MM` as minutes after midnight, or null when it is not a real time. */
function minutes(v: unknown): MinuteOfDay | null {
  const m = typeof v === 'string' ? /^(\d{1,2}):(\d{2})$/.exec(v.trim()) : null
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  return h < 24 && min < 60 ? h * 60 + min : null
}

/** A real calendar date in `YYYY-MM-DD` form. */
function realDate(v: unknown): ISODate | null {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null
  const d = new Date(`${v}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v ? v : null
}

/**
 * Turn whatever the AI read from a photo or PDF into exams and classes the
 * student can check. Nothing the model says is trusted: exams need a course
 * and a real date from today on, classes need a weekday and a start before
 * their end, and everything else is dropped.
 */
export function parseSnap(raw: unknown, today: ISODate): SnapResult {
  let value = raw
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return NOTHING
    }
  }
  if (typeof value !== 'object' || value === null) return NOTHING
  const { exams, classes } = value as { exams?: unknown; classes?: unknown }

  const outExams: SnapExam[] = []
  for (const e of Array.isArray(exams) ? exams.slice(0, MAX_ITEMS) : []) {
    const course = clean(e?.course, 120)
    const date = realDate(e?.date)
    if (!course || !date || date < today) continue
    const len = typeof e?.minutes === 'number' && e.minutes >= 15 && e.minutes <= 600 ? Math.round(e.minutes) : 120
    const seen = new Set<string>()
    const topics: string[] = []
    for (const t of Array.isArray(e?.topics) ? e.topics : []) {
      const name = clean(t)
      if (!name || seen.has(name.toLowerCase())) continue
      seen.add(name.toLowerCase())
      topics.push(name)
      if (topics.length === MAX_TOPICS) break
    }
    outExams.push({ course, date, startMin: minutes(e?.start) ?? 9 * 60, durationMin: len, topics })
  }

  const outClasses: SnapClass[] = []
  for (const c of Array.isArray(classes) ? classes.slice(0, MAX_ITEMS) : []) {
    const title = clean(c?.title)
    const startMin = minutes(c?.start)
    const endMin = minutes(c?.end)
    if (!title || startMin === null || endMin === null || endMin <= startMin) continue
    const days = new Set<number>()
    for (const d of Array.isArray(c?.days) ? c.days : []) {
      const i = DAYS.indexOf(clean(d).toLowerCase().slice(0, 3))
      if (i >= 0) days.add(i)
    }
    for (const weekday of [...days].sort()) outClasses.push({ title, weekday, startMin, endMin })
  }
  return { exams: outExams, classes: outClasses }
}

/** Checked items as planner data: topics start at middle confidence and an hour of study. */
export function snapToPlan(result: SnapResult, newId: () => string): { exams: Exam[]; commitments: WeeklyCommitment[] } {
  const exams = result.exams.map((e) => {
    const id = newId()
    return {
      id,
      course: e.course,
      date: e.date,
      startMin: e.startMin,
      durationMin: e.durationMin,
      topics: e.topics.map((name) => ({ id: newId(), examId: id, name, baseMinutes: 60, confidence: 3 as const, weight: 2 as const })),
    }
  })
  const commitments = result.classes.map((c) => ({ id: newId(), kind: 'weekly' as const, title: c.title, weekday: c.weekday, startMin: c.startMin, endMin: c.endMin }))
  return { exams, commitments }
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>
export type SnapUpload = { image: string } | { pdf: string }

const FAILED = 'The AI could not read that file just now. You can add exams and classes by hand.'

/** Send a photo (as a data URL) or a PDF (as base64) to be read. Throws a message fit to show. */
export async function requestSnap(upload: SnapUpload, today: ISODate, fetchFn: Fetch = fetch): Promise<SnapResult> {
  let res: Response
  try {
    res = await fetchFn('/api/snap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: aiTimeout(),
      body: JSON.stringify({ ...upload, today }),
    })
  } catch {
    throw new Error(t(FAILED))
  }
  if (res.status === 413) throw new Error(t('That file is too large. Try a photo of one page, or a smaller PDF.'))
  if (!res.ok) throw new Error(t(FAILED))
  const body = (await res.json().catch(() => null)) as { response?: unknown } | null
  const result = parseSnap(body?.response, today)
  if (result.exams.length === 0 && result.classes.length === 0)
    throw new Error(t("I couldn't find exam dates or classes in that file. Try a clearer photo of the schedule."))
  return result
}

/** Shrink a photo to at most 1600 px on its long side, as JPEG, so it uploads quickly. Browser only. */
export async function photoToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85)
}

/** A file's bytes as base64. Browser only. */
export async function fileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** True when two exams are on the same day and one course name holds the other, so "CHEM 101 General Chemistry" matches "General Chemistry". */
export function sameExam(a: { course: string; date: string }, b: { course: string; date: string }): boolean {
  if (a.date !== b.date) return false
  const x = squash(a.course)
  const y = squash(b.course)
  return x.length > 0 && y.length > 0 && (x.includes(y) || y.includes(x))
}
