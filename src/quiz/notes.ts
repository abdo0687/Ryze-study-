/** A student's own notes for one topic, kept only in this browser so the next quiz can use them too. */
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export const MAX_NOTES_CHARS = 12_000
const key = (course: string, topic: string) => `crunchless:notes:${course.trim().toLowerCase()}|${topic.trim().toLowerCase()}`
const store = (): Store | null => (typeof localStorage === 'undefined' ? null : localStorage)

export function loadNotes(course: string, topic: string, s: Store | null = store()): string {
  try {
    return s?.getItem(key(course, topic)) ?? ''
  } catch {
    return ''
  }
}

export function saveNotes(course: string, topic: string, text: string, s: Store | null = store()): void {
  try {
    s?.setItem(key(course, topic), text.trim().slice(0, MAX_NOTES_CHARS))
  } catch {
    // Storage full or blocked: the quiz still works, the notes just aren't kept.
  }
}

export function forgetNotes(course: string, topic: string, s: Store | null = store()): void {
  try {
    s?.removeItem(key(course, topic))
  } catch {
    // Nothing to do.
  }
}
