import type { FlatPoints } from './data';

/**
 * The round islands in the middle of some dead-end streets' turning circles. Every one of the 99
 * circles OpenStreetMap marks was looked at in an aerial photo: these seven have an island, and
 * four of them are wider than the usual circle. See docs/decisions/0256-yard-polish.md.
 */
export interface CircleIsland {
  /** the street, for people reading */
  name: string;
  /** where the map marks the turning circle */
  turn: [number, number];
  /** the island: its middle and how far it reaches */
  island: { x: number; z: number; r: number; top: 'grass' | 'bark' | 'concrete' };
  /** the asphalt round it, where the photo shows more of it than the usual circle has */
  paved?: { x: number; z: number; r: number };
  /** the tree on it: the survey's own if it found one there, moved to its trunk */
  tree?: { x: number; z: number; height: number; radius: number; kind: 'leafy' | 'spruce' };
}

export const CIRCLE_ISLANDS: readonly CircleIsland[] = [
  { name: 'Earthtone Court', turn: [760.7, 1380.6], island: { x: 760.6, z: 1381.7, r: 3.2, top: 'bark' } },
  { name: 'Carolstar Drive', turn: [511.3, 1409.5], island: { x: 510.9, z: 1411.1, r: 4, top: 'grass' } },
  { name: 'Jamar Street', turn: [934.6, 734.4], island: { x: 934.1, z: 733.9, r: 3, top: 'bark' } },
  { name: 'Nicole Court, west end', turn: [-2631.4, 0.4], island: { x: -2631.7, z: 1.6, r: 8.1, top: 'grass' }, paved: { x: -2631.9, z: 1.6, r: 15.4 }, tree: { x: -2632.9, z: 0.7, height: 4, radius: 1.4, kind: 'spruce' } },
  { name: 'Nicole Court, east end', turn: [-2279.8, 28.1], island: { x: -2280.8, z: 30.7, r: 8, top: 'grass' }, paved: { x: -2280.3, z: 30.3, r: 15.2 }, tree: { x: -2280.8, z: 30, height: 12.6, radius: 4.3, kind: 'leafy' } },
  { name: 'Capri Court', turn: [-2190.9, 92], island: { x: -2191.1, z: 92.6, r: 3.1, top: 'concrete' }, paved: { x: -2191, z: 92.6, r: 13.1 } },
  { name: 'Verona Drive', turn: [-1917.7, 33.5], island: { x: -1918.5, z: 33.6, r: 3.1, top: 'concrete' }, paved: { x: -1918.5, z: 33.5, r: 13 } },
];

/** The circle marked at (x, z), if it has an island. */
export function circleIslandAt(x: number, z: number): CircleIsland | undefined {
  return CIRCLE_ISLANDS.find(({ turn }) => Math.hypot(turn[0] - x, turn[1] - z) < 1);
}

/** An island's edge as an outline of `sides` corners, clockwise from above. */
export function islandOutline({ x, z, r }: { x: number; z: number; r: number }, sides = 32): FlatPoints {
  return Array.from({ length: sides }, (_, i) => (i / sides) * Math.PI * 2).flatMap((a) => [x + Math.cos(a) * r, z + Math.sin(a) * r]);
}

/**
 * Puts each island's tree where the photo shows it: the survey's own, moved there from elsewhere on
 * the island, or a new one where the survey took it for a bush. Five numbers a plant: x, z, height, radius, evergreen.
 */
export function plantCircleIslands(trees: number[], bushes: number[], circles: readonly CircleIsland[] = CIRCLE_ISLANDS): void {
  for (const { island, tree } of circles) {
    if (!tree) continue;
    const on = (list: readonly number[], i: number, x: number, z: number, within: number) => Math.hypot(list[i] - x, list[i + 1] - z) < within;
    for (let i = trees.length - 5; i >= 0; i -= 5) if (on(trees, i, island.x, island.z, island.r)) trees.splice(i, 5);
    for (let i = bushes.length - 5; i >= 0; i -= 5) if (on(bushes, i, tree.x, tree.z, tree.radius + 0.5)) bushes.splice(i, 5);
    trees.push(tree.x, tree.z, tree.height, tree.radius, tree.kind === 'spruce' ? 2 : 0);
  }
}

/** The traffic's way round an island starts and ends this far short of the ring it drives (metres)... */
const RUN_IN = 5;
/** ...which bends every this many degrees, and is left open this far either side of the street (degrees). */
const BEND = 20, OPENING = 40;

/**
 * The streets as the made-up traffic drives them: one that ends at an island stops short of it, and
 * a one-way loop leads round (to the right of the island, as cars drive here) and back up the street.
 * Each loop starts and ends at the last point left of its street.
 *
 * @param keepRight how far to the right of their line cars drive, so they come round midway between island and curb
 */
export function roundIslands(streets: readonly FlatPoints[], keepRight: number, usual: number, circles: readonly CircleIsland[] = CIRCLE_ISLANDS): { streets: FlatPoints[]; loops: FlatPoints[] } {
  const loops: FlatPoints[] = [];
  const cut = streets.map((street) => {
    let p = street;
    for (const { turn: [tx, tz], island, paved } of circles) {
      const n = p.length, first = p[0] === tx && p[1] === tz;
      if (!first && !(p[n - 2] === tx && p[n - 1] === tz)) continue;
      const ring = (island.r + (paved?.r ?? usual)) / 2 - keepRight;
      // From the circle's end outwards, up to the first point well clear of the ring.
      const points = Array.from({ length: n / 2 }, (_, i) => (first ? [p[i * 2], p[i * 2 + 1]] : [p[n - 2 - i * 2], p[n - 1 - i * 2]]));
      const far = points.findIndex(([x, z]) => Math.hypot(x - island.x, z - island.z) > ring + RUN_IN * 2);
      if (far < 0) continue;
      const [fx, fz] = points[far], away = Math.hypot(fx - island.x, fz - island.z), ux = (fx - island.x) / away, uz = (fz - island.z) / away;
      const mouth = [island.x + ux * (ring + RUN_IN), island.z + uz * (ring + RUN_IN)];
      const loop = [fx, fz, ...mouth], start = Math.atan2(uz, ux);
      // Anticlockwise from above: angles run from east (+x) towards south (+z), so they count down.
      for (let turned = OPENING; turned <= 360 - OPENING; turned += BEND) {
        const a = start - (turned * Math.PI) / 180;
        loop.push(island.x + Math.cos(a) * ring, island.z + Math.sin(a) * ring);
      }
      loops.push([...loop, ...mouth, fx, fz]);
      const left = points.slice(far).flat();
      p = first ? left : points.slice(far).reverse().flat();
    }
    return p;
  });
  return { streets: cut, loops };
}
