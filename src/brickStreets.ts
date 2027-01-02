import type { FlatPoints, MapData, MapPlace, MapRoad } from './data';

/**
 * Pullman's last brick streets (decision 0393): one block of Palouse Street and the block of Maple
 * Street round the corner from it. Laid in 1913 and on the National Register of Historic Places
 * since 2014. `roads.ts` paints them.
 */

/** Where the bricks run along each street (metres from the corner the two share), read off an aerial photo. */
const BRICK: readonly { street: string; metres: number }[] = [
  { street: 'Northeast Palouse Street', metres: 88 },
  { street: 'Northeast Maple Street', metres: 101 },
];
/** The corner they share. */
export const BRICK_CORNER: readonly [number, number] = [-74.7, 57.1];

/** A street's line in its pieces: its bricks, and the asphalt past their end. */
export function paving(road: MapRoad): { p: FlatPoints; brick: boolean }[] {
  const n = road.p.length, here = (i: number) => Math.hypot(road.p[i] - BRICK_CORNER[0], road.p[i + 1] - BRICK_CORNER[1]) < 1;
  const bricks = BRICK.find((b) => b.street === road.n), last = here(n - 2);
  if (!bricks || !(here(0) || last)) return [{ p: road.p, brick: false }];
  const points = Array.from({ length: n / 2 }, (_, i) => [road.p[i * 2], road.p[i * 2 + 1]]);
  if (last) points.reverse();
  let left = bricks.metres;
  for (let i = 1; i < points.length; i++) {
    const [x0, z0] = points[i - 1], [x1, z1] = points[i], long = Math.hypot(x1 - x0, z1 - z0);
    if (long < left) { left -= long; continue; }
    const t = left / long, cut = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
    const line = (part: number[][]) => (last ? part.reverse() : part).flat();
    return [{ p: line([...points.slice(0, i), cut]), brick: true }, { p: line([cut, ...points.slice(i)]), brick: false }];
  }
  return [{ p: road.p, brick: true }];
}

/** Their sign on the map, on the grass at the corner. */
export const BRICK_ROAD: MapPlace = {
  n: 'Palouse Street Brick Road', k: 'historic_street', x: -66, z: 64.5,
  about: 'The last brick streets in Pullman. This block of Palouse Street and the one round the corner on Maple Street were laid in 1913, and have been on the National Register of Historic Places since 2014.',
  w: 'https://en.wikipedia.org/wiki/Star_Route_and_Palouse_Street_Brick_Road',
};

/** Puts the sign on the map, after the places OpenStreetMap has. */
export function addBrickRoad(map: Pick<MapData, 'places'>): void {
  map.places.push(BRICK_ROAD);
}
