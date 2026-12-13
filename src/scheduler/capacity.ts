import { addDays, daysBetween } from './dates'
import { examDemand, learnMinutes } from './demand'
import { dayCapacity, freeIntervals, type DayContext } from './supply'
import type { Exam, ISODate, MinuteOfDay, PlannerInput } from './types'

export type CapacityStatus = 'green' | 'tight' | 'overloaded'

/** Load at or under this share of capacity counts as comfortable. */
export const TIGHT_THRESHOLD = 0.85

export interface CutSuggestion {
  examId: string
  topicId: string
  /** `cut` drops the topic, `trim` shortens it by `minutesSaved`. */
  action: 'cut' | 'trim'
  minutesSaved: number
}

export interface ExamCheck {
  examId: string
  /** Study minutes needed by this exam and every earlier one. */
  demandMin: number
  /** Study minutes available from the start moment until this exam. */
  capacityMin: number
  load: number
  status: CapacityStatus
  shortfallMin: number
  cuts: CutSuggestion[]
}

/** True once the exam has begun at or before the start moment. */
export const hasStarted = (exam: Exam, from: PlannerInput['from']) =>
  exam.date < from.date || (exam.date === from.date && exam.startMin <= from.minute)

/** Orders exams by date, then start time. */
export const byStart = (a: Exam, b: Exam) =>
  a.date === b.date ? a.startMin - b.startMin : a.date < b.date ? -1 : 1

/** Study capacity of one day, optionally only up to `untilMin`. */
function capacityOn(
  date: ISODate,
  ctx: DayContext,
  from: PlannerInput['from'],
  untilMin?: MinuteOfDay,
): number {
  const free = freeIntervals(date, ctx, {
    fromMin: date === from.date ? from.minute : undefined,
    untilMin,
  })
  const afterExam = ctx.exams.some((e) => e.date === addDays(date, -1))
  return dayCapacity(free, ctx.settings, { afterExam })
}

/** Capacity from the start moment until `exam` begins. */
function capacityBefore(exam: Exam, ctx: DayContext, from: PlannerInput['from']): number {
  let total = 0
  const fullDays = daysBetween(from.date, exam.date)
  for (let i = 0; i < fullDays; i++) total += capacityOn(addDays(from.date, i), ctx, from)
  return total + capacityOn(exam.date, ctx, from, exam.startMin)
}

/**
 * Suggest the cheapest topics to drop or shorten until `shortfall` minutes
 * are freed: minor topics the student already knows go first.
 */
function suggestCuts(exams: Exam[], shortfall: number, pace = 1): CutSuggestion[] {
  const candidates = exams
    .flatMap((e) => e.topics)
    .map((t) => ({ topic: t, minutes: learnMinutes(t, pace), priority: t.weight * (6 - t.confidence) }))
    .sort(
      (a, b) =>
        a.priority - b.priority ||
        a.topic.weight - b.topic.weight ||
        a.topic.id.localeCompare(b.topic.id),
    )

  const cuts: CutSuggestion[] = []
  let left = shortfall
  for (const { topic, minutes } of candidates) {
    if (left <= 0) break
    if (minutes <= 0) continue
    const trim = Math.ceil(left / 5) * 5
    const cut: CutSuggestion =
      trim < minutes
        ? { examId: topic.examId, topicId: topic.id, action: 'trim', minutesSaved: trim }
        : { examId: topic.examId, topicId: topic.id, action: 'cut', minutesSaved: minutes }
    cuts.push(cut)
    left -= cut.minutesSaved
  }
  return cuts
}

/**
 * Earliest-deadline-first capacity check. For each upcoming exam, in date
 * order, compare the study time it and all earlier exams need with the time
 * available before it starts. If every exam passes, an EDF plan exists.
 */
export function capacityCheck(input: PlannerInput): ExamCheck[] {
  const ctx: DayContext = {
    settings: input.settings,
    commitments: input.commitments,
    exams: input.exams,
  }
  const upcoming = input.exams.filter((e) => !hasStarted(e, input.from)).sort(byStart)

  let demand = 0
  return upcoming.map((exam, k) => {
    demand += examDemand(exam, input.settings.paceFactor ?? 1).totalMin
    const capacity = capacityBefore(exam, ctx, input.from)
    const load = capacity > 0 ? demand / capacity : demand > 0 ? Infinity : 0
    const shortfall = Math.max(0, demand - capacity)
    const status: CapacityStatus =
      load > 1 ? 'overloaded' : load > TIGHT_THRESHOLD ? 'tight' : 'green'
    return {
      examId: exam.id,
      demandMin: demand,
      capacityMin: capacity,
      load,
      status,
      shortfallMin: shortfall,
      cuts: shortfall > 0 ? suggestCuts(upcoming.slice(0, k + 1), shortfall, input.settings.paceFactor ?? 1) : [],
    }
  })
}
