import type { Exam } from '../scheduler'

/** One calm, distinct colour per course, in exam order, so a course looks the same everywhere. */
const COURSE_COLORS = ['#2f7f74', '#6b57c9', '#c2671e', '#2f6fb5', '#b4457a', '#5d7f2a']

export function courseColor(exams: Exam[], examId: string): string {
  const order = [...exams].sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)
  const i = order.findIndex((e) => e.id === examId)
  return COURSE_COLORS[(i < 0 ? 0 : i) % COURSE_COLORS.length]
}
