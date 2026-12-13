import { sameExam } from '../ai/snap'
import { readiness } from '../insight/readiness'
import type { Exam, StudySession } from '../scheduler'

/**
 * What a student shares with a friend: upcoming exams, their topics and how
 * ready they are. It travels inside the link itself (after the #, which
 * browsers never send to a server), so there is no account and no database.
 */
export interface SharedExam {
  course: string
  date: string
  startMin: number
  durationMin: number
  /** 0 to 100. */
  readiness: number
  topics: { name: string; baseMinutes: number }[]
}

export interface ShareCard {
  v: 1
  /** A nickname the student chose, or empty. */
  name: string
  exams: SharedExam[]
}

const MAX_NAME = 40
const MAX_EXAMS = 12
const MAX_TOPICS = 25
const MAX_TEXT = 120
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

export function makeShareCard(name: string, exams: Exam[], sessions: StudySession[], today: string): ShareCard {
  return {
    v: 1,
    name: name.trim().slice(0, MAX_NAME),
    exams: exams
      .filter((e) => e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, MAX_EXAMS)
      .map((e) => ({
        course: e.course,
        date: e.date,
        startMin: e.startMin,
        durationMin: e.durationMin,
        readiness: readiness(e, sessions).percent,
        topics: e.topics.slice(0, MAX_TOPICS).map((t) => ({ name: t.name, baseMinutes: t.baseMinutes })),
      })),
  }
}

const toBase64Url = (bytes: Uint8Array) => {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const fromBase64Url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

export const encodeShare = (card: ShareCard): string => toBase64Url(new TextEncoder().encode(JSON.stringify(card)))

const text = (v: unknown, max = MAX_TEXT) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const int = (v: unknown, lo: number, hi: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : fallback

/** Read a link's card, keeping only well-formed parts. A link is anyone's text, so nothing in it is trusted as is. */
export function decodeShare(encoded: string): ShareCard | null {
  let raw: unknown
  try {
    raw = JSON.parse(new TextDecoder().decode(fromBase64Url(encoded)))
  } catch {
    return null
  }
  if (typeof raw !== 'object' || raw === null || (raw as { v?: unknown }).v !== 1) return null
  const r = raw as { name?: unknown; exams?: unknown }
  const exams: SharedExam[] = []
  for (const e of Array.isArray(r.exams) ? r.exams.slice(0, MAX_EXAMS) : []) {
    if (typeof e !== 'object' || e === null) continue
    const x = e as Record<string, unknown>
    const course = text(x.course)
    const date = text(x.date, 10)
    if (!course || !ISO_DAY.test(date)) continue
    const topics = (Array.isArray(x.topics) ? x.topics.slice(0, MAX_TOPICS) : [])
      .map((t) => ({ name: text((t as { name?: unknown })?.name), baseMinutes: int((t as { baseMinutes?: unknown })?.baseMinutes, 15, 600, 60) }))
      .filter((t) => t.name)
    exams.push({
      course,
      date,
      startMin: int(x.startMin, 0, 1439, 540),
      durationMin: int(x.durationMin, 15, 600, 120),
      readiness: int(x.readiness, 0, 100, 0),
      topics,
    })
  }
  return { v: 1, name: text(r.name, MAX_NAME), exams }
}

export function readShareFromHash(hash: string): ShareCard | null {
  const m = /^#share=([A-Za-z0-9_-]+)$/.exec(hash)
  return m ? decodeShare(m[1]) : null
}

export const shareLink = (origin: string, card: ShareCard) => `${origin}/#share=${encodeShare(card)}`

export interface CompareRow {
  course: string
  date: string
  mine: number | null
  theirs: number | null
  /** Their exam, when it isn't in my plan yet. */
  theirsExam: SharedExam | null
}

/** Exams side by side: the ones we share first, then theirs I don't have, then mine they don't have. */
export function compareCards(mine: ShareCard, theirs: ShareCard): CompareRow[] {
  const both: CompareRow[] = []
  const onlyTheirs: CompareRow[] = []
  const used = new Set<number>()
  for (const t of theirs.exams) {
    const i = mine.exams.findIndex((m, k) => !used.has(k) && sameExam(m, t))
    if (i >= 0) {
      used.add(i)
      both.push({ course: mine.exams[i].course, date: t.date, mine: mine.exams[i].readiness, theirs: t.readiness, theirsExam: null })
    } else {
      onlyTheirs.push({ course: t.course, date: t.date, mine: null, theirs: t.readiness, theirsExam: t })
    }
  }
  const onlyMine = mine.exams
    .filter((_, k) => !used.has(k))
    .map((m) => ({ course: m.course, date: m.date, mine: m.readiness, theirs: null, theirsExam: null }))
  return [...both, ...onlyTheirs, ...onlyMine]
}

/** A friend's exam added to my plan. Their confidence isn't shared, so every topic starts in the middle. */
export function sharedExamToExam(s: SharedExam, newId: () => string): Exam {
  const id = newId()
  return {
    id,
    course: s.course,
    date: s.date,
    startMin: s.startMin,
    durationMin: s.durationMin,
    topics: s.topics.map((t) => ({ id: newId(), examId: id, name: t.name, baseMinutes: t.baseMinutes, confidence: 3, weight: 2 })),
  }
}
