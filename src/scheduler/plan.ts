import { byStart, hasStarted } from './capacity'
import { addDays, daysBetween } from './dates'
import { examDemand, learnMinutes } from './demand'
import { dayCap, freeIntervals, sessionSlots, type DayContext } from './supply'
import type {
  Exam,
  ISODate,
  MinuteOfDay,
  PlannerInput,
  SessionKind,
  StudySession,
  Topic,
} from './types'

/** A piece of study still to be placed. */
export interface StudyUnit {
  examId: string
  /** `null` for review, which covers the whole exam. */
  topicId: string | null
  kind: SessionKind
  minutes: number
  /** Review only: the first day it may be placed (spaced review). */
  earliestDate?: ISODate
}

export interface PlanResult {
  /** Planned sessions in time order. */
  sessions: StudySession[]
  /** What could not fit before its exam. Empty when the plan is complete. */
  unscheduled: StudyUnit[]
}

/** Spaced review: days before the exam each review block is placed. */
export const REVIEW_DAYS_BEFORE = [3, 1] as const

/** No piece of study is shorter than this, unless it is all that is left of it. */
export const MIN_PIECE = 10

/** Slack an exam keeps in hand for minutes lost at the edges of slots. */
const SPARE_MARGIN = 2 * MIN_PIECE

interface Slot {
  date: ISODate
  startMin: MinuteOfDay
  endMin: MinuteOfDay
}

interface ExamWork {
  exam: Exam
  /** Learn units, weakest topic first. */
  learn: (StudyUnit & { topic: Topic })[]
  review: StudyUnit[]
  /**
   * Capacity left on the days before this exam's day, from slot i on.
   * Slack is measured against it, so learning aims to be done by the eve of
   * the exam and the exam-day morning stays for review and catch-up.
   */
  capLeft: number[]
}

const roundUpTo5 = (min: number) => Math.ceil(min / 5) * 5

/** Weakest first: lowest confidence, then highest weight, then id. */
const weakestFirst = (a: Topic, b: Topic) =>
  a.confidence - b.confidence || b.weight - a.weight || a.id.localeCompare(b.id)

const slotBefore = (slot: Slot, exam: Exam) =>
  slot.date < exam.date || (slot.date === exam.date && slot.endMin <= exam.startMin)

/**
 * Every study slot from the start moment until the last exam, in time order.
 * Time already marked done or missed stays blocked, and minutes done on a
 * day count against that day's cap.
 */
function allSlots(input: PlannerInput, lastDate: ISODate, history: StudySession[]): Slot[] {
  const ctx: DayContext = {
    ...input,
    commitments: [
      ...input.commitments,
      ...history.map((s) => ({
        id: `history:${s.id}`,
        kind: 'once' as const,
        title: s.id,
        date: s.date,
        startMin: s.startMin,
        endMin: s.endMin,
      })),
    ],
  }
  const slots: Slot[] = []
  const days = daysBetween(input.from.date, lastDate)
  for (let i = 0; i <= days; i++) {
    const date = addDays(input.from.date, i)
    const free = freeIntervals(date, ctx, {
      fromMin: date === input.from.date ? input.from.minute : undefined,
    })
    const afterExam = input.exams.some((e) => e.date === addDays(date, -1))
    const doneToday = history
      .filter((s) => s.status === 'done' && s.date === date)
      .reduce((sum, s) => sum + s.endMin - s.startMin, 0)
    const cap = Math.max(0, dayCap(input.settings, afterExam) - doneToday)
    for (const [startMin, endMin] of sessionSlots(free, input.settings, cap))
      slots.push({ date, startMin, endMin })
  }
  return slots
}

/** Split an exam's work into learn and review units, minus what is done. */
function examWork(exam: Exam, input: PlannerInput, done: StudySession[], slots: Slot[]): ExamWork {
  const doneFor = (pred: (s: StudySession) => boolean) =>
    done.filter((s) => s.status === 'done' && s.examId === exam.id && pred(s))
      .reduce((sum, s) => sum + s.endMin - s.startMin, 0)

  const learn = [...exam.topics].sort(weakestFirst).map((topic) => ({
    examId: exam.id,
    topicId: topic.id,
    kind: 'learn' as const,
    minutes: Math.max(0, learnMinutes(topic, input.settings.paceFactor ?? 1) - doneFor((s) => s.kind === 'learn' && s.topicId === topic.id)),
    topic,
  }))

  // Review is split over the spaced days; done review counts against the first block.
  const reviewMin = examDemand(exam, input.settings.paceFactor ?? 1).reviewMin
  const first = roundUpTo5(reviewMin / REVIEW_DAYS_BEFORE.length)
  const blocks = [first, reviewMin - first]
  let reviewDone = doneFor((s) => s.kind === 'review')
  const review = REVIEW_DAYS_BEFORE.map((daysBefore, i) => {
    const take = Math.min(blocks[i], reviewDone)
    reviewDone -= take
    const target = addDays(exam.date, -daysBefore)
    return {
      examId: exam.id,
      topicId: null,
      kind: 'review' as const,
      minutes: blocks[i] - take,
      earliestDate: target < input.from.date ? input.from.date : target,
    }
  })

  const capLeft = new Array<number>(slots.length + 1).fill(0)
  for (let i = slots.length - 1; i >= 0; i--) {
    const s = slots[i]
    capLeft[i] = capLeft[i + 1] + (s.date < exam.date ? s.endMin - s.startMin : 0)
  }
  return { exam, learn, review, capLeft }
}

const remaining = (w: ExamWork) =>
  w.learn.reduce((sum, u) => sum + u.minutes, 0) + w.review.reduce((sum, u) => sum + u.minutes, 0)

/**
 * The unit to study next for an exam on `date`: the weakest topic still to
 * learn, then, once everything is learned, review whose day has come.
 */
function nextUnit(w: ExamWork, date: ISODate): StudyUnit | undefined {
  return (
    w.learn.find((u) => u.minutes > 0) ??
    w.review.find((u) => u.minutes > 0 && u.earliestDate! <= date)
  )
}

/**
 * How much of a piece of work to place in the room left in a slot, or 0 to
 * skip it. No piece is shorter than MIN_PIECE unless it finishes the work,
 * and a piece never leaves a tail shorter than MIN_PIECE for later.
 */
function pieceLength(minutes: number, room: number): number {
  let length = Math.min(minutes, room)
  if (minutes > room && minutes - room < MIN_PIECE) length = minutes - MIN_PIECE
  return length < MIN_PIECE && length < minutes ? 0 : length
}

/**
 * Capacity left before an exam minus the work it can still hope to get done.
 * Work for nearer exams comes off the top first, so an exam that cannot fit
 * whatever happens only counts what is left over: its deficit is not allowed
 * to look more urgent than a nearer exam that can still be saved.
 * `work` is in exam order.
 */
function slack(work: ExamWork[], w: ExamWork, i: number): number {
  let nearer = 0
  for (const other of work) {
    if (other === w) break
    nearer += remaining(other)
  }
  const canFit = Math.max(0, w.capLeft[i] - nearer)
  return w.capLeft[i] - Math.min(remaining(w), canFit)
}

/**
 * Build a day-by-day plan. Each slot goes to the exam with the least slack
 * (capacity left before it minus work left for it), so a later, heavier exam
 * is not starved by a nearer one. Within an exam, the weakest topic first.
 * `history` holds sessions already marked done or missed: done minutes are
 * not planned again, and the time of both stays blocked.
 */
export function generatePlan(input: PlannerInput, history: StudySession[] = []): PlanResult {
  const done = history.filter((s) => s.status === 'done')
  const upcoming = input.exams.filter((e) => !hasStarted(e, input.from)).sort(byStart)
  if (upcoming.length === 0) return { sessions: [], unscheduled: [] }

  const slots = allSlots(input, upcoming[upcoming.length - 1].date, history)
  const work = upcoming.map((e) => examWork(e, input, done, slots))
  const sessions: StudySession[] = []

  slots.forEach((slot, i) => {
    // The slot goes to one exam; it only switches if that exam runs out of work.
    // An exam that cannot spare this slot (with a little room for the odd
    // minutes lost between pieces) gets it first, nearest exam first.
    const length = slot.endMin - slot.startMin
    const mustHave = (w: ExamWork) => remaining(w) > 0 && slack(work, w, i) - length < SPARE_MARGIN
    const order = work
      .filter((w) => slotBefore(slot, w.exam))
      .sort(
        (a, b) =>
          Number(mustHave(b)) - Number(mustHave(a)) ||
          (mustHave(a) ? byStart(a.exam, b.exam) : slack(work, a, i) - slack(work, b, i)) ||
          byStart(a.exam, b.exam) ||
          a.exam.id.localeCompare(b.exam.id),
      )
    let at = slot.startMin
    while (at < slot.endMin) {
      const room = slot.endMin - at
      // The first exam in line with work that fits the room left; if none, the slot ends here.
      const pick = order
        .map((w) => nextUnit(w, slot.date))
        .map((unit) => ({ unit, length: unit ? pieceLength(unit.minutes, room) : 0 }))
        .find((p) => p.length > 0)
      if (!pick) break
      const { unit, length } = pick as { unit: StudyUnit; length: number }
      const last = sessions[sessions.length - 1]
      const continues =
        last !== undefined &&
        last.date === slot.date &&
        last.endMin === at &&
        last.examId === unit.examId &&
        last.kind === unit.kind &&
        last.topicId === unit.topicId
      unit.minutes -= length
      at += length
      if (continues) {
        last.endMin = at
        continue
      }
      sessions.push({
        id: `${unit.examId}:${unit.topicId ?? 'review'}:${slot.date}:${at - length}`,
        examId: unit.examId,
        topicId: unit.topicId,
        kind: unit.kind,
        date: slot.date,
        startMin: at - length,
        endMin: at,
        status: 'planned',
      })
    }
  })

  const unscheduled = work.flatMap((w) =>
    [...w.learn, ...w.review]
      .filter((u) => u.minutes > 0)
      .map(({ examId, topicId, kind, minutes }) => ({ examId, topicId, kind, minutes })),
  )
  return { sessions, unscheduled }
}

const byTime = (a: StudySession, b: StudySession) =>
  a.date === b.date ? a.startMin - b.startMin : a.date < b.date ? -1 : 1

/**
 * One-tap replan: keep every session marked done or missed, drop the rest of
 * the old plan, and plan the remaining work again from `input.from`. Missed
 * work goes back into the pool; nothing breaks the daily cap.
 */
export function replan(input: PlannerInput, current: StudySession[]): PlanResult {
  const history = current.filter((s) => s.status !== 'planned')
  const fresh = generatePlan(input, history)
  return { sessions: [...history, ...fresh.sessions].sort(byTime), unscheduled: fresh.unscheduled }
}
