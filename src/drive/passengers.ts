/**
 * Passengers for drive mode: people waiting at real Pullman places who want
 * to go to other real places. Pull up slowly next to one to pick them up, then
 * pull up slowly at where they're going to drop them off. Just the rules here;
 * drive mode draws the beacons and the arrow.
 */

/** A real place, at the roadside spot nearest it (so the car can get there). */
export interface Spot {
  name: string;
  x: number;
  z: number;
}

/** How close (metres) the car must be to a pick-up or drop-off. */
export const STOP_RADIUS = 10;
/** And how slowly it must be going (metres a second, about 13 mph): you have to pull up, not fly past. */
export const SLOW_ENOUGH = 6;
/** How many passengers wait at once. */
export const WAITING = 3;
/** About this share of passengers are in a hurry (they pay a rush bonus if you're quick). */
export const HURRY_CHANCE = 0.25;
/** Waiting passengers are this far from the car when they appear (metres). */
const WAITING_NEAR = 120, WAITING_FAR = 800;
/** A trip is this long, as the crow flies (metres). */
const TRIP_NEAR = 350, TRIP_FAR = 1600;

export type ShiftEvent =
  | { kind: 'picked-up'; from: Spot; to: Spot; hurry: boolean }
  | { kind: 'dropped-off'; from: Spot; at: Spot; delivered: number; hurry: boolean };

export class Shift {
  waiting: Spot[] = [];
  riding: { from: Spot; to: Spot; hurry: boolean } | null = null;
  /** The waiting passengers who are in a hurry. */
  readonly hurried = new Set<Spot>();
  delivered = 0;

  constructor(private readonly spots: readonly Spot[], private readonly random: () => number) {}

  /** Keeps `WAITING` passengers waiting around the car (none while someone's riding). */
  fill(x: number, z: number): void {
    if (this.riding) return;
    while (this.waiting.length < WAITING) {
      const taken = new Set(this.waiting);
      const spot = this.pick(x, z, WAITING_NEAR, WAITING_FAR, (s) => !taken.has(s));
      if (!spot) break;
      this.waiting.push(spot);
      if (this.random() < HURRY_CHANCE) this.hurried.add(spot);
    }
  }

  /** Checks for a pick-up or drop-off as the car moves; returns what happened, if anything. */
  update(x: number, z: number, speed: number): ShiftEvent | null {
    if (Math.abs(speed) > SLOW_ENOUGH) return null;
    if (this.riding) {
      const { from, to, hurry } = this.riding;
      if (Math.hypot(to.x - x, to.z - z) > STOP_RADIUS) return null;
      this.riding = null;
      this.delivered++;
      this.fill(x, z);
      return { kind: 'dropped-off', from, at: to, delivered: this.delivered, hurry };
    }
    const here = this.waiting.find((s) => Math.hypot(s.x - x, s.z - z) <= STOP_RADIUS);
    if (!here) return null;
    const to = this.pick(here.x, here.z, TRIP_NEAR, TRIP_FAR, (s) => s.name !== here.name);
    if (!to) return null;
    const hurry = this.hurried.has(here);
    this.waiting = [];
    this.hurried.clear();
    this.riding = { from: here, to, hurry };
    return { kind: 'picked-up', from: here, to, hurry };
  }

  /** Where to head now: the drop-off while riding, else the nearest waiting passenger. */
  target(x: number, z: number): Spot | null {
    if (this.riding) return this.riding.to;
    let best: Spot | null = null;
    for (const s of this.waiting) if (!best || Math.hypot(s.x - x, s.z - z) < Math.hypot(best.x - x, best.z - z)) best = s;
    return best;
  }

  /** A random spot between `near` and `far` metres away; failing that, the closest one past `near`. */
  private pick(x: number, z: number, near: number, far: number, ok: (s: Spot) => boolean): Spot | null {
    const inRange = this.spots.filter((s) => ok(s) && between(Math.hypot(s.x - x, s.z - z), near, far));
    if (inRange.length) return inRange[Math.floor(this.random() * inRange.length)];
    let best: Spot | null = null, bestD = Infinity;
    for (const s of this.spots) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (ok(s) && d >= near && d < bestD) { best = s; bestD = d; }
    }
    return best;
  }
}

function between(d: number, near: number, far: number): boolean {
  return d >= near && d <= far;
}
