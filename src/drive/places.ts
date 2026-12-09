import type { MapData } from '../data';
import type { Spot } from './passengers';
import type { BuildingIndex } from './obstacles';
import type { RoadIndex } from './roads';

/** Shops we leave out of a family-friendly game. */
const LEFT_OUT = new Set(['cannabis', 'tobacco']);
/** A spot must have this much room around it, clear of buildings, for the car to pull up. */
const ROOM = 3;
/** A place further than this from a street can't be driven to. */
const KERB_REACH = 80;

/**
 * Where passengers can wait and go: the map's shops, cafés and other places,
 * and its named buildings (campus halls, churches, landmarks), each moved to
 * the nearest bit of street so the car can pull up there (with room to do so).
 * One spot per name.
 */
export function passengerSpots(map: MapData, roads: RoadIndex, buildings: BuildingIndex): Spot[] {
  const named: { name: string; x: number; z: number }[] = [];
  for (const place of map.places) if (!LEFT_OUT.has(place.k)) named.push({ name: place.n, x: place.x, z: place.z });
  for (const building of map.buildings) {
    if (!building.n) continue;
    const p = building.p;
    let x = 0, z = 0;
    const corners = p.length / 2 - 1; // the last point repeats the first
    for (let i = 0; i < corners * 2; i += 2) { x += p[i]; z += p[i + 1]; }
    named.push({ name: building.n, x: x / corners, z: z / corners });
  }
  const seen = new Set<string>();
  const spots: Spot[] = [];
  for (const { name: raw, x, z } of named) {
    const name = tidyName(raw);
    if (!name || seen.has(name)) continue;
    const kerb = roads.nearestRoad(x, z, KERB_REACH);
    // Skip streets that run under or hard against a building (e.g. a covered drive-through).
    if (!kerb || buildings.push(kerb.x, kerb.z, ROOM)) continue;
    seen.add(name);
    spots.push({ name, x: kerb.x, z: kerb.z });
  }
  return spots;
}

/** A place's name without stray dashes or spaces at the end (OpenStreetMap has "Chinook Village -"). */
export function tidyName(name: string): string {
  return name.trim().replace(/[\s\-–—]+$/, '');
}
