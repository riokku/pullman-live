import type { MapData } from './data';

/**
 * How busy each part of town is, worked out from the map: shops, cafés and
 * bars count most, then campus buildings, dorms, offices, shops' buildings and
 * car parks; houses count for nothing. The made-up traffic and people out
 * walking gather where it's busy and thin out where it's quiet (see `ambient.ts`).
 * 1 unit = 1 m.
 */

/** Something that draws people, and how strongly. */
export interface Draw { x: number; z: number; pull: number }

/** A place on the map (a shop, café, bar, bank and so on) pulls this much... */
const PLACE_PULL = 1;
/** ...and buildings of these kinds this much each. */
const BUILDING_PULL: Record<string, number> = {
  university: 0.6, retail: 0.6, commercial: 0.6, office: 0.5, dormitory: 0.5, stadium: 0.6,
  sports_hall: 0.4, school: 0.4, hospital: 0.5, hotel: 0.4, apartments: 0.12,
};
/** A car park pulls this much. */
const PARKING_PULL = 0.3;
/** Each draw reaches this far (metres), fading to nothing at the edge... */
const REACH = 200;
/** ...and this much pull nearby makes a spot about two-thirds as busy as it gets. */
const BUSY_AT = 5;
/** Grid squares for finding draws quickly (metres). */
const CELL = REACH;

/** The draws on a map: its places, its busier kinds of building and its car parks. */
export function drawsOf(map: Pick<MapData, 'places' | 'buildings' | 'areas'>): Draw[] {
  const draws: Draw[] = map.places.map((p) => ({ x: p.x, z: p.z, pull: PLACE_PULL }));
  for (const b of map.buildings) {
    const pull = BUILDING_PULL[b.k];
    if (pull) draws.push({ ...middleOf(b.p), pull });
  }
  for (const a of map.areas) if (a.k === 'parking') draws.push({ ...middleOf(a.p), pull: PARKING_PULL });
  return draws;
}

function middleOf(points: number[]): { x: number; z: number } {
  let x = 0, z = 0;
  const n = points.length / 2;
  for (let i = 0; i < points.length; i += 2) { x += points[i]; z += points[i + 1]; }
  return { x: x / n, z: z / n };
}

/** Answers how busy any spot is: 0 where nothing draws people, towards 1 in the busiest parts of town. */
export class Busyness {
  private readonly cells = new Map<string, Draw[]>();

  constructor(draws: readonly Draw[]) {
    for (const d of draws) {
      const key = `${Math.floor(d.x / CELL)},${Math.floor(d.z / CELL)}`;
      const list = this.cells.get(key);
      if (list) list.push(d); else this.cells.set(key, [d]);
    }
  }

  /** How busy (x, z) is, 0 to 1. */
  at(x: number, z: number): number {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    let pull = 0;
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let k = cz - 1; k <= cz + 1; k++) {
        for (const d of this.cells.get(`${i},${k}`) ?? []) {
          const away = Math.hypot(d.x - x, d.z - z);
          if (away < REACH) pull += d.pull * (1 - away / REACH);
        }
      }
    }
    return 1 - Math.exp(-pull / BUSY_AT);
  }
}

/** Even the quietest area keeps this share of the traffic and people... */
const QUIET_SHARE = 0.35;
/** ...and an area this busy on average (over its streets or paths) gets all of them. */
const FULL_AT = 0.4;

/** What share of the cars (or people) out at this time of day to show around the view, from how busy its streets are on average (0 to 1). */
export function crowdShare(averageBusy: number): number {
  return Math.min(1, QUIET_SHARE + (1 - QUIET_SHARE) * averageBusy / FULL_AT);
}

/** Picks one of `weights` at random, in proportion to its weight (`roll` 0 to 1); -1 if there are none. */
export function pickWeighted(weights: readonly number[], roll: number): number {
  let total = 0;
  for (const w of weights) total += w;
  if (!(total > 0)) return weights.length ? Math.min(weights.length - 1, Math.floor(roll * weights.length)) : -1;
  let left = roll * total;
  for (let i = 0; i < weights.length; i++) {
    left -= weights[i];
    if (left < 0) return i;
  }
  return weights.length - 1;
}
