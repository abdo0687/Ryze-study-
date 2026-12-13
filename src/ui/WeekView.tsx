import { useState } from 'react'
import type { Commitment, ISODate, Settings } from '../scheduler'
import { clock, dayLabel, newId, parseClock, WEEKDAYS } from './format'

interface Props {
  settings: Settings
  commitments: Commitment[]
  today: ISODate
  onSettings: (s: Settings) => void
  onSaveCommitment: (c: Commitment) => void
  onRemoveCommitment: (id: string) => void
}

export function WeekView({ settings, commitments, today, onSettings, onSaveCommitment, onRemoveCommitment }: Props) {
  const [kind, setKind] = useState<'weekly' | 'once'>('weekly')
  const [title, setTitle] = useState('')
  const [weekday, setWeekday] = useState(1)
  const [date, setDate] = useState(today)
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('11:00')

  const add = () => {
    const base = { id: newId(), title: title.trim() || 'Busy', startMin: parseClock(start), endMin: parseClock(end) }
    onSaveCommitment(kind === 'weekly' ? { ...base, kind, weekday } : { ...base, kind, date })
    setTitle('')
  }

  const sorted = [...commitments].sort((a, b) =>
    a.kind === b.kind
      ? a.kind === 'weekly' && b.kind === 'weekly'
        ? a.weekday - b.weekday || a.startMin - b.startMin
        : a.kind === 'once' && b.kind === 'once'
          ? a.date.localeCompare(b.date) || a.startMin - b.startMin
          : 0
      : a.kind === 'weekly'
        ? -1
        : 1,
  )

  return (
    <section className="week" aria-labelledby="week-title">
      <h2 id="week-title">Your week</h2>

      <fieldset className="limits">
        <legend>Limits</legend>
        <div className="fields">
          <label>
            Most study in a day (hours)
            <input
              type="number"
              min={1}
              max={12}
              step={0.5}
              value={settings.dailyCapMin / 60}
              onChange={(e) => onSettings({ ...settings, dailyCapMin: Math.round(Number(e.target.value) * 60) })}
            />
          </label>
          <label>
            Sleep from
            <input type="time" value={clock(settings.sleep.startMin)} onChange={(e) => onSettings({ ...settings, sleep: { ...settings.sleep, startMin: parseClock(e.target.value) } })} />
          </label>
          <label>
            Wake at
            <input type="time" value={clock(settings.sleep.endMin)} onChange={(e) => onSettings({ ...settings, sleep: { ...settings.sleep, endMin: parseClock(e.target.value) } })} />
          </label>
          <label>
            Session length (min)
            <input type="number" min={25} max={120} step={5} value={settings.sessionMin} onChange={(e) => onSettings({ ...settings, sessionMin: Number(e.target.value) })} />
          </label>
        </div>
        <p className="hint">
          The day after an exam gets half your limit. Sessions have a {settings.breakMin}-minute break after
          them, and the hour before an exam stays free.
        </p>
      </fieldset>

      <fieldset>
        <legend>Classes and fixed plans</legend>
        {sorted.length === 0 && <p className="empty">Nothing added. Add classes so they stay free.</p>}
        <ul className="commitments">
          {sorted.map((c) => (
            <li key={c.id}>
              <span className="commitment-text">
                <strong>{c.title}</strong>
                <span className="muted">
                  {c.kind === 'weekly' ? `Every ${WEEKDAYS[c.weekday]}` : dayLabel(c.date)}, {clock(c.startMin)} to {clock(c.endMin)}
                </span>
              </span>
              <button type="button" className="quiet danger small" onClick={() => onRemoveCommitment(c.id)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
        <form
          className="fields add-commitment"
          onSubmit={(ev) => {
            ev.preventDefault()
            add()
          }}
        >
          <label className="wide">
            What
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Linear algebra lecture" />
          </label>
          <label>
            Repeats
            <select value={kind} onChange={(e) => setKind(e.target.value as 'weekly' | 'once')}>
              <option value="weekly">Every week</option>
              <option value="once">Once</option>
            </select>
          </label>
          {kind === 'weekly' ? (
            <label>
              Day
              <select value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
                {WEEKDAYS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label>
              Date
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
          )}
          <label>
            From
            <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label>
            To
            <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
          <button type="submit">Add</button>
        </form>
      </fieldset>
    </section>
  )
}
