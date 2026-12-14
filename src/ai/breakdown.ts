import { t } from '../i18n/i18n'
import type { Topic } from '../scheduler'
import { aiTimeout } from './timeout'

/** One topic as the AI suggests it, before the student edits it. */
export interface SuggestedTopic {
  name: string
  minutes: number
}

export const MIN_SYLLABUS_CHARS = 20
export const MAX_SYLLABUS_CHARS = 8000
const MAX_TOPICS = 15
const MAX_NAME = 80

const round5 = (n: number) => Math.round(n / 5) * 5

/**
 * Turn whatever the AI sent back into a clean topic list. The model's output
 * is never trusted: anything that is not a named topic with a number of
 * minutes is dropped, and minutes are kept to a sane range.
 */
export function parseBreakdown(raw: unknown): SuggestedTopic[] {
  let value = raw
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return []
    }
  }
  const list = (value as { topics?: unknown } | null)?.topics
  if (!Array.isArray(list)) return []

  const seen = new Set<string>()
  const out: SuggestedTopic[] = []
  for (const item of list) {
    if (typeof item !== 'object' || item === null) continue
    const { name, minutes } = item as { name?: unknown; minutes?: unknown }
    if (typeof name !== 'string' || typeof minutes !== 'number' || !Number.isFinite(minutes)) continue
    const clean = name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME)
    const key = clean.toLowerCase()
    if (clean === '' || seen.has(key)) continue
    seen.add(key)
    out.push({ name: clean, minutes: Math.min(300, Math.max(10, round5(minutes))) })
    if (out.length === MAX_TOPICS) break
  }
  return out
}

/** Suggested topics as editable topics: middle confidence, normal weight. */
export function toTopics(items: SuggestedTopic[], examId: string, newId: () => string): Topic[] {
  return items.map(({ name, minutes }) => ({
    id: newId(),
    examId,
    name,
    baseMinutes: minutes,
    confidence: 3,
    weight: 2,
  }))
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

const FAILED = 'The AI could not split this syllabus just now. You can add the topics by hand.'

/** Ask the server to split a syllabus into topics. Throws a message fit to show. */
export async function requestBreakdown(course: string, syllabus: string, fetchFn: Fetch = fetch): Promise<SuggestedTopic[]> {
  const text = syllabus.trim()
  if (text.length < MIN_SYLLABUS_CHARS) throw new Error(t('Paste a bit more of the syllabus, such as the chapter list.'))
  if (text.length > MAX_SYLLABUS_CHARS)
    throw new Error(t('That syllabus is too long. Paste up to {n} characters, such as just the chapter list.', { n: MAX_SYLLABUS_CHARS }))

  let res: Response
  try {
    res = await fetchFn('/api/breakdown', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: aiTimeout(),
      body: JSON.stringify({ course: course.trim(), syllabus: text }),
    })
  } catch {
    throw new Error(t(FAILED))
  }
  if (!res.ok) throw new Error(t(FAILED))
  const body = (await res.json().catch(() => null)) as { response?: unknown } | null
  const topics = parseBreakdown(body?.response)
  if (topics.length === 0) throw new Error(t('The AI found no topics in that text. Try pasting the chapter or lecture list.'))
  return topics
}
