import {
  addDays,
  awakeIntervals,
  dayCapacity,
  freeIntervals,
  weekday,
  type Commitment,
  type Exam,
  type ISODate,
  type MinuteOfDay,
  type Settings,
} from '../scheduler'

export interface GlanceDay {
  date: ISODate
  /** From waking to going to sleep, the stretch the timeline draws. */
  span: [MinuteOfDay, MinuteOfDay]
  /** Classes and fixed plans, cut to the waking hours. */
  busy: { from: MinuteOfDay; to: MinuteOfDay; title: string }[]
  exam?: { course: string; startMin: MinuteOfDay }
  /** Study the day can hold under the daily limit. */
  studyMin: number
}

interface Context {
  settings: Settings
  commitments: Commitment[]
  exams: Exam[]
}

/**
 * The next seven days as the planner sees them: busy time, exams and study room.
 * With `nowMin`, today's room counts only from that minute on.
 */
export function weekGlance(today: ISODate, ctx: Context, nowMin?: MinuteOfDay): GlanceDay[] {
  const awake = awakeIntervals(ctx.settings.sleep)
  const span: [MinuteOfDay, MinuteOfDay] = [Math.min(...awake.map(([s]) => s)), Math.max(...awake.map(([, e]) => e))]
  const clip = (from: number, to: number) => ({ from: Math.max(from, span[0]), to: Math.min(to, span[1]) })

  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i)
    const day = weekday(date)
    const busy = ctx.commitments
      .filter((c) => (c.kind === 'weekly' ? c.weekday === day : c.date === date))
      .map((c) => ({ ...clip(c.startMin, c.endMin > c.startMin ? c.endMin : 24 * 60), title: c.title }))
      .filter((b) => b.to > b.from)
      .sort((a, b) => a.from - b.from)
    const exam = ctx.exams.find((e) => e.date === date)
    const afterExam = ctx.exams.some((e) => e.date === addDays(date, -1))
    const from = i === 0 && nowMin !== undefined ? { fromMin: nowMin } : {}
    const studyMin = dayCapacity(freeIntervals(date, ctx, from), ctx.settings, { afterExam })
    return { date, span, busy, ...(exam ? { exam: { course: exam.course, startMin: exam.startMin } } : {}), studyMin }
  })
}
