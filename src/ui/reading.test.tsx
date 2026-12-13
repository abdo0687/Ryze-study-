import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ReadAloud, ReadingMenu } from './Reading'

const noop = () => {}

describe('read aloud', () => {
  it('offers a read-aloud button that says what it reads', () => {
    const html = renderToStaticMarkup(<ReadAloud text="Organic chemistry" label="Read this session aloud" available />)
    expect(html).toContain('Read this session aloud')
    expect(html).toContain('<button')
  })

  it('shows nothing when the browser cannot read aloud', () => {
    expect(renderToStaticMarkup(<ReadAloud text="Organic chemistry" available={false} />)).toBe('')
  })
})

describe('reading menu', () => {
  it('stays a small button until opened', () => {
    const html = renderToStaticMarkup(<ReadingMenu prefs={{ size: 'normal', easy: false }} onChange={noop} />)
    expect(html).toContain('Reading comfort')
    expect(html).not.toContain('Text size')
  })

  it('offers three text sizes and easier reading', () => {
    const html = renderToStaticMarkup(<ReadingMenu prefs={{ size: 'large', easy: true }} onChange={noop} defaultOpen />)
    expect(html).toContain('Text size')
    expect(html).toContain('Normal')
    expect(html).toContain('Large')
    expect(html).toContain('Larger')
    expect(html).toContain('Easier reading')
    expect(html).toMatch(/aria-pressed="true"[^>]*>Large</)
    expect(html).toMatch(/type="checkbox"[^>]*checked/)
  })
})
