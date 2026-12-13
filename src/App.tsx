import { useEffect, useState, type CSSProperties } from 'react'
import { planToIcs } from './export/ics'
import { LANGS, getLang, setLang, t, type Lang } from './i18n/i18n'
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
import { BackupPanel } from './ui/BackupPanel'
import { backupFileName, makeBackup } from './state/backup'
import { ReadingMenu } from './ui/Reading'
import { applyReading, loadReading, READING_KEY, saveReading, type ReadingPrefs } from './reading/reading'
import { courseColor } from './ui/colors'
import { newId } from './ui/format'
import { PlanView } from './ui/PlanView'
import { QuizPanel } from './ui/QuizPanel'
import { MistakeDue, MistakeReview } from './ui/MistakeReview'
import { Breathing, NightPanel } from './ui/NightPanel'
import { nightMode } from './insight/night'
import { dueReviews } from './quiz/mistakes'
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
  const [lang, setLangState] = useState<Lang>(getLang)
  const chooseLang = (l: Lang) => {
    setLang(l)
    document.documentElement.lang = l
    try {
      localStorage.setItem('crunchless:lang', l)
    } catch {
      /* private mode: the choice lasts until the tab closes */
    }
    setLangState(l)
  }
  const [reading, setReadingState] = useState<ReadingPrefs>(() => {
    try {
      return loadReading(localStorage.getItem(READING_KEY))
    } catch {
      return loadReading(null)
    }
  })
  const chooseReading = (prefs: ReadingPrefs) => {
    applyReading(prefs, document.documentElement)
    try {
      localStorage.setItem(READING_KEY, saveReading(prefs))
    } catch {
      /* private mode: the choice lasts until the tab closes */
    }
    setReadingState(prefs)
  }
  const [now, setNow] = useState(() => momentOf(new Date()))
  const [quizFor, setQuizFor] = useState<string | null>(null)
  const [reviewFor, setReviewFor] = useState<string | null>(null)
  const [breathing, setBreathing] = useState(false)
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
  const download = (text: string, type: string, name: string) => {
    const url = URL.createObjectURL(new Blob([text], { type }))
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const downloadCalendar = () =>
    download(planToIcs(state.exams, state.sessions, now.date, new Date()), 'text/calendar', 'crunchless-plan.ics')
  const saveBackup = () => {
    const at = new Date()
    download(makeBackup(state, at), 'application/json', backupFileName(at))
  }
  const night = nightMode(state.exams, state.mistakes, state.settings, now)
  const due = dueReviews(state.mistakes, state.exams, now).filter((d) => d.exam.id !== night?.exam.id)
  const mistakeCounts: Record<string, number> = {}
  for (const m of state.mistakes) mistakeCounts[m.examId] = (mistakeCounts[m.examId] ?? 0) + 1
  const reviewing = (() => {
    const exam = state.exams.find((e) => e.id === reviewFor)
    const mistakes = state.mistakes.filter((m) => m.examId === reviewFor)
    return exam && mistakes.length > 0 ? { exam, mistakes } : null
  })()
  const quiz = (() => {
    const session = state.sessions.find((x) => x.id === quizFor)
    const exam = state.exams.find((e) => e.id === session?.examId)
    const topic = exam?.topics.find((tp) => tp.id === session?.topicId)
    return session && exam && topic ? { session, exam, topic } : null
  })()

  return (
    <div className="app">
      <header className="top">
        <h1 className="wordmark">Crunchless</h1>
        <nav aria-label={t('Sections')}>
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
              <span>{t(label)}</span>
            </button>
          ))}
        </nav>
        <div className="top-tools">
        <ReadingMenu prefs={reading} onChange={chooseReading} />
        <div className="lang" role="group" aria-label={t('Language')}>
          {LANGS.map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} onClick={() => chooseLang(l)} lang={l}>
              {l === 'en' ? 'EN' : 'TR'}
            </button>
          ))}
        </div>
        </div>
      </header>

      <main className="main">
        {focus.timer && focusSession && focusExam && (
          <FocusPanel
            timer={focus.timer}
            now={focus.now}
            course={focusExam.course}
            topic={focusExam.topics.find((tp) => tp.id === focusSession.topicId)?.name ?? t('Review {course}', { course: focusExam.course })}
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
              <h2 id="welcome-title">{t('Exam week, without the all-nighters.')}</h2>
              <p className="lede">
                {t("Crunchless checks whether your revision fits the hours you really have, tells you what to drop if it doesn't, and plans each day. Miss a session and it quietly moves.")}
              </p>
              <ol className="steps">
                <li>
                  <strong>{t('Add your exams')}</strong>
                  <span>{t('Snap your exam schedule or syllabus and AI fills it in, or type them in yourself.')}</span>
                </li>
                <li>
                  <strong>{t('Tell it your week')}</strong>
                  <span>{t('Classes, fixed plans, when you sleep and how much you can study a day.')}</span>
                </li>
                <li>
                  <strong>{t('Follow the plan')}</strong>
                  <span>{t('One session at a time. Mark it done or missed and the rest adjusts.')}</span>
                </li>
              </ol>
              <SnapImport today={now.date} existing={state.exams} onAdd={planner.addMany} compact />
              <div className="form-actions">
                <button type="button" className="quiet" onClick={() => setTab('exams')}>
                  {t('Type in my first exam')}
                </button>
                <button type="button" className="quiet" onClick={planner.loadDemo}>
                  {t('Try a demo week')}
                </button>
              </div>
              <p className="fine">{t('No account. Your plan stays in this browser.')}</p>
            </section>
          ) : (
            <>
              {night && (
                <NightPanel
                  night={night}
                  style={{ '--course': courseColor(state.exams, night.exam.id) } as CSSProperties}
                  onReview={() => setReviewFor(night.exam.id)}
                  onBreathe={() => setBreathing(true)}
                />
              )}
              {due.map((d) => (
                <MistakeDue
                  key={d.exam.id}
                  exam={d.exam}
                  count={d.mistakes.length}
                  today={now.date}
                  style={{ '--course': courseColor(state.exams, d.exam.id) } as CSSProperties}
                  onReview={() => setReviewFor(d.exam.id)}
                />
              ))}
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
                <ExamCountdown
                  exams={state.exams}
                  checks={checks}
                  today={now.date}
                  sessions={state.sessions}
                  mistakes={mistakeCounts}
                  onPractise={setReviewFor}
                />
                <LoadChart exams={state.exams} checks={checks} today={now.date} paceFactor={state.settings.paceFactor} onAcceptCut={planner.acceptCut} />
                <div className="side-actions">
                  <button type="button" className="quiet small" onClick={downloadCalendar}>
                    {t('Add plan to my calendar')}
                  </button>
                  <button type="button" className="quiet small" onClick={planner.replanNow}>
                    {t('Replan from now')}
                  </button>
                  <button type="button" className="quiet small" onClick={() => setSharing(true)}>
                    {t('Compare with a friend')}
                  </button>
                  <ReminderToggle status={reminders.status} onTurnOn={() => void reminders.turnOn()} onTurnOff={reminders.turnOff} />
                  {install && (
                    <button type="button" className="quiet small" onClick={install}>
                      {t('Install on this device')}
                    </button>
                  )}
                  <p className="fine">{t('The calendar file opens in Google, Apple or Outlook calendar. Download it again after the plan changes.')}</p>
                </div>
              </aside>
            </div>
            </>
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
            exams={state.exams}
            today={now.date}
            nowMin={now.minute}
            onSettings={planner.saveSettings}
            onSaveCommitment={planner.saveCommitment}
            onRemoveCommitment={planner.removeCommitment}
          />
        )}
        {tab === 'week' && <BackupPanel onSave={saveBackup} onRestore={planner.restore} />}
      </main>

      <footer className="foot">
        <p>{t('Your plan stays in this browser. No account, no database. Only what you send to AI leaves your device: a syllabus, a photo or PDF of your schedule, notes you quiz from, or a topic name. It goes to Cloudflare Workers AI to be processed, and Crunchless doesn\'t save it.')}</p>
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
              {t('Load demo week')}
            </button>
            <button
              type="button"
              className="quiet small danger"
              onClick={() => {
                if (window.confirm(t('Delete all exams, classes and the plan from this browser?'))) {
                  planner.reset()
                  setTab('plan')
                }
              }}
            >
              {t('Clear everything')}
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
      {breathing && <Breathing onClose={() => setBreathing(false)} />}
      {reviewing && (
        <MistakeReview
          key={reviewing.exam.id}
          course={reviewing.exam.course}
          mistakes={reviewing.mistakes}
          style={{ '--course': courseColor(state.exams, reviewing.exam.id) } as CSSProperties}
          onDone={planner.reviewedMistakes}
          onClose={() => setReviewFor(null)}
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
          onMistakes={(wrong) =>
            planner.addMistakes({ examId: quiz.exam.id, topicId: quiz.topic.id, topic: quiz.topic.name }, wrong)
          }
          onPace={planner.recordPace}
          onClose={() => setQuizFor(null)}
        />
      )}
    </div>
  )
}

export default App
