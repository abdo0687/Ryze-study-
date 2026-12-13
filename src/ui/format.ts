import type { ISODate, MinuteOfDay } from '../scheduler'
import { locale, t } from '../i18n/i18n'

const pad = (n: number) => String(n).padStart(2, '0')

/** 870 -> "14:30" */
export const clock = (m: MinuteOfDay) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`

/** "14:30" -> 870 */
export const parseClock = (s: string): MinuteOfDay => {
  const [h, m] = s.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

const asUTC = (d: ISODate) => {
  const [y, mo, da] = d.split('-').map(Number)
  return new Date(Date.UTC(y, mo - 1, da))
}

/** "2026-12-13" -> "Sun 13 Dec" */
export const dayLabel = (d: ISODate) =>
  asUTC(d).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

/** "2026-12-13" -> "Sun" */
export const weekdayShort = (d: ISODate) =>
  asUTC(d).toLocaleDateString(locale(), { weekday: 'short', timeZone: 'UTC' })

/** "2026-12-13" -> "Sunday 13 December" */
export const longDayLabel = (d: ISODate) =>
  asUTC(d).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** 135 -> "2 h 15 min", 45 -> "45 min", 120 -> "2 h" */
export function duration(min: number): string {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  if (h === 0) return t('{m} min', { m })
  return m === 0 ? t('{h} h', { h }) : t('{h} h {m} min', { h, m })
}

/** Hours with one decimal, for the load chart: 570 -> "9.5" */
export const hours = (min: number) =>
  (Math.round((min / 60) * 10) / 10).toLocaleString(locale(), { maximumFractionDigits: 1 })

export const percent = (n: number) =>
  (n / 100).toLocaleString(locale(), { style: 'percent', maximumFractionDigits: 0 })

export const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Math.random().toString(36).slice(2)}`
