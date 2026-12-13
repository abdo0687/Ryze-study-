import { addDays, DEFAULT_SETTINGS, type Exam } from '../scheduler'
import { t } from '../i18n/i18n'
import type { Mistake } from '../quiz/mistakes'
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
    course: t(course),
    date: addDays(date, inDays),
    startMin,
    durationMin: 120,
    topics: topics.map(([name, baseMinutes, confidence, weight], i) => ({
      id: `${id}-${i + 1}`,
      examId: id,
      name: t(name),
      baseMinutes,
      confidence,
      weight,
    })),
  })

  const exams = [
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
  ]

  // Questions a student got wrong in earlier quizzes, so the mistake deck has something to show.
  const missed = (topicId: string, question: string, options: string[], answer: number, explain: string): Mistake => {
    const topic = exams[0].topics.find((tp) => tp.id === topicId)!
    return {
      id: `demo-mistake-${topicId}`,
      examId: 'demo-chem',
      topicId,
      topic: topic.name,
      missedOn: addDays(date, -1),
      question: t(question),
      options: options.map((o) => t(o)),
      answer,
      explain: t(explain),
    }
  }
  const mistakes = [
    missed(
      'demo-chem-2',
      'Which bond forms when two atoms share a pair of electrons?',
      ['Ionic bond', 'Covalent bond', 'Metallic bond'],
      1,
      'Shared electron pairs make a covalent bond. An ionic bond forms when electrons move from one atom to another.',
    ),
    missed(
      'demo-chem-4',
      'A gas is kept at the same temperature and its pressure doubles. What happens to its volume?',
      ['It doubles', 'It halves', 'It stays the same'],
      1,
      "Boyle's law: at a fixed temperature, pressure times volume stays the same.",
    ),
    missed(
      'demo-chem-5',
      'What does a negative ΔH tell you about a reaction?',
      ['It gives off heat', 'It takes in heat', 'It is fast'],
      0,
      'A negative ΔH means the reaction is exothermic: it gives heat to its surroundings.',
    ),
  ]

  return {
    ...emptyState(),
    settings: { ...DEFAULT_SETTINGS, dailyCapMin: 240 },
    exams,
    mistakes,
    commitments: [1, 2, 3, 4, 5].map((weekday) => ({
      id: `demo-class-${weekday}`,
      kind: 'weekly' as const,
      title: t('Classes'),
      weekday,
      startMin: h(9),
      endMin: h(12, 50),
    })),
  }
}
