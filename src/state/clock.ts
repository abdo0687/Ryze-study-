/**
 * The app's clock. A demo address such as `?demo-time=2026-12-15T19:30` moves it to that local
 * time, so a walkthrough can show evening features like night-before mode at any hour.
 */
export function clockOffset(search: string, real: Date): number {
  const raw = new URLSearchParams(search).get('demo-time')
  const m = raw?.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/)
  if (!m) return 0
  const [y, mo, d, h, mi] = m.slice(1).map(Number)
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return 0
  return new Date(y, mo - 1, d, h, mi).getTime() - real.getTime()
}

const offset = typeof window === 'undefined' ? 0 : clockOffset(window.location.search, new Date())

/** The current time, moved to the demo time when the address asks for one. */
export function currentDate(): Date {
  return new Date(Date.now() + offset)
}
