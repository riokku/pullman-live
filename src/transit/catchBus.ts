/** A minute to spare, for crossing the street and buses running a little early. */
export const SPARE_SECONDS = 60;

/**
 * Too soon to walk there, even setting off now. Compared in whole minutes,
 * as the card shows them, so "6 min" is never crossed out next to "6 min walk".
 */
export function tooSoon(secondsAway: number, walkSeconds: number): boolean {
  return Math.round(secondsAway / 60) < Math.round(walkSeconds / 60);
}

/**
 * The first bus you can walk to in time, and how long until you need to set
 * off, keeping a minute to spare where there is one (0 means leave now).
 * `secondsAway` are the next buses at the stop, soonest first.
 */
export function leaveFor(secondsAway: readonly number[], walkSeconds: number, spare = SPARE_SECONDS): { bus: number; leaveIn: number } | null {
  const bus = secondsAway.findIndex((s) => !tooSoon(s, walkSeconds));
  return bus < 0 ? null : { bus, leaveIn: Math.max(0, secondsAway[bus] - walkSeconds - spare) };
}
