import { currentDate } from './clock'
import { useCallback, useEffect, useState } from 'react'
import type { Commitment, Confidence, CutSuggestion, Exam, Settings } from '../scheduler'
import { addMistakes, afterReview } from '../quiz/mistakes'
import type { PaceAnswer } from '../insight/pace'
import type { QuizQuestion } from '../quiz/quiz'
import { demoState } from './demo'
import { onLatest } from './latest'
import {
  applyCut,
  emptyState,
  finishSession,
  recordPace,
  loadState,
  makeLighter,
  markSession,
  skipLighter,
  momentOf,
  planChanges,
  saveState,
  STORAGE_KEY,
  withPlan,
  type PlanChange,
  type PlannerState,
} from './planner'

const now = () => momentOf(currentDate())

function readStored(): PlannerState {
  try {
    return loadState(localStorage.getItem(STORAGE_KEY))
  } catch {
    return emptyState() // storage blocked (private mode, settings)
  }
}

/** The planner's state, saved in this browser, with every action replanning. */
export function usePlanner() {
  const [state, setState] = useState<PlannerState>(readStored)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, saveState(state))
    } catch {
      // Storage full or blocked: the app keeps working for this visit.
    }
  }, [state])

  const update = useCallback(
    (change: (s: PlannerState) => PlannerState) => setState((s) => withPlan(change(s), now())),
    [],
  )

  return {
    state,
    saveExam: (exam: Exam) =>
      update((s) => ({
        ...s,
        exams: s.exams.some((e) => e.id === exam.id)
          ? s.exams.map((e) => (e.id === exam.id ? exam : e))
          : [...s.exams, exam],
      })),
    removeExam: (id: string) =>
      update((s) => ({
        ...s,
        exams: s.exams.filter((e) => e.id !== id),
        sessions: s.sessions.filter((x) => x.examId !== id),
      })),
    saveCommitment: (c: Commitment) =>
      update((s) => ({
        ...s,
        commitments: s.commitments.some((x) => x.id === c.id)
          ? s.commitments.map((x) => (x.id === c.id ? c : x))
          : [...s.commitments, c],
      })),
    /** Exams and classes read from a snapped schedule, after the student checked them. */
    addMany: (added: { exams: Exam[]; commitments: Commitment[] }) =>
      update((s) => ({ ...s, exams: [...s.exams, ...added.exams], commitments: [...s.commitments, ...added.commitments] })),
    removeCommitment: (id: string) =>
      update((s) => ({ ...s, commitments: s.commitments.filter((c) => c.id !== id) })),
    saveSettings: (settings: Settings) => update((s) => ({ ...s, settings })),
    mark: (id: string, status: 'done' | 'missed') =>
      setState((s) => markSession(s, id, status, now())),
    /** After a run of missed sessions: a quarter off each day, and the rest spread out again. */
    makeLighter: (answeredFor: string) => setState((s) => makeLighter(s, answeredFor, now())),
    skipLighter: (answeredFor: string) => setState((s) => skipLighter(s, answeredFor)),
    /** Mark a session done after a quiz or self-rating; returns how the rest of the plan moved. */
    finish: (id: string, confidence: Confidence | null): PlanChange[] => {
      const n = now()
      const after = finishSession(state, id, confidence, n)
      setState((s) => onLatest(state, s, after, (x) => finishSession(x, id, confidence, n)))
      return planChanges(state, after)
    },
    /** Keep the questions a quiz got wrong, to practise before the exam. */
    addMistakes: (from: { examId: string; topicId: string | null; topic: string }, wrong: QuizQuestion[]) =>
      setState((s) => ({ ...s, mistakes: addMistakes(s.mistakes, { ...from, today: now().date }, wrong) })),
    /** After a mistake review: what was answered right leaves the deck. */
    reviewedMistakes: (results: { id: string; right: boolean }[]) =>
      setState((s) => ({ ...s, mistakes: afterReview(s.mistakes, results) })),
    /** How long a finished session really took; returns the new pace factor. */
    recordPace: (answer: PaceAnswer): number => {
      const n = now()
      const after = recordPace(state, answer, n)
      setState((s) => onLatest(state, s, after, (x) => recordPace(x, answer, n)))
      return after.settings.paceFactor
    },
    acceptCut: (cut: CutSuggestion) => setState((s) => applyCut(s, cut, now())),
    replanNow: () => update((s) => s),
    /** Replace the whole planner with one read from a backup file. */
    restore: (restored: PlannerState) => setState(() => withPlan(restored, now())),
    loadDemo: () => setState(() => withPlan(demoState(currentDate()), now())),
    reset: () => setState(emptyState()),
  }
}

export type Planner = ReturnType<typeof usePlanner>
