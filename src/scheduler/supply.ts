import { addDays, weekday } from './dates'
import type { Commitment, Exam, ISODate, MinuteOfDay, Settings } from './types'

/** A half-open stretch of the day, [start, end) in minutes. */
export type Interval = [MinuteOfDay, MinuteOfDay]

const DAY_END = 1440

/** Remove `cut` from every interval in `from`. */
function subtract(from: Interval[], cut: Interval): Interval[] {
  const [cs, ce] = cut
  if (ce <= cs) return from
  return from.flatMap(([s, e]): Interval[] => {
    if (ce <= s || cs >= e) return [[s, e]]
    const parts: Interval[] = []
    if (cs > s) parts.push([s, cs])
    if (ce < e) parts.push([ce, e])
    return parts
  })
}

/** The awake part of a day, given a sleep window that may cross midnight. */
export function awakeIntervals(sleep: Settings['sleep']): Interval[] {
  const { startMin, endMin } = sleep
  if (startMin > endMin) return [[endMin, startMin]] // e.g. 23:30 to 07:30
  return subtract([[0, DAY_END]], [startMin, endMin])
}

export interface DayContext {
  settings: Settings
  commitments: Commitment[]
  exams: Exam[]
}

/**
 * Free stretches of a day: awake time minus commitments, minus exams and
 * the buffer before them, limited to [fromMin, untilMin).
 */
export function freeIntervals(
  date: ISODate,
  ctx: DayContext,
  limits: { fromMin?: MinuteOfDay; untilMin?: MinuteOfDay } = {},
): Interval[] {
  let free = awakeIntervals(ctx.settings.sleep)
  const day = weekday(date)
  const yesterday = addDays(date, -1)
  const prevDay = (day + 6) % 7

  for (const c of ctx.commitments) {
    const today = c.kind === 'weekly' ? c.weekday === day : c.date === date
    if (c.endMin > c.startMin) {
      if (today) free = subtract(free, [c.startMin, c.endMin])
      continue
    }
    // Runs past midnight: the evening part today, the rest tomorrow morning.
    const startedYesterday = c.kind === 'weekly' ? c.weekday === prevDay : c.date === yesterday
    if (today) free = subtract(free, [c.startMin, DAY_END])
    if (startedYesterday) free = subtract(free, [0, c.endMin])
  }
  for (const exam of ctx.exams) {
    if (exam.date !== date) continue
    free = subtract(free, [
      exam.startMin - ctx.settings.preExamBufferMin,
      exam.startMin + exam.durationMin,
    ])
  }
  if (limits.fromMin !== undefined) free = subtract(free, [0, limits.fromMin])
  if (limits.untilMin !== undefined) free = subtract(free, [limits.untilMin, DAY_END])
  return free
}

/**
 * Split a free stretch into study sessions: full sessions with a break after
 * each, plus one shorter session if the leftover is still worth it.
 */
export function packInterval(lengthMin: number, settings: Settings): number[] {
  const { sessionMin, breakMin, minSessionMin } = settings
  const sessions: number[] = []
  let left = lengthMin
  while (left >= minSessionMin) {
    const session = Math.min(sessionMin, left)
    sessions.push(session)
    left -= session + breakMin
  }
  return sessions
}

/** The day's cap in minutes, lighter on the day after an exam. */
export function dayCap(settings: Settings, afterExam = false): number {
  return Math.floor(afterExam ? settings.dailyCapMin * settings.afterExamFactor : settings.dailyCapMin)
}

/**
 * Where the study sessions of a day go: each free stretch packed with
 * sessions and breaks, in time order, until `capMin` minutes are used.
 * The last slot is shortened to the cap if it stays long enough.
 */
export function sessionSlots(free: Interval[], settings: Settings, capMin: number): Interval[] {
  const slots: Interval[] = []
  let left = capMin
  for (const [s, e] of free) {
    let at = s
    for (const length of packInterval(e - s, settings)) {
      const use = Math.min(length, left)
      if (use < settings.minSessionMin) return slots
      slots.push([at, at + use])
      left -= use
      at += length + settings.breakMin
    }
  }
  return slots
}

/** Study minutes a day can hold: the total length of its session slots. */
export function dayCapacity(
  free: Interval[],
  settings: Settings,
  opts: { afterExam?: boolean } = {},
): number {
  return sessionSlots(free, settings, dayCap(settings, opts.afterExam))
    .reduce((sum, [s, e]) => sum + e - s, 0)
}
