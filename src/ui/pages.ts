export type InfoPageId = 'privacy' | 'help'

/** Reads #privacy or #help from the address, so the pages can be linked to. */
export function pageFromHash(hash: string): InfoPageId | null {
  if (hash === '#privacy') return 'privacy'
  if (hash === '#help') return 'help'
  return null
}
