/** How a finished session felt against its plan. */
export type PaceAnswer = 'shorter' | 'right' | 'longer'

/** Time actually needed per planned minute, for each answer. */
export const PACE_RATIO: Record<PaceAnswer, number> = {
  shorter: 0.75,
  right: 1,
  longer: 1.35,
}

const RECENT = 8
/** Until this many answers, the missing ones count as "about right". */
const SETTLE = 3
const MIN_FACTOR = 0.7
const MAX_FACTOR = 1.6

/**
 * The student's own pace: the mean of their last few answers, eased in over
 * the first three, kept within sensible limits and rounded to 5%, so one odd
 * day can't wreck the plan.
 */
export function paceFactorFrom(log: number[]): number {
  const recent = log.slice(-RECENT)
  if (recent.length === 0) return 1
  const padding = Math.max(0, SETTLE - recent.length)
  const mean = (recent.reduce((a, b) => a + b, 0) + padding) / (recent.length + padding)
  const clamped = Math.min(MAX_FACTOR, Math.max(MIN_FACTOR, mean))
  return Math.round(clamped * 20) / 20
}

export interface PaceNote {
  kind: 'slower' | 'faster'
  factor: number
}

/** A line worth showing only once the pace is clearly off the estimate. */
export function paceNote(factor: number): PaceNote | null {
  if (Math.abs(factor - 1) < 0.1) return null
  return { kind: factor > 1 ? 'slower' : 'faster', factor }
}
