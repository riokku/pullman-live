/**
 * The clock and fares for drive mode. A round's clock starts when you pick up
 * your first passenger and counts down. Each drop-off pays a fare (bigger for
 * longer trips) plus a tip for getting there quickly, and adds time to the
 * clock. When the clock runs out, the round is over. Just the rules here;
 * drive mode shows them.
 */
import type { Spot } from './passengers';

/** How long the clock has when it starts (seconds). */
export const START_TIME = 120;
/** The clock turns red with this little time left (seconds). */
export const LOW_TIME = 15;
/** Every fare starts at this many dollars... */
const BASE_FARE = 3;
/** ...plus this many for every 100 m between the pick-up and the drop-off (as the crow flies). */
const FARE_PER_100M = 1;
/** Roads wind, so a trip is about this much longer than the straight line. */
const WINDING = 1.35;
/** A steady pace across town, metres a second (about 27 mph, allowing for corners). */
const STEADY_PACE = 12;
/** Time to pull away and pull up again (seconds). */
const PULL_UP_TIME = 10;

/** What a drop-off paid and how much time it added. */
export interface Payout {
  fare: number;
  tip: number;
  /** Seconds added to the clock. */
  bonus: number;
}

/** About how long a trip should take at a steady pace: the time a drop-off adds to the clock. */
export function parTime(from: Spot, to: Spot): number {
  return PULL_UP_TIME + (Math.hypot(to.x - from.x, to.z - from.z) * WINDING) / STEADY_PACE;
}

/**
 * The fare and tip for a trip that took `seconds`. The fare grows with the
 * distance. The tip is nothing at a steady pace or slower and grows the faster
 * you were, up to the fare itself when you take half the steady time.
 */
export function payFor(from: Spot, to: Spot, seconds: number): Payout {
  const fare = Math.round(BASE_FARE + (Math.hypot(to.x - from.x, to.z - from.z) / 100) * FARE_PER_100M);
  const par = parTime(from, to);
  const quickness = Math.min(1, Math.max(0, (par - seconds) / (par / 2)));
  return { fare, tip: Math.round(fare * quickness), bonus: Math.round(par) };
}

export class Round {
  /** Seconds left on the clock. */
  timeLeft = START_TIME;
  /** Dollars earned in fares and tips. */
  earned = 0;
  delivered = 0;
  /** The clock only runs once the first passenger is in the car. */
  started = false;
  over = false;
  /** Seconds since the current passenger got in. */
  private tripTime = 0;

  /** Runs the clock; returns true on the frame time runs out. */
  tick(dt: number): boolean {
    if (!this.started || this.over) return false;
    this.tripTime += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft > 0) return false;
    this.over = true;
    return true;
  }

  pickedUp(): void {
    if (this.over) return;
    this.started = true;
    this.tripTime = 0;
  }

  /** Pays for a trip and adds its time to the clock. */
  droppedOff(from: Spot, to: Spot): Payout | null {
    if (this.over) return null;
    const pay = payFor(from, to, this.tripTime);
    this.earned += pay.fare + pay.tip;
    this.timeLeft += pay.bonus;
    this.delivered++;
    return pay;
  }
}

/** "1:05" for 65 seconds (rounded up, so it shows 0:00 only when time is really up). */
export function clockWords(seconds: number): string {
  const whole = Math.ceil(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
