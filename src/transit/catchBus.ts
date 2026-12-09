import { clockTime } from './schedule';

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

/**
 * "Leave in 4 min for the Blue, due in 10 min" (or "Leave now for …"), for the
 * first bus you can walk to; null when none can be caught in the next hour.
 * `buses` are the next buses at the stop, soonest first; `nowSeconds` is the clock now.
 */
export function leaveAdvice(
  buses: readonly { secondsAway: number; route: string }[], walkSeconds: number, nowSeconds: number,
): { text: string; now: boolean } | null {
  const catchable = leaveFor(buses.map((b) => b.secondsAway), walkSeconds);
  if (!catchable || catchable.leaveIn >= 3600) return null;
  const bus = buses[catchable.bus];
  const minutes = Math.round(bus.secondsAway / 60);
  const due = minutes < 60 ? `due in ${minutes} min` : `due at ${clockTime(nowSeconds + bus.secondsAway)}`;
  const leaveMinutes = Math.floor(catchable.leaveIn / 60);
  return leaveMinutes <= 0
    ? { text: `Leave now for the ${bus.route}, ${due}`, now: true }
    : { text: `Leave in ${leaveMinutes} min for the ${bus.route}, ${due}`, now: false };
}

/** "4 min walk": whole minutes, never less than one. */
export function walkMinutes(walkSeconds: number): number {
  return Math.max(1, Math.round(walkSeconds / 60));
}
