import { useState } from 'react'
import { t } from '../i18n/i18n'
import type { Commitment, Exam, ISODate, MinuteOfDay, Settings } from '../scheduler'
import { clock, dayLabel, newId, parseClock, WEEKDAYS } from './format'
import { WeekGlance } from './WeekGlance'

interface Props {
  settings: Settings
  commitments: Commitment[]
  exams: Exam[]
  today: ISODate
  nowMin?: MinuteOfDay
  onSettings: (s: Settings) => void
  onSaveCommitment: (c: Commitment) => void
  onRemoveCommitment: (id: string) => void
}

export function WeekView({ settings, commitments, exams, today, nowMin, onSettings, onSaveCommitment, onRemoveCommitment }: Props) {
  const [kind, setKind] = useState<'weekly' | 'once'>('weekly')
  const [title, setTitle] = useState('')
  const [weekday, setWeekday] = useState(1)
  const [date, setDate] = useState(today)
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('11:00')

  const add = () => {
    const base = { id: newId(), title: title.trim() || t('Busy'), startMin: parseClock(start), endMin: parseClock(end) }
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
      <h2 id="week-title">{t('Your week')}</h2>

      <WeekGlance today={today} nowMin={nowMin} settings={settings} commitments={commitments} exams={exams} />

      <div className="week-forms">

      <fieldset className="limits">
        <legend>{t('Limits')}</legend>
        <div className="fields">
          <label>
            {t('Most study in a day (hours)')}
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
            {t('Sleep from')}
            <input type="time" value={clock(settings.sleep.startMin)} onChange={(e) => onSettings({ ...settings, sleep: { ...settings.sleep, startMin: parseClock(e.target.value) } })} />
          </label>
          <label>
            {t('Wake at')}
            <input type="time" value={clock(settings.sleep.endMin)} onChange={(e) => onSettings({ ...settings, sleep: { ...settings.sleep, endMin: parseClock(e.target.value) } })} />
          </label>
          <label>
            {t('Session length (min)')}
            <input type="number" min={25} max={120} step={5} value={settings.sessionMin} onChange={(e) => onSettings({ ...settings, sessionMin: Number(e.target.value) })} />
          </label>
        </div>
        <p className="hint">
          {t('The day after an exam gets half your limit. Sessions have a {n}-minute break after them, and the hour before an exam stays free.', { n: settings.breakMin })}
        </p>
      </fieldset>

      <fieldset>
        <legend>{t('Classes and fixed plans')}</legend>
        {sorted.length === 0 && <p className="empty">{t('Nothing added. Add classes so they stay free.')}</p>}
        <ul className="commitments">
          {sorted.map((c) => (
            <li key={c.id}>
              <span className="commitment-text">
                <strong>{c.title}</strong>
                <span className="muted">
                  {t('{when}, {from} to {to}', {
                    when: c.kind === 'weekly' ? t('Every {day}', { day: t(WEEKDAYS[c.weekday]) }) : dayLabel(c.date),
                    from: clock(c.startMin),
                    to: clock(c.endMin),
                  })}
                </span>
              </span>
              <button type="button" className="quiet danger small" onClick={() => onRemoveCommitment(c.id)}>
                {t('Delete')}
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
            {t('What')}
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('Linear algebra lecture')} />
          </label>
          <label>
            {t('Repeats')}
            <select value={kind} onChange={(e) => setKind(e.target.value as 'weekly' | 'once')}>
              <option value="weekly">{t('Every week')}</option>
              <option value="once">{t('Once')}</option>
            </select>
          </label>
          {kind === 'weekly' ? (
            <label>
              {t('Day')}
              <select value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
                {WEEKDAYS.map((d, i) => (
                  <option key={d} value={i}>
                    {t(d)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label>
              {t('Date')}
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
          )}
          <label>
            {t('From')}
            <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label>
            {t('To')}
            <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
          <button type="submit">{t('Add')}</button>
        </form>
      </fieldset>
      </div>
    </section>
  )
}
