import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Exam } from '../scheduler'
import { Breathing, NightPanel } from './NightPanel'

const noop = () => {}
const exam: Exam = {
  id: 'A',
  course: 'General Chemistry',
  date: '2026-12-14',
  startMin: 18 * 60 + 30,
  durationMin: 90,
  topics: [
    { id: 'a', examId: 'A', name: 'Gas laws', baseMinutes: 60, confidence: 1, weight: 3 },
    { id: 'b', examId: 'A', name: 'Bonding', baseMinutes: 60, confidence: 2, weight: 2 },
  ],
}

describe('night-before panel', () => {
  it('in the evening shows only the mistakes and weakest topics, and when to sleep', () => {
    const html = renderToStaticMarkup(
      <NightPanel
        night={{ kind: 'night-before', exam, phase: 'review', weakest: exam.topics, mistakes: 3, sleepAt: 23 * 60 + 30 }}
        onReview={noop}
        onBreathe={noop}
      />,
    )
    expect(html).toContain('General Chemistry is tomorrow at 18:30')
    expect(html).toContain('No new material tonight')
    expect(html).toContain('Gas laws')
    expect(html).toContain('Bonding')
    expect(html).toContain('Review my 3 mistakes')
    expect(html).toContain('Lights out at 23:30')
  })

  it('leaves out the review button when the deck is empty', () => {
    const html = renderToStaticMarkup(
      <NightPanel
        night={{ kind: 'night-before', exam, phase: 'review', weakest: [], mistakes: 0, sleepAt: 23 * 60 + 30 }}
        onReview={noop}
        onBreathe={noop}
      />,
    )
    expect(html).not.toContain('Review my')
  })

  it('at bedtime says to stop and sleep', () => {
    const html = renderToStaticMarkup(
      <NightPanel
        night={{ kind: 'night-before', exam, phase: 'sleep', weakest: exam.topics, mistakes: 3, sleepAt: 23 * 60 + 30 }}
        onReview={noop}
        onBreathe={noop}
      />,
    )
    expect(html).toContain('Time to sleep')
    expect(html).not.toContain('Gas laws')
  })

  it('on exam day counts down and offers a breathing minute', () => {
    const html = renderToStaticMarkup(
      <NightPanel night={{ kind: 'exam-day', exam, minutesLeft: 150 }} onReview={noop} onBreathe={noop} />,
    )
    expect(html).toContain('Exam day')
    expect(html).toContain('General Chemistry at 18:30, in 2 h 30 min')
    expect(html).toContain('Breathe for a minute')
  })
})

describe('breathing', () => {
  it('guides four even steps', () => {
    const html = renderToStaticMarkup(<Breathing onClose={noop} />)
    expect(html).toContain('Breathe in')
    expect(html).toContain('4')
    expect(html).toContain('Stop')
  })
})
