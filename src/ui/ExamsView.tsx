import { useState, type CSSProperties, type ReactNode } from 'react'
import { addDays, learnMinutes, type Confidence, type Exam, type ISODate, type Topic, type Weight } from '../scheduler'
import { requestBreakdown, toTopics } from '../ai/breakdown'
import { courseColor } from './colors'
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
}

export function ExamsView({ exams, today, onSave, onRemove, children }: Props) {
  const [draft, setDraft] = useState<Exam | null>(null)

  const startNew = () => {
    const id = newId()
    setDraft({ id, course: '', date: addDays(today, 3), startMin: 10 * 60, durationMin: 120, topics: [blankTopic(id)] })
  }

  return (
    <section className="exams" aria-labelledby="exams-title">
      <h2 id="exams-title">Exams</h2>
      <p className="lede">
        For each topic, guess how long it takes someone who feels okay about it, then say how you
        feel. Weak topics get more time.
      </p>
      {children}
      {exams.length === 0 && !draft && <p className="empty">No exams yet.</p>}
      <ul className="exam-list">
        {exams.map((e) =>
          draft?.id === e.id ? null : (
            <li key={e.id} className="exam-summary" style={{ '--course': courseColor(exams, e.id) } as CSSProperties}>
              <div>
                <strong>{e.course || 'Untitled exam'}</strong>
                <span className="muted">
                  {dayLabel(e.date)}, {clock(e.startMin)}. {e.topics.length} topics,{' '}
                  {duration(e.topics.reduce((m, t) => m + learnMinutes(t), 0))} of study
                </span>
                {e.topics.length > 0 && (
                  <ul className="topic-chips">
                    {[...e.topics]
                      .sort((a, b) => a.confidence - b.confidence)
                      .map((t) => (
                        <li key={t.id} aria-label={`${t.name}, confidence ${t.confidence} of 5`}>
                          <span aria-hidden="true">{t.name}</span>
                          <span className="conf" aria-hidden="true">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <span key={n} className={n <= t.confidence ? 'is-on' : ''} />
                            ))}
                          </span>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
              <span className="row-actions">
                <button type="button" className="quiet" onClick={() => setDraft(structuredClone(e))}>
                  Edit
                </button>
                <button type="button" className="quiet danger" onClick={() => onRemove(e.id)}>
                  Delete
                </button>
              </span>
            </li>
          ),
        )}
      </ul>
      {draft ? (
        <ExamForm
          draft={draft}
          onChange={setDraft}
          onCancel={() => setDraft(null)}
          onSave={() => {
            onSave({ ...draft, topics: draft.topics.filter((t) => t.name.trim() !== '') })
            setDraft(null)
          }}
        />
      ) : (
        <button type="button" onClick={startNew}>
          Add an exam
        </button>
      )}
    </section>
  )
}

interface FormProps {
  draft: Exam
  onChange: (e: Exam) => void
  onSave: () => void
  onCancel: () => void
}

function ExamForm({ draft, onChange, onSave, onCancel }: FormProps) {
  const set = (patch: Partial<Exam>) => onChange({ ...draft, ...patch })
  const setTopic = (id: string, patch: Partial<Topic>) =>
    set({ topics: draft.topics.map((t) => (t.id === id ? { ...t, ...patch } : t)) })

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
          Course
          <input required value={draft.course} onChange={(e) => set({ course: e.target.value })} placeholder="General Chemistry" />
        </label>
        <label>
          Date
          <input type="date" required value={draft.date} onChange={(e) => set({ date: e.target.value })} />
        </label>
        <label>
          Starts at
          <input type="time" required value={clock(draft.startMin)} onChange={(e) => set({ startMin: parseClock(e.target.value) })} />
        </label>
        <label>
          Length (min)
          <input type="number" min={15} step={15} value={draft.durationMin} onChange={(e) => set({ durationMin: Number(e.target.value) })} />
        </label>
      </div>

      <SyllabusSplitter
        course={draft.course}
        onTopics={(found) => {
          const kept = draft.topics.filter((t) => t.name.trim() !== '')
          set({ topics: [...kept, ...toTopics(found, draft.id, newId)] })
        }}
      />

      <fieldset className="topics">
        <legend>Topics</legend>
        {draft.topics.map((t, i) => (
          <div key={t.id} className="topic-row">
            <label className="wide">
              <span className="sr-only">Topic {i + 1}</span>
              <input value={t.name} onChange={(e) => setTopic(t.id, { name: e.target.value })} placeholder={`Topic ${i + 1}`} />
            </label>
            <label>
              Minutes
              <input type="number" min={0} step={15} value={t.baseMinutes} onChange={(e) => setTopic(t.id, { baseMinutes: Number(e.target.value) })} />
            </label>
            <label>
              How you feel
              <select value={t.confidence} onChange={(e) => setTopic(t.id, { confidence: Number(e.target.value) as Confidence })}>
                {([1, 2, 3, 4, 5] as Confidence[]).map((c) => (
                  <option key={c} value={c}>
                    {CONFIDENCE[c]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Counts
              <select value={t.weight} onChange={(e) => setTopic(t.id, { weight: Number(e.target.value) as Weight })}>
                {([1, 2, 3] as Weight[]).map((w) => (
                  <option key={w} value={w}>
                    {WEIGHT[w]}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="quiet icon"
              aria-label={`Remove ${t.name || `topic ${i + 1}`}`}
              onClick={() => set({ topics: draft.topics.filter((x) => x.id !== t.id) })}
            >
              ×
            </button>
          </div>
        ))}
        <button type="button" className="quiet" onClick={() => set({ topics: [...draft.topics, blankTopic(draft.id)] })}>
          Add a topic
        </button>
      </fieldset>

      <div className="form-actions">
        <button type="submit">Save exam</button>
        <button type="button" className="quiet" onClick={onCancel}>
          Cancel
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
      setMessage(`Added ${found.length} topics. Check the times and say how you feel about each one.`)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Something went wrong. Add the topics by hand.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <details className="splitter">
      <summary>Split a syllabus into topics with AI</summary>
      <label>
        Paste the syllabus or chapter list
        <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ch 1 Matter and measurement. Ch 2 Atoms, molecules and ions..." />
      </label>
      <p className="hint">The text goes to Cloudflare's AI to suggest topics. It isn't saved anywhere.</p>
      <div className="form-actions">
        <button type="button" onClick={split} disabled={busy || text.trim() === ''}>
          {busy ? 'Splitting...' : 'Suggest topics'}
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
