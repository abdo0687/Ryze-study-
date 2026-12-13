import { t } from '../i18n/i18n'
import type { ReminderStatus } from '../notify/useReminders'

interface Props {
  status: ReminderStatus
  onTurnOn: () => void
  onTurnOff: () => void
}

/** Turn session reminders on or off, and say plainly when they can and can't come. */
export function ReminderToggle({ status, onTurnOn, onTurnOff }: Props) {
  if (status === 'unsupported') {
    return <p className="fine">{t('This browser can\'t show reminders. On an iPhone, add Crunchless to your Home Screen first.')}</p>
  }
  if (status === 'blocked') {
    return <p className="fine">{t('Notifications are blocked for this site. Allow them in your browser\'s site settings to get reminders.')}</p>
  }
  if (status === 'on') {
    return (
      <div className="reminder-on">
        <p className="fine">
          {t('Reminders are on: 10 minutes before each session, and a morning nudge if a day slipped. They come while Crunchless is open or installed.')}
        </p>
        <button type="button" className="quiet small" onClick={onTurnOff}>
          {t('Turn reminders off')}
        </button>
      </div>
    )
  }
  return (
    <button type="button" className="quiet small" onClick={onTurnOn}>
      {t('Remind me before sessions')}
    </button>
  )
}
