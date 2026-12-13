import { addDays, DEFAULT_SETTINGS, type Exam } from '../scheduler'
import { emptyState, momentOf, type PlannerState } from './planner'

const h = (hours: number, minutes = 0) => hours * 60 + minutes

/**
 * A made-up midterm week, placed relative to today so the demo always works:
 * two exams close together and a normal class timetable. The first exam is
 * tight and the second does not quite fit, so the capacity check has
 * something to say and a suggested cut to offer.
 */
export function demoState(today: Date): PlannerState {
  const { date } = momentOf(today)
  const exam = (id: string, course: string, inDays: number, startMin: number, topics: [string, number, 1 | 2 | 3 | 4 | 5, 1 | 2 | 3][]): Exam => ({
    id,
    course,
    date: addDays(date, inDays),
    startMin,
    durationMin: 120,
    topics: topics.map(([name, baseMinutes, confidence, weight], i) => ({
      id: `${id}-${i + 1}`,
      examId: id,
      name,
      baseMinutes,
      confidence,
      weight,
    })),
  })

  return {
    ...emptyState(),
    settings: { ...DEFAULT_SETTINGS, dailyCapMin: 240 },
    exams: [
      exam('demo-chem', 'General Chemistry', 2, h(18, 30), [
        ['Atomic structure', 90, 4, 2],
        ['Chemical bonding', 120, 2, 3],
        ['Stoichiometry', 90, 3, 3],
        ['Gas laws', 60, 2, 2],
        ['Thermochemistry', 60, 1, 2],
        ['Nomenclature', 60, 5, 1],
      ]),
      exam('demo-sys', 'Systems Analysis', 5, h(10), [
        ['Requirements gathering', 90, 3, 2],
        ['Use case modelling', 90, 2, 3],
        ['Data flow diagrams', 90, 2, 3],
        ['Feasibility study', 60, 4, 1],
        ['ER diagrams', 90, 3, 2],
      ]),
    ],
    commitments: [1, 2, 3, 4, 5].map((weekday) => ({
      id: `demo-class-${weekday}`,
      kind: 'weekly' as const,
      title: 'Classes',
      weekday,
      startMin: h(9),
      endMin: h(12, 50),
    })),
  }
}
