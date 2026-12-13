import { paceNote } from '../insight/pace'
import { locale, t } from '../i18n/i18n'

/** One plain line on how the student's own pace shapes the plan, or null near the estimate. */
export function paceLine(factor: number): string | null {
  const note = paceNote(factor)
  if (!note) return null
  const n = new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(note.factor)
  return note.kind === 'slower'
    ? t('Your sessions take about {n} times the estimates, so your plan allows for that.', { n })
    : t('You finish faster than the estimates, about {n} times, so your plan is shorter.', { n })
}
