import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { capacityCheck } from '../scheduler'
import { demoState } from '../state/demo'
import { withPlan } from '../state/planner'
import { ExamCountdown } from './ExamCountdown'
import { ExamsView } from './ExamsView'
import { LoadChart } from './LoadChart'
import { PlanView } from './PlanView'
import { QuizResult, SelfRating } from './QuizPanel'
import { FocusPanel } from './FocusPanel'
import { ComparePanel } from './FriendsPanel'
import { NotesForm } from './QuizPanel'
import { ReminderToggle } from './ReminderToggle'
import { SnapReview } from './SnapImport'
import { WeekView } from './WeekView'
import { MistakeDue, MistakeResult, MistakeReview } from './MistakeReview'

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

  it('load chart tells the student the plan allows for their pace', () => {
    const plain = renderToStaticMarkup(<LoadChart exams={state.exams} checks={[]} onAcceptCut={noop} />)
    expect(plain).not.toContain('the estimates')
    const slow = renderToStaticMarkup(<LoadChart exams={state.exams} checks={[]} paceFactor={1.3} onAcceptCut={noop} />)
    expect(slow).toContain('Your sessions take about 1.3 times the estimates, so your plan allows for that.')
    const fast = renderToStaticMarkup(<LoadChart exams={state.exams} checks={[]} paceFactor={0.8} onAcceptCut={noop} />)
    expect(fast).toContain('You finish faster than the estimates, about 0.8 times, so your plan is shorter.')
  })

  it('names the course of a suggested cut that belongs to another exam', () => {
    const html = renderToStaticMarkup(
      <LoadChart exams={state.exams} checks={capacityCheck({ ...state, from: now })} onAcceptCut={noop} />,
    )
    const cuts = html.slice(html.indexOf('class="cuts"'))
    expect(cuts).toContain('Nomenclature')
    expect(cuts).toContain('from General Chemistry')
  })

  it('plan shows the next session with done and missed actions, the week strip and today', () => {
    const html = renderToStaticMarkup(
      <PlanView exams={state.exams} sessions={state.sessions} unscheduled={state.unscheduled} today={now.date} minute={now.minute} onMark={noop} />,
    )
    expect(html).toMatch(/Up next|Studying now/)
    expect(html).toMatch(/Done, quiz me|Mark done/)
    expect(html).toContain('move it')
    expect(html).toContain('strip-day')
    expect(html).toContain('<h3>Today</h3>')
  })

  it('plan opens with the date and the nearest exam, counts down to the next session and lists later days', () => {
    const html = renderToStaticMarkup(
      <PlanView exams={state.exams} sessions={state.sessions} unscheduled={state.unscheduled} today={now.date} minute={now.minute} onMark={noop} />,
    )
    expect(html).toContain('Sunday 13 December')
    expect(html).toMatch(/<h2[^>]*>[^<]*exam (today|tomorrow|in \d+ days)/)
    expect(html).toMatch(/class="next-in">(now|in \d|tomorrow|until)/)
    expect(html).toContain('Later this week')
  })

  it('exam countdown shows each exam with its days left and whether it fits', () => {
    const html = renderToStaticMarkup(
      <ExamCountdown exams={state.exams} checks={capacityCheck({ ...state, from: now })} today={now.date} />,
    )
    for (const e of state.exams) expect(html).toContain(e.course)
    expect(html).toMatch(/class="count-num">\d+</)
    expect(html).toMatch(/Tight|Fits|Does not fit/)
    expect(html).toMatch(/\d+%<\/strong> ready/)
    expect(html).toContain('Weakest:')
  })

  it('exam countdown draws a readiness ring filled to the percent ready', () => {
    const exam = state.exams[0]
    const html = renderToStaticMarkup(<ExamCountdown exams={[exam]} checks={[]} today={now.date} />)
    const pct = Number(html.match(/(\d+)%<\/strong> ready/)?.[1])
    expect(html).toContain('class="ring"')
    expect(html).toContain(`stroke-dasharray="${pct} 100"`)
  })

  it('plan view puts extra content between the day strip and the day list', () => {
    const html = renderToStaticMarkup(
      <PlanView exams={state.exams} sessions={state.sessions} unscheduled={state.unscheduled} today={now.date} minute={now.minute} onMark={noop} afterStrip={<p id="slot">slot</p>} />,
    )
    const strip = html.indexOf('class="strip"')
    const slot = html.indexOf('id="slot"')
    expect(strip).toBeGreaterThan(-1)
    expect(slot).toBeGreaterThan(strip)
    expect(slot).toBeLessThan(html.indexOf('Later this week'))
  })

  it('exam countdown counts a topic with some study done as started', () => {
    const exam = state.exams[0]
    const topic = exam.topics[0]
    const sessions = [
      { id: 'a', examId: exam.id, topicId: topic.id, kind: 'learn' as const, date: '2026-12-13', startMin: 600, endMin: 650, status: 'done' as const },
      { id: 'b', examId: exam.id, topicId: topic.id, kind: 'learn' as const, date: '2026-12-14', startMin: 600, endMin: 650, status: 'planned' as const },
    ]
    const html = renderToStaticMarkup(
      <ExamCountdown exams={[exam]} checks={[]} today={now.date} sessions={sessions} />,
    )
    expect(html).toContain(`0 of ${exam.topics.length} topics finished, 1 started`)
    expect(html).toContain('class="is-started"')
  })

  it('snap review lists what was read, ticked, and leaves exams already in the plan unticked', () => {
    const chem = state.exams[0]
    const html = renderToStaticMarkup(
      <SnapReview
        result={{
          exams: [
            { course: chem.course, date: chem.date, startMin: 600, durationMin: 90, topics: [] },
            { course: 'Calculus I', date: '2026-12-21', startMin: 780, durationMin: 120, topics: ['Limits', 'Derivatives'] },
          ],
          classes: [{ title: 'CHEM 101', weekday: 1, startMin: 540, endMin: 630 }],
        }}
        existing={state.exams}
        onAdd={noop}
        onCancel={noop}
      />,
    )
    expect(html).toContain('Calculus I')
    expect(html).toContain('2 topics')
    expect(html).toContain('Every Monday, 09:00 to 10:30')
    expect(html).toContain('Already in your plan')
    expect(html).toContain('Add 2 to my plan')
  })

  it('names the exam whose study has no free slot', () => {
    const html = renderToStaticMarkup(
      <PlanView exams={state.exams} sessions={state.sessions} unscheduled={state.unscheduled} today={now.date} minute={now.minute} onMark={noop} />,
    )
    expect(state.unscheduled.length).toBeGreaterThan(0)
    const note = html.slice(html.indexOf('class="note"'))
    expect(note).toContain('Systems Analysis')
    expect(note).not.toContain('before its exam')
  })

  it('exams screen lists each topic with how sure the student feels', () => {
    const html = renderToStaticMarkup(<ExamsView exams={state.exams} today={now.date} onSave={noop} onRemove={noop} />)
    const first = state.exams[0].topics[0]
    expect(html).toContain(`aria-label="${first.name}, confidence ${first.confidence} of 5"`)
  })

  it('exams and week screens render the demo data', () => {
    expect(renderToStaticMarkup(<ExamsView exams={state.exams} today={now.date} onSave={noop} onRemove={noop} />)).toContain('Systems Analysis')
    expect(
      renderToStaticMarkup(
        <WeekView settings={state.settings} commitments={state.commitments} exams={state.exams} today={now.date} onSettings={noop} onSaveCommitment={noop} onRemoveCommitment={noop} />,
      ),
    ).toContain('Classes')
  })
})

describe('week at a glance', () => {
  it('draws seven days with classes, the exam days and how much study fits', () => {
    const html = renderToStaticMarkup(
      <WeekView settings={state.settings} commitments={state.commitments} exams={state.exams} today={now.date} onSettings={noop} onSaveCommitment={noop} onRemoveCommitment={noop} />,
    )
    expect(html.match(/<li class="glance-day/g)).toHaveLength(7)
    expect(html).toContain('glance-busy')
    expect(html.match(/class="glance-exam"/g)).toHaveLength(2)
    expect(html).toContain('Next seven days')
  })
})

describe('quiz screens', () => {
  it('offers a quiz when the next session teaches a topic', () => {
    const learn = state.sessions.filter((s) => s.kind === 'learn' && s.status === 'planned')
    const html = renderToStaticMarkup(
      <PlanView exams={state.exams} sessions={learn} unscheduled={[]} today={now.date} minute={now.minute} onMark={noop} onQuiz={noop} />,
    )
    expect(html).toContain('Done, quiz me')
    expect(html).toContain('move it')
  })

  it('result shows the score, the confidence change and how the plan moved', () => {
    const html = renderToStaticMarkup(
      <QuizResult
        topic="Hess's law"
        correct={3}
        total={4}
        before={2}
        after={3}
        changes={[
          { examId: 'a', topicId: 't1', name: "Hess's law", deltaMin: -25 },
          { examId: 'a', topicId: 't2', name: 'Gas laws', deltaMin: 25 },
        ]}
        onClose={noop}
      />,
    )
    expect(html).toContain('3 of 4 right')
    expect(html).toContain('from 2 to 3 out of 5')
    expect(html).toContain('25 min less')
    expect(html).toContain('25 min more')
    expect(html).toContain('Back to my plan')
  })

  it('result says when the plan stays the same and leaves out a score after a self-rating', () => {
    const html = renderToStaticMarkup(
      <QuizResult topic="Gas laws" correct={null} total={0} before={3} after={3} changes={[]} onClose={noop} />,
    )
    expect(html).not.toContain('right')
    expect(html).toContain('Your plan stays the same')
  })

  it('result asks how long the session really took', () => {
    const html = renderToStaticMarkup(
      <QuizResult topic="Gas laws" correct={2} total={3} before={3} after={3} changes={[]} pace={null} paceFactor={1} onPace={noop} onClose={noop} />,
    )
    expect(html).toContain('How long did this session take?')
    expect(html).toContain('Less than planned')
    expect(html).toContain('About right')
    expect(html).toContain('Longer than planned')
  })

  it('result says how the pace answer changed the plan', () => {
    const slower = renderToStaticMarkup(
      <QuizResult topic="Gas laws" correct={2} total={3} before={3} after={3} changes={[]} pace="longer" paceFactor={1.35} onPace={noop} onClose={noop} />,
    )
    expect(slower).not.toContain('How long did this session take?')
    expect(slower).toContain('Your sessions take about 1.35 times the estimates, so your plan allows for that.')
    const same = renderToStaticMarkup(
      <QuizResult topic="Gas laws" correct={2} total={3} before={3} after={3} changes={[]} pace="right" paceFactor={1} onPace={noop} onClose={noop} />,
    )
    expect(same).toContain('Your plan keeps its estimates.')
  })

  it('self-rating offers five levels and a plain done', () => {
    const html = renderToStaticMarkup(<SelfRating topic="Gas laws" onRate={noop} onSkip={noop} />)
    expect(html).toContain('How sure do you feel about Gas laws now?')
    expect(html.match(/class="rate"/g)?.length).toBe(5)
    expect(html).toContain('Skip, just mark done')
  })
})

describe('reminder toggle', () => {
  it('offers to turn reminders on, then says when they come', () => {
    expect(renderToStaticMarkup(<ReminderToggle status="off" onTurnOn={noop} onTurnOff={noop} />)).toContain('Remind me before sessions')
    const on = renderToStaticMarkup(<ReminderToggle status="on" onTurnOn={noop} onTurnOff={noop} />)
    expect(on).toContain('10 minutes before each session')
    expect(on).toContain('Turn reminders off')
    expect(renderToStaticMarkup(<ReminderToggle status="blocked" onTurnOn={noop} onTurnOff={noop} />)).toContain('site settings')
  })
})

describe('quiz from my notes', () => {
  it('asks for notes or a PDF and says where the questions come from', () => {
    const html = renderToStaticMarkup(<NotesForm course="Chemistry" topic="Gas laws" initial="" error={null} onSubmit={noop} onRate={noop} />)
    expect(html).toContain('Quiz me on Gas laws from my notes')
    expect(html).toContain('Use a PDF of my slides')
    expect(html).toContain('only from what you give here')
  })
})

describe('focus panel', () => {
  it('shows the countdown and the actions for a running timer', () => {
    const timer = { sessionId: 's', totalMs: 50 * 60_000, endsAt: 1_000 + 50 * 60_000, pausedLeftMs: 50 * 60_000 }
    const html = renderToStaticMarkup(
      <FocusPanel timer={timer} now={1_000 + 10 * 60_000} course="Chemistry" topic="Gas laws" onPause={noop} onResume={noop} onFinishEarly={noop} onStop={noop} />,
    )
    expect(html).toContain('40:00')
    expect(html).toContain('Gas laws')
    expect(html).toContain('Pause')
    expect(html).toContain('Stop timer')
  })
})

describe('compare with a friend', () => {
  it('shows both readiness bars for a shared exam and offers to add a missing one', () => {
    const mine = { v: 1 as const, name: '', exams: [{ course: 'General Chemistry', date: '2026-12-15', startMin: 1110, durationMin: 90, readiness: 40, topics: [] }] }
    const theirs = {
      v: 1 as const,
      name: 'Ali',
      exams: [
        { course: 'General Chemistry', date: '2026-12-15', startMin: 1110, durationMin: 90, readiness: 65, topics: [] },
        { course: 'Calculus I', date: '2026-12-21', startMin: 780, durationMin: 120, readiness: 20, topics: [{ name: 'Limits', baseMinutes: 60 }] },
      ],
    }
    const html = renderToStaticMarkup(<ComparePanel mine={mine} theirs={theirs} onAdd={noop} onShareBack={noop} onClose={noop} />)
    expect(html).toContain('Ali and you')
    expect(html).toContain('40% ready')
    expect(html).toContain('65% ready')
    expect(html).toContain('Add this exam to my plan')
  })
})

describe('screens in Turkish', () => {
  it('plan and fit check read in Turkish, with Turkish dates and durations', async () => {
    const { setLang } = await import('../i18n/i18n')
    setLang('tr')
    try {
      const plan = renderToStaticMarkup(
        <PlanView exams={state.exams} sessions={state.sessions} unscheduled={state.unscheduled} today={now.date} minute={now.minute} onMark={noop} />,
      )
      expect(plan).toMatch(/Sıradaki|Şu an çalışıyorsun/)
      expect(plan).toContain('kaydır')
      expect(plan).toContain('Aralık')
      expect(plan).not.toContain('Up next')
      const fit = renderToStaticMarkup(
        <LoadChart exams={state.exams} checks={capacityCheck({ ...state, from: now })} onAcceptCut={noop} />,
      )
      expect(fit).toContain('Sığmıyor')
      expect(fit).toMatch(/ dk| sa/)
    } finally {
      setLang('en')
    }
  })
})

describe('mistake deck', () => {
  const exam = state.exams[0]
  const mistake = {
    id: 'm1',
    examId: exam.id,
    topicId: exam.topics[0].id,
    topic: exam.topics[0].name,
    missedOn: '2026-12-13',
    question: 'What is a mole?',
    options: ['A unit of amount', 'A unit of mass', 'A unit of heat'],
    answer: 0,
    explain: 'It counts particles.',
  }

  it('the due card names the exam and how many missed questions come back', () => {
    const html = renderToStaticMarkup(<MistakeDue exam={exam} count={3} today="2026-12-13" onReview={noop} />)
    expect(html).toContain(exam.course)
    expect(html).toContain('3 questions you missed')
    expect(html).toContain('Review my mistakes')
  })

  it('the review asks a missed question and names its topic', () => {
    const html = renderToStaticMarkup(<MistakeReview course={exam.course} mistakes={[mistake]} onDone={noop} onClose={noop} />)
    expect(html).toContain('What is a mole?')
    expect(html).toContain(exam.topics[0].name)
  })

  it('the result says how many were fixed and how many stay', () => {
    const html = renderToStaticMarkup(<MistakeResult fixed={2} total={3} onClose={noop} />)
    expect(html).toContain('You fixed 2 of 3.')
    expect(html).toContain('1 stays in your deck')
  })

  it('the exam countdown offers to practise an exam with mistakes', () => {
    const html = renderToStaticMarkup(
      <ExamCountdown exams={state.exams} checks={[]} today="2026-12-13" mistakes={{ [exam.id]: 2 }} onPractise={noop} />,
    )
    expect(html).toContain('Practise 2 mistakes')
  })
})
