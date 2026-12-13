import { useRef, useState } from 'react'
import type { Exam, ISODate, WeeklyCommitment } from '../scheduler'
import { fileToBase64, photoToDataUrl, requestSnap, snapToPlan, type SnapResult } from '../ai/snap'
import { clock, dayLabel, newId, WEEKDAYS } from './format'

type Added = { exams: Exam[]; commitments: WeeklyCommitment[] }

const examKey = (course: string, date: ISODate) => `${course.trim().toLowerCase()}|${date}`

interface ReviewProps {
  result: SnapResult
  existing: Exam[]
  onAdd: (picked: SnapResult) => void
  onCancel: () => void
}

/** What the AI read, every line ticked except exams already in the plan, for the student to check. */
export function SnapReview({ result, existing, onAdd, onCancel }: ReviewProps) {
  const have = new Set(existing.map((e) => examKey(e.course, e.date)))
  const [examOn, setExamOn] = useState(() => result.exams.map((e) => !have.has(examKey(e.course, e.date))))
  const [classOn, setClassOn] = useState(() => result.classes.map(() => true))
  const count = examOn.filter(Boolean).length + classOn.filter(Boolean).length
  const flip = (list: boolean[], i: number) => list.map((v, j) => (j === i ? !v : v))

  return (
    <div className="snap-review">
      <p className="snap-lede">Here's what I read. Untick anything that's wrong, then add the rest.</p>
      {result.exams.length > 0 && (
        <fieldset>
          <legend>Exams</legend>
          {result.exams.map((e, i) => {
            const dup = have.has(examKey(e.course, e.date))
            return (
              <label key={i} className="snap-row">
                <input type="checkbox" checked={examOn[i]} onChange={() => setExamOn(flip(examOn, i))} />
                <span>
                  <strong>{e.course}</strong>
                  <span className="muted">
                    {dayLabel(e.date)}, {clock(e.startMin)}
                    {e.topics.length > 0 ? `, ${e.topics.length} topics` : ', no topics yet'}
                    {dup && '. Already in your plan'}
                  </span>
                </span>
              </label>
            )
          })}
        </fieldset>
      )}
      {result.classes.length > 0 && (
        <fieldset>
          <legend>Weekly classes</legend>
          {result.classes.map((c, i) => (
            <label key={i} className="snap-row">
              <input type="checkbox" checked={classOn[i]} onChange={() => setClassOn(flip(classOn, i))} />
              <span>
                <strong>{c.title}</strong>
                <span className="muted">
                  {WEEKDAYS[c.weekday]}s, {clock(c.startMin)} to {clock(c.endMin)}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="form-actions">
        <button
          type="button"
          disabled={count === 0}
          onClick={() =>
            onAdd({ exams: result.exams.filter((_, i) => examOn[i]), classes: result.classes.filter((_, i) => classOn[i]) })
          }
        >
          Add {count} to my plan
        </button>
        <button type="button" className="quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}

interface Props {
  today: ISODate
  existing: Exam[]
  onAdd: (added: Added) => void
  /** Shorter wording for the first-run screen. */
  compact?: boolean
}

/** Snap or upload an exam schedule, syllabus or timetable; AI reads it and the student checks it. */
export function SnapImport({ today, existing, onAdd, compact = false }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<SnapResult | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const read = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setMessage(null)
    setResult(null)
    try {
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
      if (isPdf && file.size > 3_500_000) throw new Error('That PDF is too large. Try just the pages with the schedule.')
      const upload = isPdf ? { pdf: await fileToBase64(file) } : { image: await photoToDataUrl(file) }
      setResult(await requestSnap(upload, today))
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Something went wrong. Add them by hand.')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  const add = (picked: SnapResult) => {
    const plan = snapToPlan(picked, newId)
    onAdd(plan)
    setResult(null)
    const parts = [
      plan.exams.length > 0 && `${plan.exams.length} ${plan.exams.length === 1 ? 'exam' : 'exams'}`,
      plan.commitments.length > 0 && `${plan.commitments.length} ${plan.commitments.length === 1 ? 'class' : 'classes'}`,
    ].filter(Boolean)
    setMessage(`Added ${parts.join(' and ')}. Open each exam to add topics and say how sure you feel.`)
  }

  return (
    <section className={`snap${compact ? ' is-compact' : ''}`} aria-label="Snap a schedule">
      {!compact && <h3>Snap a schedule</h3>}
      <p className="hint">
        Take a photo of your exam schedule, syllabus or timetable, or upload a PDF. AI reads the dates, topics and
        classes for you to check. The file isn't saved anywhere.
      </p>
      <input
        ref={input}
        id="snap-file"
        className="visually-hidden"
        type="file"
        accept="image/*,application/pdf"
        onChange={(e) => void read(e.target.files?.[0])}
      />
      {!result && (
        <label htmlFor="snap-file" className={`button${busy ? ' is-busy' : ''}`} aria-disabled={busy}>
          {busy ? 'Reading it, this takes about 20 seconds...' : compact ? 'Snap my exam schedule' : 'Choose a photo or PDF'}
        </label>
      )}
      {result && <SnapReview result={result} existing={existing} onAdd={add} onCancel={() => setResult(null)} />}
      {message && (
        <p className="split-message" role="status">
          {message}
        </p>
      )}
    </section>
  )
}
