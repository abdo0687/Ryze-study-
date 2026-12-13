import { describe, expect, it } from 'vitest'
import { applyReading, DEFAULT_READING, loadReading, saveReading } from './reading'

describe('reading comfort settings', () => {
  it('starts at the normal size without easier reading', () => {
    expect(loadReading(null)).toEqual(DEFAULT_READING)
    expect(loadReading('broken')).toEqual(DEFAULT_READING)
  })

  it('reads back what it saved and ignores unknown values', () => {
    expect(loadReading(saveReading({ size: 'larger', easy: true }))).toEqual({ size: 'larger', easy: true })
    expect(loadReading(JSON.stringify({ size: 'huge', easy: 'yes' }))).toEqual(DEFAULT_READING)
  })

  it('marks the page so the styles can grow the text and open up the spacing', () => {
    const el = { dataset: {} as Record<string, string | undefined> }
    applyReading({ size: 'large', easy: true }, el)
    expect(el.dataset).toEqual({ text: 'large', easy: 'true' })
    applyReading(DEFAULT_READING, el)
    expect(el.dataset.text).toBeUndefined()
    expect(el.dataset.easy).toBeUndefined()
  })
})
