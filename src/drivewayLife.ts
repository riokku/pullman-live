import type { Driveway } from './driveways';
import { DRIVEWAY_WIDTH, distancesAlong } from './driveways';
import { type ParkedCar, PARKED_COLOURS, PARKED_LENGTH, shareAt } from './parkedCars';
import { hashString, seededRandom } from './random';
import type { YardSpot } from './yardOrnaments';

/**
 * What's on the town's driveways (decision 0312): cars home from work, a fishing boat on its
 * trailer, chalk drawings, a basketball hoop beside the garage, and a shovel in a heap of snow.
 * All made up, but the same on every visit.
 */

/** A car stops this far short of the house, and this far from the curb, clear of the sidewalk (m). */
const FROM_HOUSE = 0.7, FROM_CURB = 2.6;
/** Two cars nose to tail stand this far apart (m), and a driveway this wide takes two side by side. */
const GAP = 0.9, DOUBLE = 5;
/** The share of driveways with a car by the house; of long or wide ones with a second; and of empty ones with a boat. */
const HOME = 0.58, SECOND = 0.4, BOAT = 0.12;
const HOOP = 0.16, CHALK = 0.3, SHOVEL = 0.5;
/** A saloon, hatchback or pickup: more pickups than in the lots. */
const LOOKS = [0.36, 0.34, 0.3];
/** How much of a driveway a boat and its trailer, and a chalk drawing, take up (m). */
const BOAT_LONG = 6, CHALK_LONG = 3;

export interface DrivewayLife { cars: ParkedCar[]; things: YardSpot[] }

interface Place { x: number; z: number; /** Towards the curb. */ outX: number; outZ: number }

/**
 * @param clear whether a car can stand at a place, pointing (inX, inZ): no tree, post, path or building there
 * @param within how far off a car is still drawn (m)
 * @param share how many of the cars to keep (0 to 1): fewer on phones
 */
export function drivewayLife(driveways: readonly Driveway[], clear: (x: number, z: number, inX: number, inZ: number) => boolean, within: number, share = 1): DrivewayLife {
  const cars: ParkedCar[] = [], things: YardSpot[] = [];
  const near = new Map<string, Place[]>();
  const square = (x: number, z: number, i = 0, j = 0) => `${Math.floor(x / 6) + i},${Math.floor(z / 6) + j}`;
  /** Takes a place for something, unless another driveway's car or boat is there already. */
  const take = (p: Place): boolean => {
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const o of near.get(square(p.x, p.z, i, j)) ?? []) {
      const dx = o.x - p.x, dz = o.z - p.z;
      if (Math.abs(dx * p.outX + dz * p.outZ) < PARKED_LENGTH + 0.5 && Math.abs(dx * p.outZ - dz * p.outX) < 2.2) return false;
    }
    const key = square(p.x, p.z), list = near.get(key);
    if (list) list.push(p); else near.set(key, [p]);
    return true;
  };
  for (const way of driveways) {
    const line = way.line ?? [way.x0, way.z0, way.x1, way.z1], along = distancesAlong(line), long = along[along.length - 1], wide = way.width ?? DRIVEWAY_WIDTH;
    const rand = seededRandom(hashString(`driveway:${Math.round(way.x0 * 4)}:${Math.round(way.z0 * 4)}`));
    // Always the same number of draws, so one thing's change never moves another.
    const [home, kept, second, boat, hoop, chalk, shovel, side, ...more] = Array.from({ length: 20 }, rand);
    const room = long - FROM_HOUSE - FROM_CURB, two = wide >= DOUBLE;
    /** The middle of something `length` long, its near end `from` metres from the house, `aside` from the middle: if the driveway's straight there. */
    const place = (from: number, length: number, aside = 0): Place | null => {
      const a = pointAt(line, along, from), b = pointAt(line, along, from + length), m = pointAt(line, along, from + length / 2), d = Math.hypot(b.x - a.x, b.z - a.z);
      if (from + length > long - FROM_CURB || d < length * 0.985) return null;
      const outX = (b.x - a.x) / d, outZ = (b.z - a.z) / d;
      return { x: m.x - outZ * aside, z: m.z + outX * aside, outX, outZ };
    };
    const park = (p: Place | null, n: number): boolean => {
      const [look, colour, turned, askew] = more.slice(n * 4);
      if (!p || !clear(p.x, p.z, -p.outX, -p.outZ) || !take(p)) return false;
      // (Nose to the house, mostly.)
      if (kept < share) cars.push({
        x: p.x, z: p.z, heading: Math.atan2(-p.outX, -p.outZ) + (turned < 0.18 ? Math.PI : 0) + (askew - 0.5) * 0.08,
        look: shareAt(LOOKS, look), colour: PARKED_COLOURS[shareAt(PARKED_COLOURS.map((c) => c[1]), colour)][0], within,
      });
      return true;
    };
    const aside = two ? (wide / 4) * (side < 0.5 ? -1 : 1) : 0;
    let used = 0;
    if (room >= PARKED_LENGTH && home < HOME) {
      if (park(place(FROM_HOUSE, PARKED_LENGTH, aside), 0)) used = PARKED_LENGTH + GAP;
      if (used && second < SECOND) {
        if (two) park(place(FROM_HOUSE, PARKED_LENGTH, -aside), 1);
        else if (park(place(FROM_HOUSE + used, PARKED_LENGTH), 1)) used *= 2;
      }
    } else if (boat < BOAT) {
      const p = place(FROM_HOUSE, BOAT_LONG, aside);
      if (p && clear(p.x, p.z, -p.outX, -p.outZ) && take(p)) { used = BOAT_LONG; things.push({ kind: 'boat', x: p.x, z: p.z, heading: Math.atan2(p.outX, p.outZ) }); }
    }
    // Chalk shows on concrete and asphalt, on what's left of the driveway.
    if (chalk < CHALK && way.surface !== 'gravel') {
      const p = place(FROM_HOUSE + used + 0.4, CHALK_LONG);
      if (p) things.push({ kind: 'chalk', x: p.x, z: p.z, heading: Math.atan2(p.outX, p.outZ) });
    }
    const beside = (from: number, out: number, which: number) => place(from, 1, which * (wide / 2 + out));
    const left = side * 2 % 1 < 0.5 ? -1 : 1;
    if (hoop < HOOP && way.surface !== 'gravel') {
      const p = beside(Math.min(3.5, long / 3), 0.5, left);
      // Facing in over the driveway.
      if (p) things.push({ kind: 'hoop', x: p.x, z: p.z, heading: Math.atan2(p.outZ * left, -p.outX * left) });
    }
    if (shovel < SHOVEL) {
      const p = beside(Math.max(0.5, long - FROM_CURB - 2.5), 0.8, -left);
      if (p) things.push({ kind: 'shovel', x: p.x, z: p.z, heading: Math.atan2(p.outX, p.outZ) });
    }
  }
  return { cars, things };
}

function pointAt(line: readonly number[], along: readonly number[], d: number): { x: number; z: number } {
  let i = 1;
  while (i < along.length - 1 && along[i] < d) i++;
  const t = (d - along[i - 1]) / (along[i] - along[i - 1] || 1), k = i * 2;
  return { x: line[k - 2] + (line[k] - line[k - 2]) * t, z: line[k - 1] + (line[k + 1] - line[k - 1]) * t };
}
