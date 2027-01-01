import type { Push } from './obstacles';
import { browserStorage } from './errands';

/** A hay-bale jump: where its planks start, which way it throws you, and what it's called. */
export interface JumpRamp {
  id: string;
  name: string;
  x: number;
  z: number;
  heading: number;
}

/** How long, wide and high every ramp is (metres). */
export const RAMP = { long: 8, wide: 5, high: 1.6 };

/**
 * Every ramp in town. Each stands on a lane or in a parking lot, off the busy streets, with a long
 * straight run-up behind it and open ground ahead to come down on.
 */
export const RAMPS: readonly JumpRamp[] = [
  { id: 'harvest-drive', name: 'Harvest Drive', x: 58.9, z: 1916.4, heading: 3.1 },
  { id: 'bishop', name: 'Bishop Boulevard', x: -319.2, z: 1748.5, heading: -1.693 },
  { id: 'crestview', name: 'Crestview Street', x: -221.5, z: 1331.3, heading: 3.55 },
  { id: 'spokane-street', name: 'Spokane Street', x: 596.5, z: 150.8, heading: -0.025 },
  { id: 'animal-sciences', name: 'Animal Sciences Road', x: 2475.9, z: -91.2, heading: 4.667 },
  { id: 'ferdinands', name: 'Ferdinand\'s Lane', x: 1948.4, z: -258.4, heading: 4.985 },
  { id: 'valley-road', name: 'Valley Road', x: 843.3, z: -948.1, heading: 5.081 },
  { id: 'anthony', name: 'Anthony Street', x: 212.6, z: -1049.6, heading: 5.427 },
  { id: 'chief-joseph', name: 'Chief Joseph Drive', x: 1720.4, z: -1225.9, heading: 1.567 },
  { id: 'maxwell', name: 'Maxwell Drive', x: 833.2, z: -2086.1, heading: 0.003 },
];

/** A jump shorter than this (seconds in the air) doesn't tick a ramp off: that's only falling off the end. */
export const COUNTS = 0.6;
/** You're told a ramp is close by within this (metres). */
export const NEARBY = 130;

/** Where a spot is on a ramp: metres up it from the start, and metres to the side of its middle. */
export function onRamp(ramp: JumpRamp, x: number, z: number): { along: number; side: number } {
  const dx = x - ramp.x, dz = z - ramp.z, fx = Math.sin(ramp.heading), fz = Math.cos(ramp.heading);
  return { along: dx * fx + dz * fz, side: dx * fz - dz * fx };
}

/** How far the planks are above the ground this far up a ramp. */
export const rise = (along: number): number => (RAMP.high * along) / RAMP.long;

/** The ramp whose planks are over this spot, and how far above the ground they are. */
export function rampAt(x: number, z: number): { ramp: JumpRamp; rise: number } | null {
  for (const ramp of RAMPS) {
    if (Math.abs(x - ramp.x) > RAMP.long + 1 || Math.abs(z - ramp.z) > RAMP.long + 1) continue;
    const { along, side } = onRamp(ramp, x, z);
    if (along >= 0 && along <= RAMP.long && Math.abs(side) <= RAMP.wide / 2) return { ramp, rise: rise(along) };
  }
  return null;
}

/**
 * Keeps one of a car's circles out of the bales. A car driving up the planks is never pushed, nor is
 * one lined up to; anything coming at the sides or the tall end is. `car` is the middle of the car.
 */
export function pushOffRamp(x: number, z: number, radius: number, car: { x: number; z: number; heading: number }): Push | null {
  if (rampAt(car.x, car.z)) return null;
  for (const ramp of RAMPS) {
    if (Math.hypot(x - ramp.x, z - ramp.z) > RAMP.long + radius + 2) continue;
    const middle = onRamp(ramp, car.x, car.z), half = RAMP.wide / 2;
    if (middle.along < 0 && Math.abs(middle.side) < half && Math.abs(Math.cos(car.heading - ramp.heading)) > 0.6) continue;
    const at = onRamp(ramp, x, z);
    // How far it must go to be clear of each side; out by the shortest. (The low end is no wall.)
    const past = RAMP.long + radius - at.along, out = half + radius - Math.abs(at.side);
    if (at.along < 1 || past <= 0 || out <= 0) continue;
    const fx = Math.sin(ramp.heading), fz = Math.cos(ramp.heading), way = Math.sign(at.side) || 1;
    const [nx, nz, far] = past < out ? [fx, fz, past] : [fz * way, -fx * way, out];
    return { dx: nx * far, dz: nz * far, nx, nz };
  }
  return null;
}

const STORAGE_KEY = 'pullman-live:jump-ramps';

/** Your longest jump off each ramp (seconds), kept in this browser only. */
export class JumpBook {
  private readonly best = new Map<string, number>();

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null = browserStorage()) {
    try {
      const saved: unknown = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '{}');
      if (saved && typeof saved === 'object') {
        for (const { id } of RAMPS) {
          const air = (saved as Record<string, unknown>)[id];
          if (typeof air === 'number' && air >= COUNTS) this.best.set(id, air);
        }
      }
    } catch {
      // Storage blocked, or something else is saved there: start afresh.
    }
  }

  get done(): number { return this.best.size; }

  /** The nearest ramp you haven't jumped yet, if one's close. */
  near(x: number, z: number): JumpRamp | null {
    let nearest: JumpRamp | null = null, reach = NEARBY;
    for (const ramp of RAMPS) {
      const away = Math.hypot(ramp.x - x, ramp.z - z);
      if (away <= reach && !this.best.has(ramp.id)) { nearest = ramp; reach = away; }
    }
    return nearest;
  }

  /** You landed after `airtime` seconds: what to say about it, or null if it was too short to count. */
  landed(ramp: JumpRamp, airtime: number): string | null {
    if (airtime < COUNTS) return null;
    const before = this.best.get(ramp.id);
    if (before === undefined || airtime > before) {
      this.best.set(ramp.id, airtime);
      this.save();
    }
    const air = `${airtime.toFixed(1)} s`;
    if (before === undefined) {
      return this.done === RAMPS.length ? `🏆 ${ramp.name} jump, ${air}: that's all ${RAMPS.length} ramps!` : `🛫 ${ramp.name} jump, ${air}! ${this.done} of ${RAMPS.length} ramps`;
    }
    return airtime > before ? `🛫 ${ramp.name} jump, ${air}: your best yet!` : `🛫 ${ramp.name} jump, ${air} (best ${before.toFixed(1)} s)`;
  }

  private save(): void {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(this.best)));
    } catch {
      // Private browsing or full storage: they last until the page closes.
    }
  }
}
