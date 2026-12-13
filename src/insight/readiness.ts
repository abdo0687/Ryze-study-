import type { Exam, StudySession, Topic } from '../scheduler'

export interface Readiness {
  /** 0 to 100: half how much of the planned study is done, half how sure the student feels. */
  percent: number
  /** 0 to 100: share of this exam's study minutes already done. */
  studiedPct: number
  /** The topic with the lowest score, to point the student at. */
  weakest: Topic | null
}

/**
 * How ready a student is for one exam. Each topic scores the share of its
 * study done (missed sessions left out) blended evenly with its confidence,
 * which quizzes keep up to date. Topics count by size and weight.
 */
export function readiness(exam: Exam, sessions: StudySession[]): Readiness {
  let total = 0
  let score = 0
  let doneMin = 0
  let allMin = 0
  let weakest: { topic: Topic; score: number } | null = null
  for (const t of exam.topics) {
    const own = sessions.filter((s) => s.examId === exam.id && s.topicId === t.id && s.kind === 'learn' && s.status !== 'missed')
    const mins = own.reduce((m, s) => m + s.endMin - s.startMin, 0)
    const done = own.filter((s) => s.status === 'done').reduce((m, s) => m + s.endMin - s.startMin, 0)
    const studied = mins > 0 ? done / mins : 0
    const topicScore = 0.5 * studied + 0.5 * ((t.confidence - 1) / 4)
    const w = t.baseMinutes * t.weight
    total += w
    score += w * topicScore
    doneMin += done
    allMin += mins
    if (!weakest || topicScore < weakest.score) weakest = { topic: t, score: topicScore }
  }
  return {
    percent: total > 0 ? Math.round((100 * score) / total) : 0,
    studiedPct: allMin > 0 ? Math.round((100 * doneMin) / allMin) : 0,
    weakest: weakest?.topic ?? null,
  }
}
