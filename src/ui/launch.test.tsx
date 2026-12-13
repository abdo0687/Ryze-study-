import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import { setLang } from '../i18n/i18n'
import { ConfirmButton } from './ConfirmButton'
import { ExamsView } from './ExamsView'
import { InfoPage } from './InfoPage'
import { pageFromHash } from './pages'

const noop = () => {}
afterEach(() => setLang('en'))

describe('help and privacy pages', () => {
  it('opens from the address', () => {
    expect(pageFromHash('#privacy')).toBe('privacy')
    expect(pageFromHash('#help')).toBe('help')
    expect(pageFromHash('#share=abc')).toBeNull()
    expect(pageFromHash('')).toBeNull()
  })

  it('says plainly what goes to Cloudflare Workers AI', () => {
    const html = renderToStaticMarkup(<InfoPage page="privacy" onBack={noop} />)
    expect(html).toContain('Cloudflare Workers AI')
    expect(html).toContain('no tracking')
    expect(html).toContain('Clear everything')
  })

  it('answers the first questions a student has, in Turkish too', () => {
    setLang('tr')
    const html = renderToStaticMarkup(<InfoPage page="help" onBack={noop} />)
    expect(html).toContain('Crunchless hakkında')
    expect(html).toContain('İnternetsiz çalışır mı?')
    expect(html).not.toContain('What happens after a session?')
  })
})

describe('asking before a delete', () => {
  it('shows only the delete button until it is pressed', () => {
    const html = renderToStaticMarkup(
      <ConfirmButton label="Delete" question="Delete Chemistry?" confirmLabel="Delete exam" onConfirm={noop} />,
    )
    expect(html).toContain('Delete')
    expect(html).not.toContain('Delete Chemistry?')
  })
})

describe('typing in a first exam', () => {
  it('opens the exam form straight away', () => {
    const html = renderToStaticMarkup(
      <ExamsView exams={[]} today="2026-12-13" onSave={noop} onRemove={noop} startOpen />,
    )
    expect(html).toContain('exam-form')
    expect(html).not.toContain('No exams yet.')
  })

  it('shows the list and the add button otherwise', () => {
    const html = renderToStaticMarkup(<ExamsView exams={[]} today="2026-12-13" onSave={noop} onRemove={noop} />)
    expect(html).not.toContain('exam-form')
    expect(html).toContain('No exams yet.')
  })
})

describe('lighter plan offer', () => {
  it('says how much lighter each day gets, in Turkish too', async () => {
    const { LighterOffer } = await import('./LighterPanel')
    const html = renderToStaticMarkup(<LighterOffer missed={3} fromMin={240} toMin={180} onLighter={noop} onNotNow={noop} />)
    expect(html).toContain('You missed the last 3 sessions.')
    expect(html).toContain('3 h of study instead of 4 h')
    expect(html).toContain('Make my plan lighter')
    setLang('tr')
    const tr = renderToStaticMarkup(<LighterOffer missed={2} fromMin={240} toMin={180} onLighter={noop} onNotNow={noop} />)
    expect(tr).toContain('Planımı hafiflet')
  })

  it('offers no button when the days cannot get lighter', async () => {
    const { LighterOffer } = await import('./LighterPanel')
    const html = renderToStaticMarkup(<LighterOffer missed={2} fromMin={60} toMin={60} onLighter={noop} onNotNow={noop} />)
    expect(html).not.toContain('Make my plan lighter')
  })
})
