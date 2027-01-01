import type { ParkingSpace } from './parkedCars';
import { CLEAR_OF_CARS, STADIUM, TAILGATE_WITHIN } from './gameDay';
import type { Tailgater } from './tailgateLife';

/**
 * Motorhomes at the tailgates on game day: where there's room for one, and who's sitting out under
 * its awning. Each parks sideways across three empty spaces, against their far end, with its door
 * and awning to the lane. Only rules, no drawing (that's in motorhomePicture.ts). Distances in metres.
 */
export const MOTORHOME = { long: 7.6, wide: 2.3, high: 3.05, awning: 2.2 };
/** Its middle is this far in from the middle of the spaces, leaving their lane end for the awning. */
export const SET_IN = 1.2;
/** From one motorhome's middle to the next one's, at least, and from it to the nearest canopy's. */
export const MOTORHOMES_APART = 17, CLEAR_OF_CANOPIES = 6.6;
/** Spaces beside each other are about this far apart, give or take. */
const SPACE_WIDE = [2.2, 3.2] as const;

/** Where the motorhomes go: the middle one of three empty spaces side by side, the nearest the stadium first. */
export function motorhomeSpots(spaces: readonly ParkingSpace[], cars: readonly { x: number; z: number }[], most: number): ParkingSpace[] {
  const far = (s: { x: number; z: number }) => Math.hypot(s.x - STADIUM.x, s.z - STADIUM.z), spots: ParkingSpace[] = [];
  const near = cars.filter((car) => far(car) < TAILGATE_WITHIN + 8);
  const empty = spaces.filter((s) => far(s) < TAILGATE_WITHIN + 4 && !near.some((car) => Math.hypot(car.x - s.x, car.z - s.z) < CLEAR_OF_CARS));
  for (const s of [...empty].sort((a, b) => far(a) - far(b))) {
    if (spots.length >= most) break;
    if (spots.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < MOTORHOMES_APART)) continue;
    const beside = (way: 1 | -1) => empty.some((o) => {
      const dx = o.x - s.x, dz = o.z - s.z, across = (dx * s.inZ - dz * s.inX) * way, along = dx * s.inX + dz * s.inZ;
      return across > SPACE_WIDE[0] && across < SPACE_WIDE[1] && Math.abs(along) < 0.6 && o.inX * s.inX + o.inZ * s.inZ > 0.97;
    });
    if (beside(1) && beside(-1)) spots.push(s);
  }
  return spots;
}

/** Whether a space is far enough from every motorhome for a canopy. */
export const clearOfMotorhomes = (s: { x: number; z: number }, homes: readonly { x: number; z: number }[]): boolean => homes.every((h) => Math.hypot(h.x - s.x, h.z - s.z) > CLEAR_OF_CANOPIES);

/** Who's outside a motorhome, as at a canopy (`x` to its left, `z` in towards it from the lane). */
export const UNDER_THE_AWNING: readonly Tailgater[] = [
  { doing: 'sit', x: -2.3, z: -1.0, face: Math.PI - 0.3 },
  { doing: 'sit', x: -1.0, z: -1.0, face: Math.PI + 0.3 },
  { doing: 'drink', x: 0.5, z: -1.5, face: 0.9 },
  { doing: 'eat', x: 1.6, z: -1.3, face: -1.2 },
];
