import { ROAD_LIFT } from './curbs';
import type { FlatPoints, MapRoad } from './data';
import { distanceToSegment, SpatialGrid, stretchGrid } from './lines';
import { type ParkedCar, PARKED_COLOURS, PARKED_LENGTH, PARKED_WIDTH, shareAt } from './parkedCars';
import { hashString, seededRandom } from './random';

/**
 * College Hill's streets at their real widths, with cars parked along their curbs (decision 0391).
 * Which side cars park on, where and how many were read off aerial photos (looked at, never copied).
 */

/** Curb to curb (metres), measured on the aerial photo, where the map only guesses 7 or 9. `within` (west, north, east, south) is where a figure holds, if it isn't the whole street. */
const STREET_WIDTHS: readonly { street: string; w: number; within?: readonly [number, number, number, number] }[] = [
  { street: 'Northeast Maiden Lane', w: 9.6 },
  { street: 'Northeast Campus Street', w: 9.8, within: [300, -400, 850, 0] },
  { street: 'Northeast Colorado Street', w: 9.5, within: [355, -500, 800, -200] },
  { street: 'Northeast California Street', w: 9.4 },
  { street: 'Northeast Kamiaken Street', w: 10.2, within: [-98, -182, -33, -87] },
  { street: 'Northeast Oak Street', w: 9 },
  { street: 'Northeast Ruby Street', w: 7.6, within: [343, -337, 452, -173] },
  { street: 'Northeast Ruby Street', w: 9 },
  { street: 'Northeast Thatuna Street', w: 9 },
  { street: 'Northeast Lake Street', w: 8.8 },
  { street: 'Northeast Monroe Street', w: 8 },
  { street: 'Northeast C Street', w: 7.6 },
  { street: 'Northeast D Street', w: 7.8 },
];

/** Gives College Hill's streets their measured widths, before anything reads them. */
export function widenStreets(roads: MapRoad[]): void {
  for (const road of roads) {
    if (road.k !== 'minor' || !road.n) continue;
    const real = STREET_WIDTHS.find(({ street, within }) => street === road.n && (!within ||
      road.p.every((v, i) => (i % 2 ? v >= within[1] && v <= within[3] : v >= within[0] && v <= within[2]))));
    if (real) road.w = real.w;
  }
}

/**
 * A stretch of curb cars park along, from one end to the other (x, z): on which side, going that
 * way, and how full it was (0 to 1). On a `slant` they stand nose to the curb instead of along it.
 */
interface CurbStretch { street: string; from: readonly [number, number]; to: readonly [number, number]; side: 'left' | 'right'; full: number; slant?: true }

const at = (street: string, side: 'left' | 'right', full: number, x0: number, z0: number, x1: number, z1: number, slant?: true): CurbStretch =>
  ({ street: `Northeast ${street}`, side, full, from: [x0, z0], to: [x1, z1], ...(slant && { slant }) });

// (Lower Maiden Lane and Colorado Street from Monroe to B Street have parked cars too, but the buses' own line runs right there.)
export const CURB_STRETCHES: readonly CurbStretch[] = [
  at('Maple Street', 'right', 0.6, 0, -45, 50, -123),
  at('Maple Street', 'right', 0.65, 59, -137, 100, -201),
  at('Maple Street', 'right', 0.6, 105, -210, 146, -272),
  at('Maple Street', 'right', 0.75, 161, -296, 201, -356),
  at('Maple Street', 'left', 0.7, 255, -532, 291, -581),
  at('Maiden Lane', 'right', 0.5, 216, -167, 317, -183),
  at('Campus Street', 'right', 0.85, 226, -358, 288, -320),
  at('Campus Street', 'right', 0.45, 320, -300, 378, -265),
  at('Campus Street', 'right', 0.55, 415, -246, 480, -197),
  at('Campus Street', 'right', 0.5, 499, -183, 615, -122),
  at('Campus Street', 'left', 0.55, 720, -131, 752, -140),
  at('Ash Street', 'left', 0.45, 57, -238, 95, -214),
  at('Ash Street', 'left', 0.8, 114, -201, 180, -160),
  at('Colorado Street', 'right', 0.5, 330, -409, 345, -399),
  at('Colorado Street', 'right', 0.9, 361, -389, 437, -343),
  at('Colorado Street', 'right', 0.8, 456, -333, 522, -289),
  at('Colorado Street', 'left', 0.8, 706, -275, 765, -272),
  at('B Street', 'right', 0.65, 701, -385, 696, -283),
  at('California Street', 'left', 0.85, 559, -420, 689, -413, true),
  at('Ruby Street', 'left', 0.55, 349, -182, 386, -241),
  at('Ruby Street', 'left', 0.4, 411, -279, 438, -321),
  at('Ruby Street', 'left', 0.8, 463, -354, 494, -404, true),
  at('Kamiaken Street', 'left', 0.7, -77, -117, -41, -172),
  at('Kamiaken Street', 'right', 0.65, -88, -100, -57, -145),
  at('Oak Street', 'left', 0.55, 184, -272, 225, -246),
  at('Oak Street', 'left', 0.75, 271, -216, 315, -188),
  at('Oak Street', 'left', 0.95, 354, -171, 418, -124),
  at('Oak Street', 'left', 0.9, 438, -109, 520, -47),
  at('C Street', 'left', 0.75, 755, -541, 763, -508),
  at('C Street', 'left', 0.75, 773, -483, 791, -450),
  at('C Street', 'left', 0.6, 792, -441, 781, -337),
  at('D Street', 'right', 0.65, 795, -598, 850, -470),
  at('D Street', 'right', 0.75, 851, -464, 862, -381),
  at('D Street', 'right', 0.55, 860, -355, 856, -297),
  at('A Street', 'right', 0.8, 617, -291, 620, -341),
  at('A Street', 'right', 0.85, 621, -364, 624, -401),
  at('Spaulding Street', 'left', 0.55, -21, -173, 29, -141),
  at('Linden Street', 'left', 0.85, 525, -235, 683, -226),
  at('Howard Street', 'right', 0.4, 332, -490, 456, -490),
  at('Garfield Street', 'right', 0.4, 475, -546, 525, -546),
  at('Michigan Street', 'right', 0.35, 459, -682, 507, -682),
  at('Michigan Street', 'right', 0.5, 582, -683, 600, -683),
  at('Indiana Street', 'right', 0.85, 468, -541, 469, -506),
  at('Indiana Street', 'left', 0.35, 447, -735, 447, -700),
  at('Indiana Street', 'left', 0.6, 447, -582, 448, -560),
  at('Lake Street', 'left', 0.85, 894, -386, 929, -384),
  at('Lake Street', 'left', 0.55, 936, -400, 914, -550),
  at('Lake Street', 'left', 0.85, 914, -598, 920, -653),
  at('Lake Street', 'right', 0.5, 921, -697, 927, -757),
  // (Not the steep block north of Garfield Street: that's a food fight's battlefield.)
  at('Monroe Street', 'right', 0.75, 438, -122, 475, -179),
  at('Monroe Street', 'right', 0.85, 492, -204, 507, -226),
  at('Monroe Street', 'right', 0.65, 536, -298, 544, -405),
  at('Monroe Street', 'left', 0.75, 542, -430, 542, -460),
  at('Monroe Street', 'left', 0.6, 542, -473, 542, -533),
  at('Gray Lane', 'left', 0.55, 285, -87, 361, -31),
  at('Morton Street', 'left', 0.25, 86, 30, 140, -5),
];

/** From one parked car to the next along the curb, and between slanted ones (metres). */
const EVERY = 6, EVERY_SLANTED = 3.3;
/** A car's side is this far from the curb's face (metres). */
const OFF_CURB = 0.25;
/** Slanted cars stand at this angle to the street. */
const SLANT = (55 * Math.PI) / 180;
/** Kept clear of the edge of a street or lane coming in, a driveway's side, a bus stop and a hydrant (metres). */
const CLEAR = { street: 5, lane: 1.2, driveway: 0.7, stop: 15, hydrant: 4 };
/** From the middle of a bus's line to a parked car's middle (metres): half of each, and a little over. */
const BUS_ROOM = 2.5;

/** A place at the curb for one car: its middle, the way its nose points (unit), and how likely it is to be taken. */
export interface CurbSpot { x: number; z: number; inX: number; inZ: number; full: number }

/** Half of how much room across the street a car at the curb takes. */
const halfAcross = (slant: boolean): number => (slant ? (PARKED_LENGTH * Math.sin(SLANT) + PARKED_WIDTH * Math.cos(SLANT)) / 2 : PARKED_WIDTH / 2);

/** What the parked cars keep clear of, besides the streets themselves. */
export interface CurbSurroundings {
  driveways: readonly { x0: number; z0: number; x1: number; z1: number; width: number }[];
  stops: readonly { x: number; z: number }[];
  hydrants: readonly { x: number; z: number }[];
  busLines: readonly FlatPoints[];
}

/** Every place at the curb a car may stand. */
export function curbSpots(roads: readonly MapRoad[], around: CurbSurroundings, stretches: readonly CurbStretch[] = CURB_STRETCHES): CurbSpot[] {
  const others = stretchGrid(roads.flatMap((r, owner) => (r.k === 'path' ? [] : [{ p: r.p, half: r.w / 2 + CLEAR.street, owner }])));
  const buses = stretchGrid(around.busLines.map((p, owner) => ({ p, half: BUS_ROOM, owner })));
  const spots: CurbSpot[] = [];
  for (const { street, from, to, side, full, slant } of stretches) {
    const ways = roads.filter((r) => r.n === street && r.k !== 'path');
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]), ux = (to[0] - from[0]) / long, uz = (to[1] - from[1]) / long;
    let last: CurbSpot | null = null;
    for (let d = 0; d <= long; d += 0.5) {
      const on = nearest(ways, from[0] + ux * d, from[1] + uz * d);
      if (!on) continue;
      // Along the street the way the stretch goes, and out to the curb (right of that is (-dz, dx)).
      const same = on.dx * ux + on.dz * uz > 0 ? 1 : -1, hand = side === 'right' ? 1 : -1;
      const ax = on.dx * same, az = on.dz * same, ox = -az * hand, oz = ax * hand;
      const out = on.road.w / 2 - OFF_CURB - halfAcross(slant === true);
      const x = on.x + ox * out, z = on.z + oz * out;
      if (last && Math.hypot(x - last.x, z - last.z) < (slant ? EVERY_SLANTED : EVERY)) continue;
      // They face the way that side of the street drives.
      const way = on.road.o ? on.road.o * same : hand, fx = ax * way, fz = az * way;
      const spot: CurbSpot = slant
        ? { x, z, inX: fx * Math.cos(SLANT) + ox * Math.sin(SLANT), inZ: fz * Math.cos(SLANT) + oz * Math.sin(SLANT), full }
        : { x, z, inX: fx, inZ: fz, full };
      const ends = [-1, 0, 1].map((e) => [x + ax * e * (slant ? 1.5 : PARKED_LENGTH / 2), z + az * e * (slant ? 1.5 : PARKED_LENGTH / 2)] as const);
      const blocked = ends.some(([ex, ez]) =>
        others.at(ex, ez).some((s) => {
          const r = roads[s.owner];
          return r.n !== street && distanceToSegment(ex, ez, s.x0, s.z0, s.x1, s.z1) < r.w / 2 + (r.k === 'service' ? CLEAR.lane : CLEAR.street);
        }) ||
        buses.at(ex, ez).some((s) => distanceToSegment(ex, ez, s.x0, s.z0, s.x1, s.z1) < BUS_ROOM) ||
        around.driveways.some((w) => distanceToSegment(ex, ez, w.x0, w.z0, w.x1, w.z1) < w.width / 2 + CLEAR.driveway)) ||
        opensOnto(around.driveways, x, z, ax, az, ox, oz) ||
        around.stops.some((s) => Math.hypot(s.x - x, s.z - z) < CLEAR.stop) ||
        around.hydrants.some((h) => Math.hypot(h.x - x, h.z - z) < CLEAR.hydrant);
      if (blocked) continue;
      spots.push(spot);
      last = spot;
    }
  }
  return spots;
}

/** Whether a driveway's end comes out to the curb where a car at (x, z) would stand: it stops at the sidewalk, short of the car. */
function opensOnto(driveways: CurbSurroundings['driveways'], x: number, z: number, ax: number, az: number, ox: number, oz: number): boolean {
  return driveways.some((w) => [[w.x0, w.z0], [w.x1, w.z1]].some(([ex, ez]) => {
    const along = (ex - x) * ax + (ez - z) * az, out = (ex - x) * ox + (ez - z) * oz;
    return out > 0 && out < 6 && Math.abs(along) < w.width / 2 + PARKED_LENGTH / 2 + CLEAR.driveway - 0.4;
  }));
}

function nearest(ways: readonly MapRoad[], x: number, z: number): { road: MapRoad; x: number; z: number; dx: number; dz: number } | null {
  let best: { road: MapRoad; x: number; z: number; dx: number; dz: number } | null = null, near = 12;
  for (const road of ways) for (let i = 0; i + 3 < road.p.length; i += 2) {
    const [x0, z0, x1, z1] = road.p.slice(i, i + 4), dx = x1 - x0, dz = z1 - z0, long = Math.hypot(dx, dz) || 1;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (long * long)));
    const d = Math.hypot(x - x0 - dx * t, z - z0 - dz * t);
    if (d < near) { near = d; best = { road, x: x0 + dx * t, z: z0 + dz * t, dx: dx / long, dz: dz / long }; }
  }
  return best;
}

/** Saloons, hatchbacks and pickups, as in the lots. */
const LOOKS = [0.4, 0.38, 0.22];

/** Parks the cars: the same ones on every visit. */
export function parkAtCurbs(spots: readonly CurbSpot[], clear: (x: number, z: number, inX: number, inZ: number) => boolean, share = 1): ParkedCar[] {
  return spots.flatMap((s) => {
    const rand = seededRandom(hashString(`curb:${Math.round(s.x)}:${Math.round(s.z)}`));
    const [taken, kept, look, colour, along, askew] = Array.from({ length: 6 }, rand);
    if (taken >= s.full || kept >= share || !clear(s.x, s.z, s.inX, s.inZ)) return [];
    const a = (along - 0.5) * 0.5;
    return [{
      x: s.x + s.inX * a, z: s.z + s.inZ * a, lift: ROAD_LIFT.minor, heading: Math.atan2(s.inX, s.inZ) + (askew - 0.5) * 0.05,
      look: shareAt(LOOKS, look), colour: PARKED_COLOURS[shareAt(PARKED_COLOURS.map((c) => c[1]), colour)][0],
    }];
  });
}

/** A moving car leaves this much between itself and a parked one (metres), and starts moving over this far before it. */
const GAP = 0.35, MOVE_OVER = 11;
/** Nobody overtakes with a car parked on the other side within this far ahead (metres). */
const NO_PASSING = 140;

/** The cars parked at the curbs, for the traffic to go round. */
export class CurbsideCars {
  private readonly near = new SpatialGrid<ParkedCar>(16);

  constructor(private readonly cars: readonly ParkedCar[]) {
    for (const c of cars) this.near.add(c.x - MOVE_OVER - 3, c.z - MOVE_OVER - 3, c.x + MOVE_OVER + 3, c.z + MOVE_OVER + 3, c);
  }

  /** The furthest right of its street's line a car `half` wide each way can be at (x, z) on that line, heading (dx, dz), without touching a parked one. */
  roomRight(x: number, z: number, dx: number, dz: number, half: number): number {
    let room = Infinity;
    for (const c of this.near.at(x, z)) {
      const ahead = (c.x - x) * dx + (c.z - z) * dz, right = -(c.x - x) * dz + (c.z - z) * dx;
      if (ahead < -5 || ahead > MOVE_OVER || right < 0 || right > 7) continue;
      const along = Math.abs(Math.sin(c.heading) * dx + Math.cos(c.heading) * dz), across = Math.sqrt(Math.max(0, 1 - along * along));
      room = Math.min(room, right - (PARKED_LENGTH * across + PARKED_WIDTH * along) / 2 - GAP - half);
    }
    return room;
  }

  /** Whether a car's parked on the left of the street ahead of (x, z), heading (dx, dz): no room to overtake. */
  onLeft(x: number, z: number, dx: number, dz: number): boolean {
    return this.cars.some((c) => {
      const ahead = (c.x - x) * dx + (c.z - z) * dz, left = (c.x - x) * dz - (c.z - z) * dx;
      return ahead > -5 && ahead < NO_PASSING && left > 0 && left < 10;
    });
  }
}
