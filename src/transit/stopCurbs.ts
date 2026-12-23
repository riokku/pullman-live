import type { MapRoad, TransitData } from '../data';
import { distanceToSegment, type SpatialGrid, type Stretch, stretchGrid } from '../lines';
import type { CornerFinder } from '../roundCorners';
import { pointAlong } from './schedule';
import { projectOntoShape } from './track';

/**
 * Pullman Transit gives each stop as a point, and a good few of those points lie in the street or
 * right on its edge. The sign would stand in the traffic, so it steps straight back behind the curb.
 */

/** A sign nearer the asphalt than this (metres) is moved; it then stands `BACK` metres behind the edge. */
const NEAR = 0.5, BACK = 0.9;

/** Moves the stops that stand in a street, or right on its edge, back behind its curb. Returns how many moved. */
export function stopsBehindCurbs(data: Pick<TransitData, 'stops' | 'trips' | 'shapes'>, roads: readonly MapRoad[], corners?: Pick<CornerFinder, 'stepBack'>): number {
  const streets = stretchGrid(roads.filter((r) => r.k !== 'path').map((r, owner) => ({ p: r.p, half: r.w / 2 + BACK, owner })));
  let moved = 0;
  data.stops.forEach((stop, index) => {
    let { x, z } = stop;
    // Behind one street's curb can be in the next street, so it may take a few steps.
    for (let step = 0; step < 4; step++) {
      const street = nearestEdge(streets, x, z);
      if (!street || street.past >= NEAR) break;
      const [ax, az] = closest(street.s, x, z), away = Math.hypot(x - ax, z - az), reach = street.s.half;
      // In the traffic, which side it belongs on is told by its buses: their doors are on the right.
      const out = (step === 0 && street.past < -1 ? rightOfBuses(data, index) : null) ?? (away > 0.01 ? { x: (x - ax) / away, z: (z - az) / away } : null);
      if (!out) break;
      x = ax + out.x * reach;
      z = az + out.z * reach;
    }
    if (corners) ({ x, z } = corners.stepBack({ x, z }, BACK));
    if (x === stop.x && z === stop.z) return;
    stop.x = +x.toFixed(2);
    stop.z = +z.toFixed(2);
    moved++;
  });
  return moved;
}

/** The street whose asphalt a spot is deepest in or nearest to, and how far past its edge the spot is (negative: inside). */
export function nearestEdge(streets: SpatialGrid<Stretch>, x: number, z: number): { s: Stretch; past: number } | null {
  let best: { s: Stretch; past: number } | null = null;
  for (const s of streets.at(x, z)) {
    const past = distanceToSegment(x, z, s.x0, s.z0, s.x1, s.z1) - (s.half - BACK);
    if (!best || past < best.past) best = { s, past };
  }
  return best;
}

function closest(s: Stretch, x: number, z: number): [number, number] {
  const dx = s.x1 - s.x0, dz = s.z1 - s.z0, t = Math.max(0, Math.min(1, ((x - s.x0) * dx + (z - s.z0) * dz) / (dx * dx + dz * dz || 1)));
  return [s.x0 + dx * t, s.z0 + dz * t];
}

/** Straight out to the right of the way a stop's buses are going (unit x, z), if any bus calls there. */
function rightOfBuses(data: Pick<TransitData, 'stops' | 'trips' | 'shapes'>, index: number): { x: number; z: number } | null {
  const trip = data.trips.find((t) => t.times.some(([s]) => s === index)), shape = trip && data.shapes[trip.shape];
  if (!shape) return null;
  const { x, z } = data.stops[index], known = trip.times.find(([s]) => s === index)![2];
  const { dx, dz } = pointAlong(shape, projectOntoShape(shape, x, z, known >= 0 ? known - 40 : undefined).distance);
  const length = Math.hypot(dx, dz);
  return length ? { x: -dz / length, z: dx / length } : null;
}
