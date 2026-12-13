import {
  CONFIDENCE_FACTOR,
  DEFAULT_SETTINGS,
  learnMinutes,
  replan,
  type Commitment,
  type CutSuggestion,
  type Exam,
  type ISODate,
  type MinuteOfDay,
  type PlannerInput,
  type Settings,
  type StudySession,
  type StudyUnit,
} from '../scheduler'

/** Everything the app keeps in the browser. */
export interface PlannerState {
  exams: Exam[]
  commitments: Commitment[]
  settings: Settings
  /** The current plan, including sessions already marked done or missed. */
  sessions: StudySession[]
  /** Work that did not fit before its exam in the current plan. */
  unscheduled: StudyUnit[]
}

export type Moment = PlannerInput['from']

export const STORAGE_KEY = 'crunchless:v1'

export const emptyState = (): PlannerState => ({
  exams: [],
  commitments: [],
  settings: { ...DEFAULT_SETTINGS },
  sessions: [],
  unscheduled: [],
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
  return { ...state, sessions, unscheduled }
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
        const left = Math.max(0, learnMinutes(t) - cut.minutesSaved)
        const base = Math.round(left / CONFIDENCE_FACTOR[t.confidence] / 5) * 5
        return { ...t, baseMinutes: base }
      }),
    }
  })
  return withPlan({ ...state, exams }, now)
}
