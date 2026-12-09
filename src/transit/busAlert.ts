import type { Arrival } from './predictions';

/** How long before the bus arrives the alert goes off: 5 minutes, as Chris chose. */
export const ALERT_LEAD = 5 * 60;

/** The bus someone asked to be told about: one trip's visit to one stop. */
export interface WatchedBus {
  stopIndex: number;
  tripIndex: number;
  /** the timetable time of this visit (a loop can pass the same stop twice on one trip) */
  scheduled: number;
  route: string;
  stopName: string;
}

/**
 * Whether an alert can be set for this arrival: not for a bus that isn't
 * stopping, nor one already within the warning time (it's close already).
 */
export function canAlert(a: Arrival, lead = ALERT_LEAD): boolean {
  return !a.notStopping && a.secondsAway > lead + 30;
}

/**
 * What to do about a watched bus now: keep waiting, tell them it's close,
 * tell them it's no longer coming (cancelled or skipping the stop), or that it
 * has already been and gone (if the phone slept through the warning).
 */
export function checkAlert(a: Arrival, lead = ALERT_LEAD): 'wait' | 'close' | 'gone' | 'passed' {
  if (a.notStopping) return 'gone';
  if (a.secondsAway < -60) return 'passed';
  return a.secondsAway <= lead ? 'close' : 'wait';
}

/** "The Blue is 5 min from Gesa Field", or "…is about to reach…" once it's under a minute. */
export function closeMessage(bus: WatchedBus, secondsAway: number): string {
  const minutes = Math.round(secondsAway / 60);
  return minutes <= 1
    ? `The ${bus.route} is about to reach ${bus.stopName}`
    : `The ${bus.route} is ${minutes} min from ${bus.stopName}`;
}

/** Said when a watched bus won't come after all. */
export function goneMessage(bus: WatchedBus): string {
  return `The ${bus.route} you were waiting for at ${bus.stopName} isn't stopping there now`;
}

/** Said when the warning was missed (e.g. the phone was asleep) and the bus has been. */
export function passedMessage(bus: WatchedBus): string {
  return `The ${bus.route} has already been to ${bus.stopName}`;
}
