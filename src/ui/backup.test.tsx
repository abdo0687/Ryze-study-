import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { demoState } from '../state/demo'
import { BackupPanel, RestoreConfirm } from './BackupPanel'

const noop = () => {}
const state = demoState(new Date('2026-12-13T17:00'))

describe('backup panel', () => {
  it('offers to save a backup and to restore one', () => {
    const html = renderToStaticMarkup(<BackupPanel onSave={noop} onRestore={noop} />)
    expect(html).toContain('Save a backup')
    expect(html).toContain('Restore from a backup')
    expect(html).toContain('type="file"')
    expect(html).toContain('Nothing is uploaded')
  })

  it('says what a backup holds before it replaces the plan', () => {
    const html = renderToStaticMarkup(
      <RestoreConfirm read={{ ok: true, state, savedAt: '2026-12-13T21:05:00.000Z' }} onConfirm={noop} onCancel={noop} />,
    )
    expect(html).toContain(`${state.exams.length} exams`)
    expect(html).toContain('This replaces the plan you have now.')
    expect(html).toContain('Replace my plan')
    expect(html).toContain('Keep my plan')
  })

  it('explains a file it cannot use', () => {
    const html = renderToStaticMarkup(<RestoreConfirm read={{ ok: false, error: 'not-crunchless' }} onConfirm={noop} onCancel={noop} />)
    expect(html).toContain('This file is not a Crunchless backup.')
    expect(html).not.toContain('Replace my plan')
  })
})
