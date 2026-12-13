import { useEffect, useState, type CSSProperties } from 'react'
import { planToIcs } from './export/ics'
import { useFocusTimer } from './focus/useFocusTimer'
import { useReminders } from './notify/useReminders'
import { makeShareCard, readShareFromHash, sharedExamToExam, type ShareCard } from './share/share'
import { useInstallPrompt } from './pwa'
import { capacityCheck } from './scheduler'
import { momentOf } from './state/planner'
import { usePlanner } from './state/usePlanner'
import { ExamCountdown } from './ui/ExamCountdown'
import { ExamsView } from './ui/ExamsView'
import { FocusPanel } from './ui/FocusPanel'
import { ComparePanel, SharePanel } from './ui/FriendsPanel'
import { LoadChart } from './ui/LoadChart'
import { courseColor } from './ui/colors'
import { newId } from './ui/format'
import { PlanView } from './ui/PlanView'
import { QuizPanel } from './ui/QuizPanel'
import { ReminderToggle } from './ui/ReminderToggle'
import { SnapImport } from './ui/SnapImport'
import { WeekView } from './ui/WeekView'

type Tab = 'plan' | 'exams' | 'week'
const ICONS: Record<Tab, string> = {
  plan: 'M4 6h16M4 12h10M4 18h7',
  exams: 'M7 3v3M17 3v3M4 8h16M5 5h14v15H5zM9 13h2v2H9z',
  week: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
}
const TABS: [Tab, string][] = [
  ['plan', 'Today'],
  ['exams', 'Exams'],
  ['week', 'My week'],
]

function App() {
  const planner = usePlanner()
  const { state } = planner
  const [tab, setTab] = useState<Tab>('plan')
  const [now, setNow] = useState(() => momentOf(new Date()))
  const [quizFor, setQuizFor] = useState<string | null>(null)
  const install = useInstallPrompt()
  const reminders = useReminders(state.sessions, state.exams, now)
  // When a session's timer ends, finish it the usual way: the quick check for a topic, a plain done for a review.
  const finishSession = (id: string) => {
    const s = state.sessions.find((x) => x.id === id)
    if (!s || s.status !== 'planned') return
    if (s.kind === 'learn' && s.topicId) setQuizFor(id)
    else planner.mark(id, 'done')
  }
  const focus = useFocusTimer(finishSession)
  const [sharing, setSharing] = useState(false)
  // A friend's link puts their card after the #, which never reaches a server.
  const [friend, setFriend] = useState<ShareCard | null>(() => readShareFromHash(window.location.hash))
  useEffect(() => {
    const onHash = () => {
      const card = readShareFromHash(window.location.hash)
      if (card) setFriend(card)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const closeFriend = () => {
    setFriend(null)
    window.history.replaceState(null, '', window.location.pathname)
  }
  const myCard = (name: string) => makeShareCard(name, state.exams, state.sessions, now.date)
  const focusSession = focus.timer ? state.sessions.find((x) => x.id === focus.timer?.sessionId) : undefined
  const focusExam = state.exams.find((e) => e.id === focusSession?.examId)
  useEffect(() => {
    const tick = window.setInterval(() => setNow(momentOf(new Date())), 60_000)
    return () => window.clearInterval(tick)
  }, [])
  const checks = capacityCheck({ ...state, from: now })
  const downloadCalendar = () => {
    const blob = new Blob([planToIcs(state.exams, state.sessions, now.date, new Date())], { type: 'text/calendar' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'crunchless-plan.ics'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const quiz = (() => {
    const session = state.sessions.find((x) => x.id === quizFor)
    const exam = state.exams.find((e) => e.id === session?.examId)
    const topic = exam?.topics.find((t) => t.id === session?.topicId)
    return session && exam && topic ? { session, exam, topic } : null
  })()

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
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={ICONS[id]} />
              </svg>
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </header>

      <main className="main">
        {focus.timer && focusSession && focusExam && (
          <FocusPanel
            timer={focus.timer}
            now={focus.now}
            course={focusExam.course}
            topic={focusExam.topics.find((t) => t.id === focusSession.topicId)?.name ?? `Review ${focusExam.course}`}
            style={{ '--course': courseColor(state.exams, focusExam.id) } as CSSProperties}
            onPause={focus.pause}
            onResume={focus.resume}
            onFinishEarly={() => {
              focus.stop()
              finishSession(focusSession.id)
            }}
            onStop={focus.stop}
          />
        )}
        {tab === 'plan' &&
          (state.exams.length === 0 ? (
            <section className="welcome" aria-labelledby="welcome-title">
              <h2 id="welcome-title">Exam week, without the all-nighters.</h2>
              <p className="lede">
                Crunchless checks whether your revision fits the hours you really have, tells you what
                to drop if it doesn't, and plans each day. Miss a session and it quietly moves.
              </p>
              <ol className="steps">
                <li>
                  <strong>Add your exams</strong>
                  <span>Snap your exam schedule or syllabus and AI fills it in, or type them in yourself.</span>
                </li>
                <li>
                  <strong>Tell it your week</strong>
                  <span>Classes, fixed plans, when you sleep and how much you can study a day.</span>
                </li>
                <li>
                  <strong>Follow the plan</strong>
                  <span>One session at a time. Mark it done or missed and the rest adjusts.</span>
                </li>
              </ol>
              <SnapImport today={now.date} existing={state.exams} onAdd={planner.addMany} compact />
              <div className="form-actions">
                <button type="button" className="quiet" onClick={() => setTab('exams')}>
                  Type in my first exam
                </button>
                <button type="button" className="quiet" onClick={planner.loadDemo}>
                  Try a demo week
                </button>
              </div>
              <p className="fine">No account. Everything stays in this browser.</p>
            </section>
          ) : (
            <div className="plan-layout">
              <PlanView
                exams={state.exams}
                sessions={state.sessions}
                unscheduled={state.unscheduled}
                today={now.date}
                minute={now.minute}
                onMark={planner.mark}
                onQuiz={setQuizFor}
                onFocus={(id) => {
                  const s = state.sessions.find((x) => x.id === id)
                  if (s) focus.start(id, s.endMin - s.startMin)
                }}
                focusingId={focus.timer?.sessionId ?? null}
              />
              <aside className="plan-side">
                <ExamCountdown exams={state.exams} checks={checks} today={now.date} sessions={state.sessions} />
                <LoadChart exams={state.exams} checks={checks} today={now.date} onAcceptCut={planner.acceptCut} />
                <div className="side-actions">
                  <button type="button" className="quiet small" onClick={downloadCalendar}>
                    Add plan to my calendar
                  </button>
                  <button type="button" className="quiet small" onClick={planner.replanNow}>
                    Replan from now
                  </button>
                  <button type="button" className="quiet small" onClick={() => setSharing(true)}>
                    Compare with a friend
                  </button>
                  <ReminderToggle status={reminders.status} onTurnOn={() => void reminders.turnOn()} onTurnOff={reminders.turnOff} />
                  {install && (
                    <button type="button" className="quiet small" onClick={install}>
                      Install on this device
                    </button>
                  )}
                  <p className="fine">The calendar file opens in Google, Apple or Outlook calendar. Download it again after the plan changes.</p>
                </div>
              </aside>
            </div>
          ))}
        {tab === 'exams' && (
          <ExamsView exams={state.exams} today={now.date} onSave={planner.saveExam} onRemove={planner.removeExam}>
            <SnapImport today={now.date} existing={state.exams} onAdd={planner.addMany} />
          </ExamsView>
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
        <p>Your plan stays in this browser. No account, no database. Only what you choose to send to AI (a syllabus, a schedule photo or a topic to quiz on) leaves your device, and it isn't saved.</p>
        {state.exams.length > 0 && (
          <span className="row-actions">
            <button
              type="button"
              className="quiet small"
              onClick={() => {
                planner.loadDemo()
                setTab('plan')
              }}
            >
              Load demo week
            </button>
            <button
              type="button"
              className="quiet small danger"
              onClick={() => {
                if (window.confirm('Delete all exams, classes and the plan from this browser?')) {
                  planner.reset()
                  setTab('plan')
                }
              }}
            >
              Clear everything
            </button>
          </span>
        )}
      </footer>
      {sharing && <SharePanel makeCard={myCard} onClose={() => setSharing(false)} />}
      {friend && !sharing && (
        <ComparePanel
          mine={myCard('')}
          theirs={friend}
          onAdd={(e) => planner.addMany({ exams: [sharedExamToExam(e, newId)], commitments: [] })}
          onShareBack={() => {
            closeFriend()
            setSharing(true)
          }}
          onClose={closeFriend}
        />
      )}
      {quiz && (
        <QuizPanel
          key={quiz.session.id}
          course={quiz.exam.course}
          topic={quiz.topic.name}
          confidence={quiz.topic.confidence}
          style={{ '--course': courseColor(state.exams, quiz.exam.id) } as CSSProperties}
          onFinish={(c) => planner.finish(quiz.session.id, c)}
          onClose={() => setQuizFor(null)}
        />
      )}
    </div>
  )
}

export default App
