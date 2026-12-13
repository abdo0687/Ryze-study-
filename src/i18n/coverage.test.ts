import { describe, expect, it } from 'vitest'
import { TR } from './tr'

// Every piece of UI text written as t('...') must have its Turkish line, so the
// Turkish app never shows a stray English sentence.
const files = import.meta.glob(['../**/*.ts', '../**/*.tsx', '!../**/*.test.ts', '!../**/*.test.tsx', '!./tr.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

function keysIn(source: string): string[] {
  const keys: string[] = []
  const re = /\bt(?:Parts)?\(\s*(['"])((?:\\.|(?!\1).)*)\1/g
  for (const m of source.matchAll(re)) keys.push(m[2].replace(/\\'/g, "'").replace(/\\"/g, '"'))
  return keys
}

describe('Turkish coverage', () => {
  it('reads the source files', () => {
    expect(Object.keys(files).length).toBeGreaterThan(20)
  })

  it('has a Turkish line for every UI text', () => {
    const missing = Object.entries(files).flatMap(([file, src]) =>
      keysIn(src)
        .filter((k) => !(k in TR))
        .map((k) => `${file}: ${k}`),
    )
    expect(missing).toEqual([])
  })
})
