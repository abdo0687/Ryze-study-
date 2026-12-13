import type { Confidence, Exam, Topic } from './types'

/** Weak topics take longer, strong ones less (see the design note). */
export const CONFIDENCE_FACTOR: Record<Confidence, number> = {
  1: 1.5,
  2: 1.25,
  3: 1,
  4: 0.75,
  5: 0.5,
}

/** Share of an exam's learn minutes added as spaced review. */
export const REVIEW_SHARE = 0.2

const roundUpTo5 = (min: number) => Math.ceil(min / 5) * 5

/**
 * Minutes a topic needs, scaled by how confident the student feels and by
 * their own pace (1.3 = they usually take 30% longer than estimated).
 */
export function learnMinutes(topic: Topic, pace = 1): number {
  return roundUpTo5(topic.baseMinutes * CONFIDENCE_FACTOR[topic.confidence] * pace)
}

export interface ExamDemand {
  examId: string
  learnMin: number
  reviewMin: number
  totalMin: number
}

/** Total study minutes an exam needs: learning plus spaced review. */
export function examDemand(exam: Exam, pace = 1): ExamDemand {
  const learnMin = exam.topics.reduce((sum, t) => sum + learnMinutes(t, pace), 0)
  const reviewMin = roundUpTo5(learnMin * REVIEW_SHARE)
  return { examId: exam.id, learnMin, reviewMin, totalMin: learnMin + reviewMin }
}
