import {
  CONFIDENCE_FACTOR,
  DEFAULT_SETTINGS,
  learnMinutes,
  replan,
  type Commitment,
  type Confidence,
  type CutSuggestion,
  type Exam,
  type ISODate,
  type MinuteOfDay,
  type PlannerInput,
  type Settings,
  type StudySession,
  type StudyUnit,
} from '../scheduler'
import { keepLiveMistakes, type Mistake } from '../quiz/mistakes'
import { PACE_RATIO, paceFactorFrom, type PaceAnswer } from '../insight/pace'
import { lighterCap } from '../insight/lighter'
import { t } from '../i18n/i18n'

/** Everything the app keeps in the browser. */
export interface PlannerState {
  exams: Exam[]
  commitments: Commitment[]
  settings: Settings
  /** The current plan, including sessions already marked done or missed. */
  sessions: StudySession[]
  /** Work that did not fit before its exam in the current plan. */
  unscheduled: StudyUnit[]
  /** Quiz questions answered wrong, to practise before each exam. */
  mistakes: Mistake[]
  /** Time actually needed per planned minute, one entry per answered session. */
  paceLog: number[]
  /** The last missed session the student already answered the lighter-plan offer about. */
  lighterAnsweredFor: string | null
}

export type Moment = PlannerInput['from']

export const STORAGE_KEY = 'crunchless:v1'

export const emptyState = (): PlannerState => ({
  exams: [],
  commitments: [],
  settings: { ...DEFAULT_SETTINGS },
  sessions: [],
  unscheduled: [],
  mistakes: [],
  paceLog: [],
  lighterAnsweredFor: null,
})

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const listOr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])

/** Read saved state. Missing or broken data gives an empty planner. */
export function loadState(raw: string | null): PlannerState {
  if (raw === null) return emptyState()
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return emptyState()
  }
  if (!isObject(data)) return emptyState()
  return {
    exams: listOr<Exam>(data.exams),
    commitments: listOr<Commitment>(data.commitments),
    settings: { ...DEFAULT_SETTINGS, ...(isObject(data.settings) ? data.settings : {}) },
    sessions: listOr<StudySession>(data.sessions),
    unscheduled: listOr<StudyUnit>(data.unscheduled),
    mistakes: listOr<Mistake>(data.mistakes),
    paceLog: listOr<unknown>(data.paceLog).filter((n): n is number => typeof n === 'number' && Number.isFinite(n)),
    lighterAnsweredFor: typeof data.lighterAnsweredFor === 'string' ? data.lighterAnsweredFor : null,
  }
}

export const saveState = (state: PlannerState): string => JSON.stringify(state)

/** The local date and minute of a clock time. */
export function momentOf(time: Date): Moment {
  const pad = (n: number) => String(n).padStart(2, '0')
  const date: ISODate = `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())}`
  const minute: MinuteOfDay = time.getHours() * 60 + time.getMinutes()
  return { date, minute }
}

/** Plan again from `now`, keeping every session already marked. */
export function withPlan(state: PlannerState, now: Moment): PlannerState {
  const input: PlannerInput = {
    exams: state.exams,
    commitments: state.commitments,
    settings: state.settings,
    from: now,
  }
  const { sessions, unscheduled } = replan(input, state.sessions)
  return { ...state, sessions, unscheduled, mistakes: keepLiveMistakes(state.mistakes ?? [], state.exams, now) }
}

/** Mark one session done or missed, then replan the rest. */
export function markSession(
  state: PlannerState,
  id: string,
  status: 'done' | 'missed',
  now: Moment,
): PlannerState {
  const sessions = state.sessions.map((s) => (s.id === id ? { ...s, status } : s))
  return withPlan({ ...state, sessions }, now)
}

/** Accept a suggested cut: drop the topic or shorten it, then replan. */
export function applyCut(state: PlannerState, cut: CutSuggestion, now: Moment): PlannerState {
  const exams = state.exams.map((exam) => {
    if (exam.id !== cut.examId) return exam
    if (cut.action === 'cut') {
      return { ...exam, topics: exam.topics.filter((t) => t.id !== cut.topicId) }
    }
    return {
      ...exam,
      topics: exam.topics.map((t) => {
        if (t.id !== cut.topicId) return t
        const pace = state.settings.paceFactor ?? 1
        const left = Math.max(0, learnMinutes(t, pace) - cut.minutesSaved)
        const base = Math.round(left / CONFIDENCE_FACTOR[t.confidence] / pace / 5) * 5
        return { ...t, baseMinutes: base }
      }),
    }
  })
  return withPlan({ ...state, exams }, now)
}

/**
 * Finish a session, optionally with what a quiz or self-rating showed about
 * its topic. A new confidence changes how much time the topic still needs,
 * so the rest of the week is replanned around it.
 */
export function finishSession(
  state: PlannerState,
  id: string,
  confidence: Confidence | null,
  now: Moment,
): PlannerState {
  const session = state.sessions.find((s) => s.id === id)
  const exams =
    confidence === null || !session?.topicId
      ? state.exams
      : state.exams.map((exam) =>
          exam.id !== session.examId
            ? exam
            : { ...exam, topics: exam.topics.map((t) => (t.id === session.topicId ? { ...t, confidence } : t)) },
        )
  const sessions = state.sessions.map((s) => (s.id === id ? { ...s, status: 'done' as const } : s))
  return withPlan({ ...state, exams, sessions }, now)
}

/**
 * Record how long a finished session really took against its plan. The
 * student's pace stretches or shrinks every remaining estimate, so the plan
 * and the "Does it fit?" check stay honest.
 */
export function recordPace(state: PlannerState, answer: PaceAnswer, now: Moment): PlannerState {
  const paceLog = [...(state.paceLog ?? []), PACE_RATIO[answer]].slice(-20)
  const settings = { ...state.settings, paceFactor: paceFactorFrom(paceLog) }
  return withPlan({ ...state, paceLog, settings }, now)
}

/**
 * After a run of missed sessions: a quarter off the daily study limit, and the
 * rest of the plan spread out again. `answeredFor` stops the same run asking twice.
 */
export function makeLighter(state: PlannerState, answeredFor: string, now: Moment): PlannerState {
  const settings = { ...state.settings, dailyCapMin: lighterCap(state.settings.dailyCapMin) }
  return withPlan({ ...state, settings, lighterAnsweredFor: answeredFor }, now)
}

/** The student said not now: keep the plan, and don't ask again about this run. */
export const skipLighter = (state: PlannerState, answeredFor: string): PlannerState => ({
  ...state,
  lighterAnsweredFor: answeredFor,
})

/** How the planned time for one topic (or an exam's review) changed. */
export interface PlanChange {
  examId: string
  /** `null` for review sessions. */
  topicId: string | null
  name: string
  deltaMin: number
}

/**
 * Compare two plans: planned minutes added or removed per topic. Sessions
 * finished in between are left out, so only real changes to the rest of the
 * week show up.
 */
export function planChanges(before: PlannerState, after: PlannerState): PlanChange[] {
  const finished = new Set(after.sessions.filter((s) => s.status !== 'planned').map((s) => s.id))
  const key = (examId: string, topicId: string | null) => `${examId}|${topicId ?? ''}`
  const totals = new Map<string, { examId: string; topicId: string | null; delta: number }>()
  const add = (list: StudySession[], sign: 1 | -1) => {
    for (const s of list) {
      if (s.status !== 'planned' || finished.has(s.id) && sign === -1) continue
      const k = key(s.examId, s.topicId)
      const entry = totals.get(k) ?? { examId: s.examId, topicId: s.topicId, delta: 0 }
      entry.delta += sign * (s.endMin - s.startMin)
      totals.set(k, entry)
    }
  }
  add(before.sessions, -1)
  add(after.sessions, 1)

  const nameOf = (examId: string, topicId: string | null) => {
    const exam = after.exams.find((e) => e.id === examId) ?? before.exams.find((e) => e.id === examId)
    if (topicId === null) return t('Review {course}', { course: exam?.course ?? t('your exam') })
    return exam?.topics.find((x) => x.id === topicId)?.name ?? t('A removed topic')
  }
  return [...totals.values()]
    .filter((t) => t.delta !== 0)
    .map((t) => ({ examId: t.examId, topicId: t.topicId, name: nameOf(t.examId, t.topicId), deltaMin: t.delta }))
    .sort((a, b) => Math.abs(b.deltaMin) - Math.abs(a.deltaMin))
}
