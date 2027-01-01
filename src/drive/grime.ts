/**
 * How dirty the car you're driving is (decision 0316). Dry fields leave it dusty, wet ground and
 * rainy roads muddy, and snowy roads gritty; the car wash puts it right. Rules only: `grimePaint.ts`
 * shows it on the car.
 */
import type { Surface } from './roadSurface';

export type Dirt = 'dust' | 'mud' | 'grit';
/** Palouse silt, the same wet, and the gravel and slush off a winter road. */
export const DIRT_COLOURS: Record<Dirt, string> = { dust: '#c2a675', mud: '#664b33', grit: '#aaa69d' };

/** At full speed, how long a clean car takes to get filthy (seconds). */
const FIELD = { dust: 22, mud: 10, grit: 45 }, ROAD = { dust: 600, mud: 110, grit: 80 };
/** Below the first speed nothing flies up; by the second it all does (m/s). */
const SPLASHES_FROM = 3, FULL_SPLASH = 13;
/** How long the car wash takes over the dirtiest car (seconds). */
const WASH = 2;
/** When a car's worth calling filthy, and how dirty it has to have been for the wash to be worth a cheer. */
export const FILTHY = 0.75, WORTH_WASHING = 0.2;

export class Grime {
  /** From 0 (clean) to 1 (you can hardly see the paint). */
  amount = 0;
  /** How much of the dirt is each kind: they add up to 1 on a dirty car. */
  readonly mix: Record<Dirt, number> = { dust: 0, mud: 0, grit: 0 };

  /** Driving along for `dt` seconds. True if that's what made the car filthy. */
  drive(dt: number, speed: number, onRoad: boolean, surface: Surface): boolean {
    const kind: Dirt = surface.snowy ? 'grit' : surface.wet > 0.05 ? 'mud' : 'dust';
    const splash = Math.min(1, Math.max(0, (Math.abs(speed) - SPLASHES_FROM) / (FULL_SPLASH - SPLASHES_FROM)));
    const more = (splash * dt) / (onRoad ? ROAD : FIELD)[kind], was = this.amount;
    if (more <= 0) return false;
    // New dirt goes on top of the old, so the newest kind shows most.
    for (const each of Object.keys(this.mix) as Dirt[]) this.mix[each] = (this.mix[each] * was + (each === kind ? more : 0)) / (was + more);
    this.amount = Math.min(1, was + more);
    return was < FILTHY && this.amount >= FILTHY;
  }

  /** Under the brushes for `dt` seconds. True the moment the last of it comes off. */
  wash(dt: number): boolean {
    const was = this.amount;
    this.amount = Math.max(0, was - dt / WASH);
    return was > 0 && this.amount === 0;
  }

  /** A clean car. */
  clear(): void { this.amount = 0; }
}

/**
 * The drive-through car wash behind Sunset Mart's pumps on Bishop Boulevard, as it stands in the
 * store's own model (`docs/painting/sunset_mart_canopy.py`): its middle, which way it runs (towards the pumps), and its half sizes.
 */
export const CAR_WASH = { x: 895.1, z: 973.5, heading: Math.atan2(0.523, 0.854), halfLong: 4, halfWide: 2.2, tall: 3.4 } as const;

/** How far along the wash and to its side a place is. */
export function inWash(x: number, z: number): { along: number; side: number } {
  const dx = x - CAR_WASH.x, dz = z - CAR_WASH.z, sin = Math.sin(CAR_WASH.heading), cos = Math.cos(CAR_WASH.heading);
  return { along: dx * sin + dz * cos, side: dx * cos - dz * sin };
}
/** Where a place in the wash is on the map. */
export function washSpot(along: number, side: number): { x: number; z: number } {
  const sin = Math.sin(CAR_WASH.heading), cos = Math.cos(CAR_WASH.heading);
  return { x: CAR_WASH.x + sin * along + cos * side, z: CAR_WASH.z + cos * along - sin * side };
}

/** Whether a car whose middle is here is being washed (the brushes reach a little way out of each end). */
export function beingWashed(x: number, z: number): boolean {
  const { along, side } = inWash(x, z);
  return Math.abs(along) < CAR_WASH.halfLong + 1.5 && Math.abs(side) < CAR_WASH.halfWide;
}

/** Its two long walls, as rows of posts for cars to bump off. */
export function washWalls(): { x: number; z: number; r: number }[] {
  return [-1, 1].flatMap((side) => Array.from({ length: 17 }, (_, i) => ({ ...washSpot(-CAR_WASH.halfLong + i * 0.5, side * (CAR_WASH.halfWide - 0.05)), r: 0.25 })));
}

/** Takes out the bushes (x, z and three more numbers each) growing in the car wash and across its two ends. */
export function bushesOffCarWash(bushes: number[]): void {
  for (let i = bushes.length - 5; i >= 0; i -= 5) {
    const { along, side } = inWash(bushes[i], bushes[i + 1]);
    if (Math.abs(along) < CAR_WASH.halfLong + 9 && Math.abs(side) < CAR_WASH.halfWide + 1.5) bushes.splice(i, 5);
  }
}
