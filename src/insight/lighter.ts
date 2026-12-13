import type { StudySession } from '../scheduler'

/** How many missed sessions in a row bring the offer of a lighter plan. */
export const MISSED_IN_A_ROW = 2

export interface LighterOffer {
  /** Sessions missed in a row, up to the latest one marked. */
  missed: number
  /** The latest missed session, so an answer covers this run and no later one. */
  lastMissedId: string
}

/**
 * Offer a lighter plan when the student's latest marked sessions were all
 * missed. `answeredFor` is the last missed session they already said yes or
 * not now about, so the same run never asks twice.
 */
export function lighterOffer(sessions: StudySession[], answeredFor: string | null): LighterOffer | null {
  const marked = sessions
    .filter((s) => s.status !== 'planned')
    .sort((a, b) => (a.date === b.date ? a.startMin - b.startMin : a.date < b.date ? -1 : 1))
  let missed = 0
  for (let i = marked.length - 1; i >= 0 && marked[i].status === 'missed'; i--) missed++
  if (missed < MISSED_IN_A_ROW) return null
  const lastMissedId = marked[marked.length - 1].id
  return lastMissedId === answeredFor ? null : { missed, lastMissedId }
}

/** A quarter off the daily study limit, in quarter hours, and never under an hour. */
export function lighterCap(capMin: number): number {
  return Math.max(60, Math.round((capMin * 0.75) / 15) * 15)
}
