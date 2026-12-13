import { describe, expect, it } from 'vitest'
import { forgetNotes, loadNotes, saveNotes } from './notes'

const fakeStorage = () => {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  }
}

describe('notes per topic', () => {
  it('keeps notes for one topic, ignoring case and spaces, and forgets them on request', () => {
    const s = fakeStorage()
    expect(loadNotes('Chemistry', 'Gas laws', s)).toBe('')
    saveNotes('Chemistry', 'Gas laws', '  PV = nRT  ', s)
    expect(loadNotes(' chemistry', 'gas laws ', s)).toBe('PV = nRT')
    expect(loadNotes('Chemistry', 'Thermochemistry', s)).toBe('')
    forgetNotes('Chemistry', 'Gas laws', s)
    expect(loadNotes('Chemistry', 'Gas laws', s)).toBe('')
  })

  it('keeps at most 12,000 characters and survives a storage that throws', () => {
    const s = fakeStorage()
    saveNotes('C', 'T', 'x'.repeat(20_000), s)
    expect(loadNotes('C', 'T', s)).toHaveLength(12_000)
    const broken = { getItem: () => { throw new Error('no') }, setItem: () => { throw new Error('full') }, removeItem: () => {} }
    expect(() => saveNotes('C', 'T', 'x', broken)).not.toThrow()
    expect(loadNotes('C', 'T', broken)).toBe('')
  })
})
