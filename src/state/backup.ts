import { loadState, type PlannerState } from './planner'

/** A plan saved to a file, so clearing the browser or changing phone loses nothing. */
interface BackupFile {
  app: 'crunchless'
  version: 1
  savedAt: string
  state: PlannerState
}

export type BackupRead =
  | { ok: true; state: PlannerState; savedAt: string }
  | { ok: false; error: 'not-json' | 'not-crunchless' | 'empty' }

export function makeBackup(state: PlannerState, at: Date): string {
  const file: BackupFile = { app: 'crunchless', version: 1, savedAt: at.toISOString(), state }
  return JSON.stringify(file, null, 1)
}

const pad = (n: number) => String(n).padStart(2, '0')
export const backupFileName = (at: Date) =>
  `crunchless-backup-${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}.json`

/** Read a backup file, repairing missing parts the same way a saved plan is read. */
export function readBackup(text: string): BackupRead {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, error: 'not-json' }
  }
  const file = data as Partial<BackupFile> | null
  if (!file || typeof file !== 'object' || file.app !== 'crunchless' || typeof file.state !== 'object' || file.state === null) {
    return { ok: false, error: 'not-crunchless' }
  }
  const state = loadState(JSON.stringify(file.state))
  if (state.exams.length === 0 && state.commitments.length === 0) return { ok: false, error: 'empty' }
  return { ok: true, state, savedAt: typeof file.savedAt === 'string' ? file.savedAt : '' }
}
