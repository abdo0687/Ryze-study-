import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { t } from '../i18n/i18n'
import { addDays, learnMinutes, type Confidence, type Exam, type ISODate, type Topic, type Weight } from '../scheduler'
import { requestBreakdown, toTopics } from '../ai/breakdown'
import { courseColor } from './colors'
import { ConfirmButton } from './ConfirmButton'
import { clock, dayLabel, duration, newId, parseClock } from './format'

const CONFIDENCE: Record<Confidence, string> = {
  1: '1, lost',
  2: '2, shaky',
  3: '3, okay',
  4: '4, solid',
  5: '5, could teach it',
}
const WEIGHT: Record<Weight, string> = { 1: 'Minor', 2: 'Normal', 3: 'Major' }

const blankTopic = (examId: string): Topic => ({
  id: newId(),
  examId,
  name: '',
  baseMinutes: 60,
  confidence: 3,
  weight: 2,
})

interface Props {
  exams: Exam[]
  today: ISODate
  onSave: (exam: Exam) => void
  onRemove: (id: string) => void
  /** Shown under the intro, such as the snap-a-schedule box. */
  children?: ReactNode
  /** Open a blank exam form straight away, as from the first-run screen. */
  startOpen?: boolean
}

const blankExam = (today: ISODate): Exam => {
  const id = newId()
  return { id, course: '', date: addDays(today, 3), startMin: 10 * 60, durationMin: 120, topics: [blankTopic(id)] }
}

export function ExamsView({ exams, today, onSave, onRemove, children, startOpen = false }: Props) {
  const [draft, setDraft] = useState<Exam | null>(() => (startOpen ? blankExam(today) : null))
  const startNew = () => setDraft(blankExam(today))

  return (
    <section className="exams" aria-labelledby="exams-title">
      <h2 id="exams-title">{t('Exams')}</h2>
      <p className="lede">
        {t('For each topic, guess how long it takes someone who feels okay about it, then say how you feel. Weak topics get more time.')}
      </p>
      {children}
      {exams.length === 0 && !draft && <p className="empty">{t('No exams yet.')}</p>}
      {exams.length > 0 && (
      <ul className="exam-list">
        {exams.map((e) =>
          draft?.id === e.id ? null : (
            <li key={e.id} className="exam-summary" style={{ '--course': courseColor(exams, e.id) } as CSSProperties}>
              <div>
                <strong>{e.course || t('Untitled exam')}</strong>
                <span className="muted">
                  {t('{day}, {time}. {n} topics, {study} of study', {
                    day: dayLabel(e.date),
                    time: clock(e.startMin),
                    n: e.topics.length,
                    study: duration(e.topics.reduce((m, tp) => m + learnMinutes(tp), 0)),
                  })}
                </span>
                {e.topics.length > 0 && (
                  <ul className="topic-chips">
                    {[...e.topics]
                      .sort((a, b) => a.confidence - b.confidence)
                      .map((tp) => (
                        <li key={tp.id} aria-label={t('{topic}, confidence {n} of 5', { topic: tp.name, n: tp.confidence })}>
                          <span aria-hidden="true">{tp.name}</span>
                          <span className="conf" aria-hidden="true">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <span key={n} className={n <= tp.confidence ? 'is-on' : ''} />
                            ))}
                          </span>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
              <span className="row-actions">
                <button type="button" className="quiet" onClick={() => setDraft(structuredClone(e))}>
                  {t('Edit')}
                </button>
                <ConfirmButton
                  label={t('Delete')}
                  question={t('Delete {course} and its topics?', { course: e.course || t('Untitled exam') })}
                  confirmLabel={t('Delete exam')}
                  onConfirm={() => onRemove(e.id)}
                />
              </span>
            </li>
          ),
        )}
      </ul>
      )}
      {draft ? (
        <ExamForm
          draft={draft}
          focusFirst={startOpen && exams.length === 0}
          onChange={setDraft}
          onCancel={() => setDraft(null)}
          onSave={() => {
            onSave({ ...draft, topics: draft.topics.filter((tp) => tp.name.trim() !== '') })
            setDraft(null)
          }}
        />
      ) : (
        <button type="button" onClick={startNew}>
          {t('Add an exam')}
        </button>
      )}
    </section>
  )
}

interface FormProps {
  focusFirst?: boolean
  draft: Exam
  onChange: (e: Exam) => void
  onSave: () => void
  onCancel: () => void
}

function ExamForm({ draft, onChange, onSave, onCancel, focusFirst = false }: FormProps) {
  const course = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!focusFirst) return
    course.current?.scrollIntoView({ block: 'center' })
    course.current?.focus({ preventScroll: true })
  }, [focusFirst])
  const set = (patch: Partial<Exam>) => onChange({ ...draft, ...patch })
  const setTopic = (id: string, patch: Partial<Topic>) =>
    set({ topics: draft.topics.map((tp) => (tp.id === id ? { ...tp, ...patch } : tp)) })

  return (
    <form
      className="exam-form"
      onSubmit={(ev) => {
        ev.preventDefault()
        onSave()
      }}
    >
      <div className="fields">
        <label className="wide">
          {t('Course')}
          <input ref={course} required value={draft.course} onChange={(e) => set({ course: e.target.value })} placeholder={t('General Chemistry')} />
        </label>
        <label>
          {t('Date')}
          <input type="date" required value={draft.date} onChange={(e) => set({ date: e.target.value })} />
        </label>
        <label>
          {t('Starts at')}
          <input type="time" required value={clock(draft.startMin)} onChange={(e) => set({ startMin: parseClock(e.target.value) })} />
        </label>
        <label>
          {t('Length (min)')}
          <input type="number" min={15} step={15} value={draft.durationMin} onChange={(e) => set({ durationMin: Number(e.target.value) })} />
        </label>
      </div>

      <SyllabusSplitter
        course={draft.course}
        onTopics={(found) => {
          const kept = draft.topics.filter((tp) => tp.name.trim() !== '')
          set({ topics: [...kept, ...toTopics(found, draft.id, newId)] })
        }}
      />

      <fieldset className="topics">
        <legend>{t('Topics')}</legend>
        {draft.topics.map((tp, i) => (
          <div key={tp.id} className="topic-row">
            <label className="wide">
              <span className="sr-only">{t('Topic {n}', { n: i + 1 })}</span>
              <input value={tp.name} onChange={(e) => setTopic(tp.id, { name: e.target.value })} placeholder={t('Topic {n}', { n: i + 1 })} />
            </label>
            <label>
              {t('Minutes')}
              <input type="number" min={0} step={15} value={tp.baseMinutes} onChange={(e) => setTopic(tp.id, { baseMinutes: Number(e.target.value) })} />
            </label>
            <label>
              {t('How you feel')}
              <select value={tp.confidence} onChange={(e) => setTopic(tp.id, { confidence: Number(e.target.value) as Confidence })}>
                {([1, 2, 3, 4, 5] as Confidence[]).map((c) => (
                  <option key={c} value={c}>
                    {t(CONFIDENCE[c])}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Counts')}
              <select value={tp.weight} onChange={(e) => setTopic(tp.id, { weight: Number(e.target.value) as Weight })}>
                {([1, 2, 3] as Weight[]).map((w) => (
                  <option key={w} value={w}>
                    {t(WEIGHT[w])}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="quiet icon"
              aria-label={t('Remove {topic}', { topic: tp.name || t('topic {n}', { n: i + 1 }) })}
              onClick={() => set({ topics: draft.topics.filter((x) => x.id !== tp.id) })}
            >
              ×
            </button>
          </div>
        ))}
        <button type="button" className="quiet" onClick={() => set({ topics: [...draft.topics, blankTopic(draft.id)] })}>
          {t('Add a topic')}
        </button>
      </fieldset>

      <div className="form-actions">
        <button type="submit">{t('Save exam')}</button>
        <button type="button" className="quiet" onClick={onCancel}>
          {t('Cancel')}
        </button>
      </div>
    </form>
  )
}

interface SplitterProps {
  course: string
  onTopics: (topics: Awaited<ReturnType<typeof requestBreakdown>>) => void
}

/** Optional: paste a syllabus and let AI suggest the topics and times. */
function SyllabusSplitter({ course, onTopics }: SplitterProps) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const split = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const found = await requestBreakdown(course, text)
      onTopics(found)
      setText('')
      setMessage(t('Added {n} topics. Check the times and say how you feel about each one.', { n: found.length }))
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t('Something went wrong. Add the topics by hand.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <details className="splitter">
      <summary>{t('Split a syllabus into topics with AI')}</summary>
      <label>
        {t('Paste the syllabus or chapter list')}
        <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Ch 1 Matter and measurement. Ch 2 Atoms, molecules and ions...')} />
      </label>
      <p className="hint">{t('The text goes to Cloudflare\'s AI to suggest topics. It isn\'t saved anywhere.')}</p>
      <div className="form-actions">
        <button type="button" onClick={split} disabled={busy || text.trim() === ''}>
          {busy ? t('Splitting...') : t('Suggest topics')}
        </button>
      </div>
      {message && (
        <p className="split-message" role="status">
          {message}
        </p>
      )}
    </details>
  )
}
