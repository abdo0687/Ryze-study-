import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { capacityCheck } from '../scheduler'
import { demoState } from '../state/demo'
import { withPlan } from '../state/planner'
import { ExamsView } from './ExamsView'
import { LoadChart } from './LoadChart'
import { PlanView } from './PlanView'
import { WeekView } from './WeekView'

const now = { date: '2026-12-13', minute: 17 * 60 }
const state = withPlan(demoState(new Date('2026-12-13T17:00')), now)
const noop = () => {}

describe('screens with the demo week', () => {
  it('load chart says the first exam is tight and offers a cut for the second', () => {
    const html = renderToStaticMarkup(
      <LoadChart exams={state.exams} checks={capacityCheck({ ...state, from: now })} onAcceptCut={noop} />,
    )
    expect(html).toContain('General Chemistry')
    expect(html).toContain('Tight')
    expect(html).toContain('Does not fit')
    expect(html).toMatch(/Skip it|Shorten it/)
  })

  it('plan shows today with sessions and Done and Missed buttons', () => {
    const html = renderToStaticMarkup(
      <PlanView exams={state.exams} sessions={state.sessions} unscheduled={state.unscheduled} today={now.date} onMark={noop} />,
    )
    expect(html).toContain('is-today')
    expect(html).toContain('Done')
    expect(html).toContain('Missed')
  })

  it('exams and week screens render the demo data', () => {
    expect(renderToStaticMarkup(<ExamsView exams={state.exams} today={now.date} onSave={noop} onRemove={noop} />)).toContain('Systems Analysis')
    expect(
      renderToStaticMarkup(
        <WeekView settings={state.settings} commitments={state.commitments} today={now.date} onSettings={noop} onSaveCommitment={noop} onRemoveCommitment={noop} />,
      ),
    ).toContain('Classes')
  })
})
