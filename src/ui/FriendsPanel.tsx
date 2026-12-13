import { useState } from 'react'
import { compareCards, shareLink, type ShareCard, type SharedExam } from '../share/share'
import { dayLabel } from './format'

/** Make a link a classmate can open to see your exams and readiness next to theirs. */
export function SharePanel({ makeCard, onClose }: { makeCard: (name: string) => ShareCard; onClose: () => void }) {
  const [name, setName] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const link = () => shareLink(window.location.origin, makeCard(name))
  const send = async () => {
    const url = link()
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Compare our exam prep on Crunchless', url })
        return
      } catch {
        // Closed the share sheet: fall back to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied('Link copied. Paste it to a classmate.')
    } catch {
      setCopied(url)
    }
  }
  return (
    <div className="quiz-backdrop">
      <div className="quiz" role="dialog" aria-modal="true" aria-labelledby="share-title">
        <h2 id="share-title" tabIndex={-1}>
          Compare with a friend
        </h2>
        <p>Send a link to a classmate. When they open it, they see your exams and how ready you are next to theirs, and can add an exam they don't have yet.</p>
        <label className="notes-field">
          <span>Your name in the link (optional)</span>
          <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="A classmate" />
        </label>
        <p className="fine">The link itself holds your exam names, dates, topics and readiness. Nothing is uploaded, and there's no account.</p>
        {copied && (
          <p className="share-copied" role="status">
            {copied}
          </p>
        )}
        <div className="form-actions">
          <button type="button" onClick={() => void send()}>
            Share my link
          </button>
          <button type="button" className="quiet" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

const pct = (n: number | null) => (n === null ? 'not in the plan' : `${n}% ready`)

/** A friend's link, opened: their exams beside mine. */
export function ComparePanel({
  mine,
  theirs,
  onAdd,
  onShareBack,
  onClose,
}: {
  mine: ShareCard
  theirs: ShareCard
  onAdd: (exam: SharedExam) => void
  onShareBack: () => void
  onClose: () => void
}) {
  const [added, setAdded] = useState<Set<string>>(new Set())
  const who = theirs.name || 'Your friend'
  const rows = compareCards(mine, theirs)
  return (
    <div className="quiz-backdrop">
      <div className="quiz compare" role="dialog" aria-modal="true" aria-labelledby="compare-title">
        <h2 id="compare-title" tabIndex={-1}>
          {who} and you
        </h2>
        {rows.length === 0 ? (
          <p>No upcoming exams in this link.</p>
        ) : (
          <ul className="compare-rows">
            {rows.map((r) => {
              const key = `${r.course}|${r.date}`
              return (
                <li key={key} className="compare-row">
                  <p className="compare-course">
                    <strong>{r.course}</strong> <span>{dayLabel(r.date)}</span>
                  </p>
                  <div className="compare-bars">
                    <span className="compare-who">You</span>
                    <span className="compare-bar" aria-hidden="true">
                      <span style={{ width: `${r.mine ?? 0}%` }} />
                    </span>
                    <span className="compare-val">{pct(r.mine)}</span>
                    <span className="compare-who">{who}</span>
                    <span className="compare-bar is-theirs" aria-hidden="true">
                      <span style={{ width: `${r.theirs ?? 0}%` }} />
                    </span>
                    <span className="compare-val">{pct(r.theirs)}</span>
                  </div>
                  {r.theirsExam &&
                    (added.has(key) ? (
                      <p className="fine">Added to your exams with {r.theirsExam.topics.length} topics. Say how sure you feel on each.</p>
                    ) : (
                      <button
                        type="button"
                        className="quiet small"
                        onClick={() => {
                          if (r.theirsExam) onAdd(r.theirsExam)
                          setAdded(new Set(added).add(key))
                        }}
                      >
                        Add this exam to my plan
                      </button>
                    ))}
                </li>
              )
            })}
          </ul>
        )}
        <div className="form-actions">
          <button type="button" onClick={onShareBack}>
            Send my link back
          </button>
          <button type="button" className="quiet" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
