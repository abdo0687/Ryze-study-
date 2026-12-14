import { useSyncExternalStore } from 'react'

const QUERY = '(min-width: 60rem)'

function subscribe(onChange: () => void) {
  const list = window.matchMedia?.(QUERY)
  list?.addEventListener('change', onChange)
  return () => list?.removeEventListener('change', onChange)
}

/** True on a wide screen, where the exams sit in a side column instead of under the day strip. */
export function useWide(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(QUERY).matches ?? true, () => true)
}
