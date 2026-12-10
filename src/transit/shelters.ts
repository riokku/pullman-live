import type { TransitData } from '../data';
import { pointAlong } from './schedule';
import { projectOntoShape } from './track';

/**
 * Nobody publishes which Pullman stops have shelters, so the map gives one to
 * the busiest stops: those with at least this many buses calling in the
 * timetable. That's a dozen, mostly on campus and at the Transfer Station.
 */
export const SHELTER_MIN_BUSES = 85;

/** A shelter: where it stands, and which way its open side faces (radians about the up axis; 0 faces south, +z). */
export interface ShelterSpot { stop: number; x: number; z: number; facing: number }

/** How many buses call at each stop in the timetable. */
export function busesAtStops(data: Pick<TransitData, 'stops' | 'trips'>): number[] {
  const counts = new Array<number>(data.stops.length).fill(0);
  for (const trip of data.trips) for (const [stop] of trip.times) counts[stop]++;
  return counts;
}

/**
 * Shelters for the busiest stops. Each stands on the kerb side (the right, in
 * the buses' direction of travel), back from the road and a few metres behind
 * the stop sign, open towards the road.
 */
export function shelterSpots(data: Pick<TransitData, 'stops' | 'trips' | 'shapes'>, minBuses = SHELTER_MIN_BUSES): ShelterSpot[] {
  const counts = busesAtStops(data);
  const spots: ShelterSpot[] = [];
  counts.forEach((count, stop) => {
    if (count < minBuses) return;
    const trip = data.trips.find((t) => t.times.some(([s]) => s === stop));
    const shape = trip && data.shapes[trip.shape];
    if (!shape) return;
    const { x, z } = data.stops[stop];
    // Routes loop back on themselves: the timetable's distance along the line says which pass this is.
    const known = trip.times.find(([s]) => s === stop)![2];
    const along = projectOntoShape(shape, x, z, known >= 0 ? known - 40 : undefined);
    const road = pointAlong(shape, along.distance);
    const length = Math.hypot(road.dx, road.dz) || 1;
    const fx = road.dx / length, fz = road.dz / length;
    // The right of the direction of travel (x is east, z is south).
    const rx = -fz, rz = fx;
    // At least a lane and a pavement out from the middle of the road, and a little past the sign.
    const out = Math.max(along.offset, 5.5) + 1.2;
    spots.push({
      stop,
      x: road.x + rx * out - fx * 3.5,
      z: road.z + rz * out - fz * 3.5,
      facing: Math.atan2(-rx, -rz),
    });
  });
  return spots;
}
