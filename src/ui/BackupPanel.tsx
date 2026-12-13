import { useState } from 'react'
import { locale, t } from '../i18n/i18n'
import { readBackup, type BackupRead } from '../state/backup'
import type { PlannerState } from '../state/planner'

const ERRORS: Record<Extract<BackupRead, { ok: false }>['error'], string> = {
  'not-json': 'This file is not a Crunchless backup.',
  'not-crunchless': 'This file is not a Crunchless backup.',
  empty: 'This backup has no exams or classes in it.',
}

/** Save the whole plan to a file, or bring one back. */
export function BackupPanel({ onSave, onRestore }: { onSave: () => void; onRestore: (state: PlannerState) => void }) {
  const [read, setRead] = useState<BackupRead | null>(null)
  const pick = async (file: File | undefined) => {
    if (!file) return
    setRead(readBackup(await file.text()))
  }
  return (
    <section className="backup" aria-labelledby="backup-title">
      <h2 id="backup-title">{t('Your data')}</h2>
      <p className="fine">
        {t('Your plan lives only in this browser. Keep a backup file in case you clear it or change phone. Nothing is uploaded.')}
      </p>
      <div className="backup-actions">
        <button type="button" onClick={onSave}>
          {t('Save a backup')}
        </button>
        <label className="button quiet">
          {t('Restore from a backup')}
          <input
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            onChange={(e) => {
              void pick(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
      </div>
      {read && (
        <RestoreConfirm
          read={read}
          onConfirm={(state) => {
            onRestore(state)
            setRead(null)
          }}
          onCancel={() => setRead(null)}
        />
      )}
    </section>
  )
}

/** What a picked backup holds, and the choice to replace the current plan with it. */
export function RestoreConfirm({
  read,
  onConfirm,
  onCancel,
}: {
  read: BackupRead
  onConfirm: (state: PlannerState) => void
  onCancel: () => void
}) {
  if (!read.ok) {
    return (
      <div className="restore is-error" role="alert">
        <p>{t(ERRORS[read.error])}</p>
        <button type="button" className="quiet small" onClick={onCancel}>
          {t('Close')}
        </button>
      </div>
    )
  }
  const { state } = read
  const saved = read.savedAt ? new Date(read.savedAt) : null
  const when =
    saved && !Number.isNaN(saved.getTime())
      ? saved.toLocaleString(locale(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
      : null
  return (
    <div className="restore" role="group" aria-label={t('Restore from a backup')}>
      <p className="restore-what">
        {when ? t('Backup from {when}:', { when }) : t('This backup holds:')}{' '}
        {t('{exams} exams, {classes} classes and {mistakes} saved mistakes.', {
          exams: state.exams.length,
          classes: state.commitments.length,
          mistakes: state.mistakes.length,
        })}
      </p>
      <p>{t('This replaces the plan you have now.')}</p>
      <div className="form-actions">
        <button type="button" onClick={() => onConfirm(state)}>
          {t('Replace my plan')}
        </button>
        <button type="button" className="quiet" onClick={onCancel}>
          {t('Keep my plan')}
        </button>
      </div>
    </div>
  )
}
