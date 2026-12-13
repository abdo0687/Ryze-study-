import { useEffect, useState } from 'react'
import { capacityCheck } from './scheduler'
import { momentOf } from './state/planner'
import { usePlanner } from './state/usePlanner'
import { ExamsView } from './ui/ExamsView'
import { LoadChart } from './ui/LoadChart'
import { PlanView } from './ui/PlanView'
import { WeekView } from './ui/WeekView'

type Tab = 'plan' | 'exams' | 'week'
const TABS: [Tab, string][] = [
  ['plan', 'Plan'],
  ['exams', 'Exams'],
  ['week', 'Week'],
]

function App() {
  const planner = usePlanner()
  const { state } = planner
  const [tab, setTab] = useState<Tab>('plan')
  const [now, setNow] = useState(() => momentOf(new Date()))
  useEffect(() => {
    const tick = window.setInterval(() => setNow(momentOf(new Date())), 60_000)
    return () => window.clearInterval(tick)
  }, [])
  const checks = capacityCheck({ ...state, from: now })

  return (
    <div className="app">
      <header className="top">
        <h1 className="wordmark">Crunchless</h1>
        <nav aria-label="Sections">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`tab${tab === id ? ' is-active' : ''}`}
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="main">
        {tab === 'plan' &&
          (state.exams.length === 0 ? (
            <section className="welcome">
              <h2>Plan an exam week that actually fits.</h2>
              <p className="lede">
                Add your exams and your week. Crunchless checks whether the study fits the hours you
                really have, tells you what to drop if it doesn't, and builds a day-by-day plan that
                moves when a day goes wrong.
              </p>
              <div className="form-actions">
                <button type="button" onClick={() => setTab('exams')}>
                  Add your first exam
                </button>
                <button type="button" className="quiet" onClick={planner.loadDemo}>
                  Try a demo week
                </button>
              </div>
            </section>
          ) : (
            <>
              <LoadChart exams={state.exams} checks={checks} onAcceptCut={planner.acceptCut} />
              <PlanView
                exams={state.exams}
                sessions={state.sessions}
                unscheduled={state.unscheduled}
                today={now.date}
                onMark={planner.mark}
              />
            </>
          ))}
        {tab === 'exams' && (
          <ExamsView exams={state.exams} today={now.date} onSave={planner.saveExam} onRemove={planner.removeExam} />
        )}
        {tab === 'week' && (
          <WeekView
            settings={state.settings}
            commitments={state.commitments}
            today={now.date}
            onSettings={planner.saveSettings}
            onSaveCommitment={planner.saveCommitment}
            onRemoveCommitment={planner.removeCommitment}
          />
        )}
      </main>

      <footer className="foot">
        <p>Your plan stays in this browser. No account, no database. Only a syllabus you choose to split is sent to AI, and it isn't saved.</p>
        <span className="row-actions">
          <button type="button" className="quiet" onClick={planner.replanNow}>
            Replan from now
          </button>
          <button type="button" className="quiet" onClick={planner.loadDemo}>
            Load demo week
          </button>
          <button
            type="button"
            className="quiet danger"
            onClick={() => {
              if (window.confirm('Delete all exams, classes and the plan from this browser?')) planner.reset()
            }}
          >
            Clear everything
          </button>
        </span>
      </footer>
    </div>
  )
}

export default App
