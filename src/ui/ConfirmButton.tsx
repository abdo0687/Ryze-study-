import { useEffect, useRef, useState } from 'react'
import { t } from '../i18n/i18n'

interface Props {
  label: string
  question: string
  confirmLabel: string
  onConfirm: () => void
  className?: string
}

/** A delete button that asks once, in the page, before it acts. Keep it is the easy way out. */
export function ConfirmButton({ label, question, confirmLabel, onConfirm, className = 'quiet danger' }: Props) {
  const [asking, setAsking] = useState(false)
  const yes = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (asking) yes.current?.focus()
  }, [asking])

  if (!asking)
    return (
      <button type="button" className={className} onClick={() => setAsking(true)}>
        {label}
      </button>
    )
  return (
    <span className="confirm" role="group" aria-label={question}>
      <span className="confirm-q">{question}</span>
      <span className="row-actions">
        <button
          ref={yes}
          type="button"
          className="danger-solid small"
          onClick={() => {
            setAsking(false)
            onConfirm()
          }}
        >
          {confirmLabel}
        </button>
        <button type="button" className="quiet small" onClick={() => setAsking(false)}>
          {t('Keep it')}
        </button>
      </span>
    </span>
  )
}
