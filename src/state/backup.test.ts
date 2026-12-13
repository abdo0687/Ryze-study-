import { describe, expect, it } from 'vitest'
import { demoState } from './demo'
import { backupFileName, makeBackup, readBackup } from './backup'
import { emptyState } from './planner'

const state = demoState(new Date('2026-12-13T17:00'))

describe('backup file', () => {
  it('round-trips the whole plan', () => {
    const read = readBackup(makeBackup(state, new Date('2026-12-13T21:05:00Z')))
    expect(read.ok).toBe(true)
    if (!read.ok) return
    expect(read.state).toEqual(state)
    expect(read.savedAt).toBe('2026-12-13T21:05:00.000Z')
  })

  it('names the file by its date', () => {
    expect(backupFileName(new Date(2026, 11, 13, 21, 5))).toBe('crunchless-backup-2026-12-13.json')
  })

  it('turns down a file that is not JSON', () => {
    expect(readBackup('hello')).toEqual({ ok: false, error: 'not-json' })
  })

  it('turns down JSON that is not a Crunchless backup', () => {
    expect(readBackup(JSON.stringify({ exams: [] }))).toEqual({ ok: false, error: 'not-crunchless' })
    expect(readBackup(JSON.stringify({ app: 'crunchless', state: 'x' }))).toEqual({ ok: false, error: 'not-crunchless' })
  })

  it('turns down a backup with nothing in it', () => {
    expect(readBackup(makeBackup(emptyState(), new Date()))).toEqual({ ok: false, error: 'empty' })
  })

  it('repairs missing parts with the usual defaults', () => {
    const partial = JSON.stringify({ app: 'crunchless', version: 1, savedAt: 'x', state: { exams: state.exams } })
    const read = readBackup(partial)
    expect(read.ok && read.state.mistakes).toEqual([])
    expect(read.ok && read.state.settings.paceFactor).toBe(1)
  })
})
