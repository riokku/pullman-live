import { BENCH_LENGTH, type BenchPlace } from '../benches';
import type { HoopPlace } from '../bikeRacks';
import type { LampPlace } from '../lampPosts';
import { pushOutOfCircle, type Circle, type Push } from './obstacles';

/** How far from a lamp post's middle the car touches it: its iron base (metres). */
export const LAMP_RADIUS = 0.3;
/** A bench is a row of circles this wide along its length, about its depth. */
const BENCH_RADIUS = 0.35;
/** A hoop on its own, or each end of a hoop with a bike locked to it. */
const HOOP_RADIUS = 0.35;
/** A locked bike reaches about this far out each side of its hoop, so its circles sit this far out. */
const BIKE_ENDS = 0.5;

/**
 * Downtown's lamp posts, benches and bike racks are bolted down:
 * in drive mode the car bumps off them, the way it does off a wall.
 * Each one is one or a few circles, the same as the car's own body.
 * The litter bins are not: they tip over when hit hard enough (see `smashables.ts`).
 */
export function furnitureCircles(
  lamps: readonly LampPlace[],
  benches: readonly BenchPlace[],
  hoops: readonly HoopPlace[],
): Circle[] {
  const circles: Circle[] = lamps.map(({ x, z }) => ({ x, z, r: LAMP_RADIUS }));
  for (const { x, z, heading } of benches) {
    // A bench's length runs across the way it faces.
    const ux = Math.cos(heading), uz = -Math.sin(heading);
    const reach = BENCH_LENGTH / 2 - BENCH_RADIUS;
    for (const t of [-reach, 0, reach]) circles.push({ x: x + ux * t, z: z + uz * t, r: BENCH_RADIUS });
  }
  for (const { x, z, heading, bike } of hoops) {
    // A bike runs the same way as its hoop: out from the wall towards the street.
    const fx = Math.sin(heading), fz = Math.cos(heading);
    for (const t of bike ? [-BIKE_ENDS, BIKE_ENDS] : [0]) circles.push({ x: x + fx * t, z: z + fz * t, r: HOOP_RADIUS });
  }
  return circles;
}

const CELL = 16;

/** The street furniture (and the street-light poles and play equipment: see `playAndPoles.ts`), filed by grid square, so the car only checks what's near it. */
export class FurnitureIndex {
  private readonly grid = new Map<string, (Circle & { there?: () => boolean })[]>();

  constructor(circles: readonly Circle[] = []) {
    this.add(circles);
  }

  /** Files more things to bump off: the playgrounds' equipment, say, once it has been placed. `there` says whether they're there just now, for things that come and go. */
  add(circles: readonly Circle[], there?: () => boolean): void {
    for (const each of circles) {
      const c = there ? { ...each, there } : each;
      const key = `${Math.floor(c.x / CELL)},${Math.floor(c.z / CELL)}`;
      const list = this.grid.get(key);
      if (list) list.push(c);
      else this.grid.set(key, [c]);
    }
  }

  /** How to move a round part of the car (at x, z) clear of the furniture: null if it touches none. */
  push(x: number, z: number, radius: number): Push | null {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cz - 1; j <= cz + 1; j++) {
        for (const c of this.grid.get(`${i},${j}`) ?? []) {
          const push = !c.there || c.there() ? pushOutOfCircle(x, z, radius, c) : null;
          if (push) return push;
        }
      }
    }
    return null;
  }
}
