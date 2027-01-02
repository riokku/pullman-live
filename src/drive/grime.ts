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

/** A drive-through car wash: its middle, which way it runs (towards the way in), and its half sizes. */
export interface Wash { readonly x: number; readonly z: number; readonly heading: number; readonly halfLong: number; readonly halfWide: number; readonly tall: number }
/** The one behind Sunset Mart's pumps on Bishop Boulevard, as it stands in the store's own model (`docs/painting/sunset_mart_canopy.py`). */
export const CAR_WASH: Wash = { x: 895.1, z: 973.5, heading: Math.atan2(0.523, 0.854), halfLong: 4, halfWide: 2.2, tall: 3.4 };
/** RPM Express Wash, by Starbucks: a tunnel the length of the building, as it stands in its model (`docs/painting/rpm_express_wash.py`). */
export const RPM_WASH: Wash = { x: -90.26, z: 1829.73, heading: Math.atan2(0.9845, 0.1754), halfLong: 20.7, halfWide: 2.5, tall: 4.35 };
const WASHES = [CAR_WASH, RPM_WASH];

/** How far along the wash and to its side a place is. */
export function inWash(x: number, z: number, wash = CAR_WASH): { along: number; side: number } {
  const dx = x - wash.x, dz = z - wash.z, sin = Math.sin(wash.heading), cos = Math.cos(wash.heading);
  return { along: dx * sin + dz * cos, side: dx * cos - dz * sin };
}
/** Where a place in the wash is on the map. */
export function washSpot(along: number, side: number, wash = CAR_WASH): { x: number; z: number } {
  const sin = Math.sin(wash.heading), cos = Math.cos(wash.heading);
  return { x: wash.x + sin * along + cos * side, z: wash.z + cos * along - sin * side };
}

/** Whether a car whose middle is here is being washed (the brushes reach a little way out of each end). */
export function beingWashed(x: number, z: number): boolean {
  return WASHES.some((wash) => {
    const { along, side } = inWash(x, z, wash);
    return Math.abs(along) < wash.halfLong + 1.5 && Math.abs(side) < wash.halfWide;
  });
}

/** The long walls of Sunset Mart's, as rows of posts for cars to bump off. */
export function washWalls(): { x: number; z: number; r: number }[] {
  return [-1, 1].flatMap((side) => Array.from({ length: 17 }, (_, i) => ({ ...washSpot(-CAR_WASH.halfLong + i * 0.5, side * (CAR_WASH.halfWide - 0.05)), r: 0.25 })));
}

/** The way through RPM's building, which is solid all round it: for `BuildingIndex`. */
export function washTunnel(): { ax: number; az: number; bx: number; bz: number; half: number } {
  const a = washSpot(-RPM_WASH.halfLong - 3, 0, RPM_WASH), b = washSpot(RPM_WASH.halfLong + 3, 0, RPM_WASH);
  return { ax: a.x, az: a.z, bx: b.x, bz: b.z, half: RPM_WASH.halfWide - 0.15 };
}

/** What's solid in RPM's lot: the posts of its vacuums, and the posts and screens where you pay (as in its model). */
export function washLotPosts(): { x: number; z: number; r: number }[] {
  const at = (u: number, v: number, r: number) => ({ ...washSpot(u - 0.1, v - 0.8, RPM_WASH), r });
  return [
    ...Array.from({ length: 11 }, (_, k) => at(-22.4 + 3.64 * k, -8, 0.15)),
    ...[-23.6, -28.6].flatMap((v) => [at(15.4, v + 1.35, 0.15), at(17.6, v + 1.35, 0.15), at(16.5, v + 1.35, 0.4)]),
    at(23.6, -1.9, 0.15), at(23.6, 3.8, 0.15),
    ...[10.4, 11.6, 12.8].map((u) => at(u, -32.9, 0.6)),
  ];
}

/** Takes out the bushes (x, z and three more numbers each) growing in the car washes and across their two ends. */
export function bushesOffCarWash(bushes: number[]): void {
  for (let i = bushes.length - 5; i >= 0; i -= 5) {
    const inTheWay = WASHES.some((wash) => {
      const { along, side } = inWash(bushes[i], bushes[i + 1], wash);
      return Math.abs(along) < wash.halfLong + 9 && Math.abs(side) < wash.halfWide + 1.5;
    });
    if (inTheWay) bushes.splice(i, 5);
  }
}
