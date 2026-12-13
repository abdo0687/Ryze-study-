/**
 * Crunchless data model.
 *
 * Time is kept "floating": a calendar date is an ISO string `YYYY-MM-DD`
 * and a time of day is minutes after midnight (0-1439). Everything is the
 * student's own local time, so the scheduler never touches time zones or
 * daylight-saving rules, and the same input always gives the same plan.
 */

/** Calendar date as `YYYY-MM-DD`. */
export type ISODate = string

/** Minutes after local midnight, 0 to 1440. */
export type MinuteOfDay = number

/** Self-rated confidence on a topic: 1 = lost, 5 = could teach it. */
export type Confidence = 1 | 2 | 3 | 4 | 5

/** How much a topic counts on the exam: 1 = minor, 3 = major. */
export type Weight = 1 | 2 | 3

export interface Topic {
  id: string
  examId: string
  name: string
  /**
   * Study minutes this topic needs for someone of middling confidence (3).
   * The scheduler scales it by confidence; the AI breakdown suggests it and
   * the student can edit it.
   */
  baseMinutes: number
  confidence: Confidence
  weight: Weight
}

export interface Exam {
  id: string
  course: string
  date: ISODate
  startMin: MinuteOfDay
  durationMin: number
  topics: Topic[]
}

/** A class or fixed commitment that repeats every week, e.g. a lecture. */
export interface WeeklyCommitment {
  id: string
  kind: 'weekly'
  title: string
  /** 0 = Sunday ... 6 = Saturday, as in `Date.getUTCDay()`. */
  weekday: number
  startMin: MinuteOfDay
  endMin: MinuteOfDay
}

/** A fixed commitment on one specific date, e.g. a shift or an appointment. */
export interface OneOffCommitment {
  id: string
  kind: 'once'
  title: string
  date: ISODate
  startMin: MinuteOfDay
  endMin: MinuteOfDay
}

export type Commitment = WeeklyCommitment | OneOffCommitment

export interface Settings {
  /** Most study minutes allowed in one day. */
  dailyCapMin: number
  /** Protected sleep window. It may cross midnight (23:30 to 07:30). */
  sleep: { startMin: MinuteOfDay; endMin: MinuteOfDay }
  /** Length of a normal study session. */
  sessionMin: number
  /** Break after every session. */
  breakMin: number
  /** Shortest gap worth a session; smaller gaps are left free. */
  minSessionMin: number
  /** Daily cap multiplier on the day after an exam (0.5 = half a day). */
  afterExamFactor: number
  /** Free time kept clear right before an exam starts (travel, nerves). */
  preExamBufferMin: number
  /** The student's own pace against the estimates (1.3 = 30% slower). */
  paceFactor: number
}

export type SessionKind = 'learn' | 'review'
export type SessionStatus = 'planned' | 'done' | 'missed'

export interface StudySession {
  id: string
  examId: string
  /** The topic studied; `null` for a review session covering the whole exam. */
  topicId: string | null
  kind: SessionKind
  date: ISODate
  startMin: MinuteOfDay
  endMin: MinuteOfDay
  status: SessionStatus
}

/** Everything the scheduler needs, and nothing else. */
export interface PlannerInput {
  exams: Exam[]
  commitments: Commitment[]
  settings: Settings
  /** The moment planning starts from (usually "now"). */
  from: { date: ISODate; minute: MinuteOfDay }
}

export const DEFAULT_SETTINGS: Settings = {
  dailyCapMin: 300,
  sleep: { startMin: 23 * 60 + 30, endMin: 7 * 60 + 30 },
  sessionMin: 50,
  breakMin: 10,
  minSessionMin: 25,
  afterExamFactor: 0.5,
  preExamBufferMin: 60,
  paceFactor: 1,
}
