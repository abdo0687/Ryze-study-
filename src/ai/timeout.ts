/**
 * How long to wait for an AI answer before giving up. A checked quiz can take
 * about a minute on the free model, so this leaves room for that and no more.
 */
export const AI_TIMEOUT_MS = 90_000

/** A signal that aborts the request once the AI has had its time. */
export function aiTimeout(): AbortSignal {
  return AbortSignal.timeout(AI_TIMEOUT_MS)
}
