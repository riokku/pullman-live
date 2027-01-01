import { hashString, seededRandom } from './random';
import { YARD_THINGS, type YardSpot } from './yardOrnaments';
import type { YardThing } from './yardShapes';

/**
 * What's on the grass round the apartment buildings, where most of Pullman's students live
 * (decision 0314): dumpsters, mailboxes and bike racks, and what people do outside in the warm
 * months. All made up, but the same on every visit.
 */

/** How far out from the walls things stand (m): clear of the balconies and bushes, and not in the next building's yard. */
const NEAR_WALL = 3.4, FAR_WALL = 11;
/** How near asphalt a dumpster must be (m), so the truck can reach it. */
const TRUCK = 3.5;
/** Neighbouring buildings share these: never two within this far of each other (m). */
const SHARED: Partial<Record<YardThing, number>> = { dumpster: 45, mailboxes: 40, dogbags: 40, volleyball: 50, couch: 25 };
/** The chance of each of these at a building. */
const USEFUL: readonly [YardThing, number][] = [['dumpster', 0.6], ['bikerack', 0.85], ['mailboxes', 0.45], ['dogbags', 0.35]];
/** What people do outside, likeliest first, with how likely each is next to the others. */
const FUN: readonly [YardThing, number][] = [['barbecue', 4], ['picnic', 4], ['couch', 3], ['cornhole', 3], ['hammock', 3], ['volleyball', 2]];
/** One thing to do for about every this many metres of wall, up to this many. */
const WALL_EACH = 28, MOST_FUN = 4;
/** In this share of places where something's put away for the winter, there's a snowman instead. */
const SNOWMAN = 0.4;
const TRIES = 30;
/** Things are drawn this much bigger than life. */
const BIGGER = 1.3;

/**
 * @param outlines each apartment building's outline: x, z, x, z and so on
 * @param open whether there's nothing else at a spot (no building, walk, tree, bush or street)
 * @param asphalt whether a spot is somewhere a truck can drive
 */
export function apartmentSpots(outlines: readonly (readonly number[])[], open: (x: number, z: number) => boolean, asphalt: (x: number, z: number) => boolean): YardSpot[] {
  const spots: YardSpot[] = [], taken = new Map<string, { x: number; z: number; room: number }[]>();
  const square = (x: number, z: number, i = 0, j = 0) => `${Math.floor(x / 14) + i},${Math.floor(z / 14) + j}`;
  const clear = (x: number, z: number, room: number) => {
    for (const reach of room > 2 ? [room / 2, room] : [room]) for (let a = 0; a < 8; a++) if (!open(x + Math.cos(a * Math.PI / 4) * reach, z + Math.sin(a * Math.PI / 4) * reach)) return false;
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const t of taken.get(square(x, z, i, j)) ?? []) if (Math.hypot(t.x - x, t.z - z) < t.room + room + 0.5) return false;
    return open(x, z);
  };
  for (const p of outlines) {
    const walls = wallsOf(p), around = walls.reduce((sum, w) => sum + w.long, 0);
    if (around < 24) continue;
    const rand = seededRandom(hashString(`apartments:${Math.round(p[0])}:${Math.round(p[1])}`));
    const put = (kind: YardThing): YardSpot | null => {
      const room = YARD_THINGS[kind].room * BIGGER;
      for (let t = 0; t < TRIES; t++) {
        // Somewhere along the walls, and out from there.
        let along = rand() * around, i = 0;
        while (i < walls.length - 1 && along > walls[i].long) along -= walls[i++].long;
        const { x0, z0, dx, dz, nx, nz } = walls[i], out = Math.max(NEAR_WALL, room + 0.8) + rand() * (FAR_WALL - NEAR_WALL);
        const x = x0 + dx * along + nx * out, z = z0 + dz * along + nz * out;
        if (!clear(x, z, room) || spots.some((s) => s.kind === kind && Math.hypot(s.x - x, s.z - z) < (SHARED[kind] ?? 0))) continue;
        let heading = Math.atan2(nx, nz) + (kind === 'bikerack' || kind === 'mailboxes' ? 0 : (rand() - 0.5) * 0.9);
        if (kind === 'dumpster') {
          const way = Array.from({ length: 8 }, (_, a) => a * Math.PI / 4).find((a) => asphalt(x + Math.sin(a) * (room + TRUCK), z + Math.cos(a) * (room + TRUCK)));
          if (way === undefined) continue;
          heading = way;
        }
        const spot = { kind, x, z, heading }, key = square(x, z);
        taken.set(key, [...taken.get(key) ?? [], { x, z, room }]);
        spots.push(spot);
        return spot;
      }
      return null;
    };
    for (const [kind, chance] of USEFUL) if (rand() < chance) put(kind);
    for (let n = Math.min(MOST_FUN, Math.round(around / WALL_EACH)); n > 0; n--) {
      const spot = put(weighted(FUN, rand()));
      if (spot && rand() < SNOWMAN) spots.push({ ...spot, kind: 'snowman' });
    }
  }
  return spots;
}

interface Wall { x0: number; z0: number; /** Along the wall. */ dx: number; dz: number; /** Out from the building. */ nx: number; nz: number; long: number }

function wallsOf(p: readonly number[]): Wall[] {
  const walls: Wall[] = [];
  let area = 0;
  for (let i = 0; i + 3 < p.length; i += 2) area += p[i] * p[i + 3] - p[i + 2] * p[i + 1];
  const way = Math.sign(area) || 1;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const long = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
    if (long < 0.1) continue;
    const dx = (p[i + 2] - p[i]) / long, dz = (p[i + 3] - p[i + 1]) / long;
    walls.push({ x0: p[i], z0: p[i + 1], dx, dz, nx: dz * way, nz: -dx * way, long });
  }
  return walls;
}

function weighted<T>(list: readonly (readonly [T, number])[], r: number): T {
  let left = r * list.reduce((sum, [, w]) => sum + w, 0);
  for (const [item, w] of list) if ((left -= w) < 0) return item;
  return list[list.length - 1][0];
}
