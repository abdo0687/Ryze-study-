import { addDays } from '../scheduler/dates'
import type { Exam, MinuteOfDay, Settings, Topic } from '../scheduler'

/** From this time on the evening before an exam, the plan switches to night-before mode. */
export const EVENING_FROM: MinuteOfDay = 18 * 60
/** How long before the sleep window the plan says it's time to sleep. */
const WIND_DOWN = 15

export type NightMode =
  | {
      kind: 'night-before'
      exam: Exam
      /** `review`: only mistakes and weak topics. `sleep`: stop and rest. */
      phase: 'review' | 'sleep'
      /** Up to three topics to look over, weakest and most important first. */
      weakest: Topic[]
      /** Questions in the mistake deck for this exam. */
      mistakes: number
      sleepAt: MinuteOfDay
    }
  | { kind: 'exam-day'; exam: Exam; minutesLeft: number }

const weakestFirst = (a: Topic, b: Topic) =>
  a.confidence - b.confidence || b.weight - a.weight || a.name.localeCompare(b.name)

/**
 * The evening before an exam: no new material, just the mistakes and the
 * weakest topics, then a nudge to sleep. On exam day, until it starts: a calm
 * countdown with a breathing exercise. Off at every other time.
 */
export function nightMode(
  exams: Exam[],
  mistakes: { examId: string }[],
  settings: Settings,
  now: { date: string; minute: MinuteOfDay },
): NightMode | null {
  const tomorrow = addDays(now.date, 1)
  const exam = exams
    .filter((e) => e.date === tomorrow || (e.date === now.date && now.minute < e.startMin))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)[0]
  if (!exam) return null

  const { startMin: sleep, endMin: wake } = settings.sleep
  const crossesMidnight = sleep > wake
  const windDown = sleep - WIND_DOWN
  const nightBefore = (phase: 'review' | 'sleep'): NightMode => ({
    kind: 'night-before',
    exam,
    phase,
    weakest: exam.topics.filter((t) => t.confidence <= 3).sort(weakestFirst).slice(0, 3),
    mistakes: mistakes.filter((m) => m.examId === exam.id).length,
    sleepAt: sleep,
  })

  if (exam.date === tomorrow) {
    if (now.minute < EVENING_FROM) return null
    return nightBefore(crossesMidnight && now.minute >= windDown ? 'sleep' : 'review')
  }
  // Exam today: still the night before until wake-up time.
  const stillNight = crossesMidnight ? now.minute < wake : now.minute >= windDown && now.minute < wake
  if (stillNight) return nightBefore('sleep')
  return { kind: 'exam-day', exam, minutesLeft: exam.startMin - now.minute }
}
