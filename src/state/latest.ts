/**
 * An action worked out on the state a screen saw. If another change landed
 * in between (a quiz saving its wrong answers, say), run the action again on
 * the newer state so that change is kept.
 */
export function onLatest<S>(seen: S, latest: S, fromSeen: S, redo: (s: S) => S): S {
  return latest === seen ? fromSeen : redo(latest)
}
