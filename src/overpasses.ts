import type { MapBuilding, MapRoad } from './data';

/**
 * Campus footbridges that carry a walk over a street: the Spokane Street sky bridge from the EME
 * Building, the Gannon/Goldsworthy bridge from Neill Hall, the French Administration Building's
 * walkway and the plaza bridge by Beasley Coliseum, all over Stadium Way (decision 0128).
 *
 * The lidar ground runs level from one end to the other (the survey takes the bridge out and the
 * street under it is in no cut), so a deck drawn straight from bank to bank lay on the street.
 * Here a deck clears the traffic as the real ones do: up to full headroom over the street, level
 * into a building it enters at an upper floor, and down a gentle slope (and, if that isn't enough,
 * a flight of steps) to the ground at an open end.
 */

/** Headroom under the deck over a street (metres): 16 ft, as over Washington's city streets. */
export const HEADROOM = 4.9;
/** A walk up onto an overpass climbs no steeper than this (rise per metre along it). */
export const RAMP_GRADE = 1 / 10;
/** The deck keeps full headroom this far beyond each edge of the street (metres). */
const KERB_MARGIN = 1.5;
/** An end within this far of a building's walls goes into the building, at an upper floor (metres). */
const ENTERS_REACH = 5;
/** Ends within this of the deck's top need no steps (metres). */
const STEP_FREE = 0.3;
/** Steps on an overpass's flight (metres). */
const TREAD = 0.32;
const RISER = 0.17;
/** How high above the land a road's strip floats, by kind (as `roads.ts` draws it). */
const ROAD_LIFT: Record<string, number> = { service: 0.25, minor: 0.29, major: 0.33 };

/** Where a footbridge crosses over a street, `s` metres along it. */
export interface Crossing {
  s: number;
  /** the street's surface there */
  roadTop: number;
  /** how far either side of `s` the deck keeps full headroom (the street's width, at its angle, and a margin) */
  half: number;
}

/** A flight of steps from an overpass's open end down to the ground, carrying on the way the bridge runs. */
export interface Flight {
  /** the top step's edge, at the deck's end */
  x: number;
  z: number;
  /** which way the flight goes down (unit, on the ground) */
  ux: number;
  uz: number;
  /** the deck's top, where the flight starts */
  top: number;
  steps: number;
  tread: number;
  riser: number;
}

/** The streets (not paths, not other bridges) a footbridge passes over, away from its very ends. */
export function crossingsOf(p: readonly number[], roads: readonly MapRoad[], heightAt: (x: number, z: number) => number): Crossing[] {
  const out: Crossing[] = [];
  let total = 0;
  for (let i = 2; i < p.length; i += 2) total += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  let along = 0;
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2], az = p[i - 1], bx = p[i], bz = p[i + 1];
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 0.01) continue;
    for (const road of roads) {
      if (road.b === 1 || !(road.k === 'major' || road.k === 'minor')) continue;
      const q = road.p;
      for (let j = 2; j < q.length; j += 2) {
        const hit = segmentsCross(ax, az, bx, bz, q[j - 2], q[j - 1], q[j], q[j + 1]);
        if (!hit) continue;
        const s = along + length * hit.t;
        if (s < 1 || s > total - 1) continue;
        const x = ax + (bx - ax) * hit.t, z = az + (bz - az) * hit.t;
        out.push({ s, roadTop: heightAt(x, z) + ROAD_LIFT[road.k], half: (road.w / 2 + KERB_MARGIN) / Math.max(hit.sin, 0.4) });
      }
    }
    along += length;
  }
  return out.sort((a, b) => a.s - b.s);
}

/** Whether a footbridge's end goes into a building (inside it, or right by its wall). */
export function entersBuilding(x: number, z: number, buildings: readonly MapBuilding[]): boolean {
  for (const b of buildings) {
    const p = b.p;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      minX = Math.min(minX, p[i]); maxX = Math.max(maxX, p[i]);
      minZ = Math.min(minZ, p[i + 1]); maxZ = Math.max(maxZ, p[i + 1]);
    }
    if (x < minX - ENTERS_REACH || x > maxX + ENTERS_REACH || z < minZ - ENTERS_REACH || z > maxZ + ENTERS_REACH) continue;
    if (inside(p, x, z) || distanceToOutline(p, x, z) <= ENTERS_REACH) return true;
  }
  return false;
}

/**
 * The height of an overpass's deck along it (before its own lift), as `[s, y, s, y, ...]` every metre:
 * at least the straight slope from end to end, full headroom over each street, running straight on
 * to the next street or the ground at an end (but never steeper than `RAMP_GRADE` down from a
 * street: an end left high gets steps), and level from the street into a building at an end that
 * enters one.
 */
export function overpassProfile(
  total: number, h0: number, h1: number, crossings: readonly Crossing[], lift: number, depth: number, enters: readonly [boolean, boolean],
): number[] {
  const needAt = (c: Crossing) => c.roadTop + HEADROOM + depth - lift;
  const steps = Math.max(1, Math.ceil(total));
  const out: number[] = [];
  const first = crossings[0], last = crossings[crossings.length - 1];
  // Straight runs from end to street to street to end, so a deck between a street and higher
  // ground carries on up to it rather than dipping in between.
  const nodes: number[][] = [[0, h0]];
  for (const c of crossings) nodes.push([c.s - c.half, needAt(c)], [c.s + c.half, needAt(c)]);
  nodes.push([total, h1]);
  nodes.sort((a, b) => a[0] - b[0]);
  const runs = nodes.flat();
  for (let k = 0; k <= steps; k++) {
    const s = (total * k) / steps;
    let y = Math.max(h0 + (h1 - h0) * (total ? s / total : 0), profileAt(runs, s));
    for (const c of crossings) y = Math.max(y, needAt(c) - RAMP_GRADE * Math.max(0, Math.abs(s - c.s) - c.half));
    if (first && enters[0] && s < first.s) y = Math.max(y, needAt(first));
    if (last && enters[1] && s > last.s) y = Math.max(y, needAt(last));
    out.push(s, y);
  }
  return out;
}

/** The deck's height (before its lift) `s` metres along a profile from `overpassProfile`. */
export function profileAt(profile: readonly number[], s: number): number {
  if (s <= profile[0]) return profile[1];
  for (let i = 2; i < profile.length; i += 2) {
    if (s <= profile[i]) {
      const t = (s - profile[i - 2]) / (profile[i] - profile[i - 2] || 1);
      return profile[i - 1] + (profile[i + 1] - profile[i - 1]) * t;
    }
  }
  return profile[profile.length - 1];
}

/**
 * Steps down from an open end whose deck is still well above the ground, carrying on the way the
 * bridge runs until they meet the land (or null when the deck already meets it).
 */
export function flightDown(
  x: number, z: number, ux: number, uz: number, top: number, heightAt: (x: number, z: number) => number, groundLift: number,
): Flight | null {
  if (top - (heightAt(x, z) + groundLift) <= STEP_FREE) return null;
  let steps = 0;
  while (steps < 60) {
    steps++;
    const along = TREAD * steps;
    if (top - RISER * steps <= heightAt(x + ux * along, z + uz * along) + groundLift) break;
  }
  return { x, z, ux, uz, top, steps, tread: TREAD, riser: RISER };
}

/**
 * A footbridge mapped as a closed ring (the walk around both edges of a wide plaza bridge, as by
 * Beasley Coliseum), as one straight centre line along its length and the deck's full width.
 */
export function ringAsSpan(p: readonly number[], walkWidth: number): { p: number[]; width: number } {
  // The ring's longest side sets which way the bridge runs.
  let best = 0, ux = 1, uz = 0;
  for (let i = 2; i < p.length; i += 2) {
    const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1];
    const length = Math.hypot(dx, dz);
    if (length > best) { best = length; ux = dx / length; uz = dz / length; }
  }
  const vx = -uz, vz = ux;
  let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
  for (let i = 0; i < p.length; i += 2) {
    const u = p[i] * ux + p[i + 1] * uz, v = p[i] * vx + p[i + 1] * vz;
    uMin = Math.min(uMin, u); uMax = Math.max(uMax, u);
    vMin = Math.min(vMin, v); vMax = Math.max(vMax, v);
  }
  const v = (vMin + vMax) / 2;
  const at = (u: number) => [ux * u + vx * v, uz * u + vz * v];
  // The walks run along the deck's edges, so it reaches half a walk out past the ring either side.
  return { p: [...at(uMin), ...at(uMax)], width: vMax - vMin + walkWidth };
}

/** Whether a way is a closed ring (its last point is its first). */
export function isRing(p: readonly number[]): boolean {
  const n = p.length;
  return n >= 8 && Math.hypot(p[0] - p[n - 2], p[1] - p[n - 1]) < 0.01;
}

function segmentsCross(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number): { t: number; sin: number } | null {
  const rx = bx - ax, rz = bz - az, sx = dx - cx, sz = dz - cz;
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((cx - ax) * sz - (cz - az) * sx) / den;
  const u = ((cx - ax) * rz - (cz - az) * rx) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, sin: Math.abs(den) / (Math.hypot(rx, rz) * Math.hypot(sx, sz)) };
}

function inside(p: readonly number[], x: number, z: number): boolean {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

function distanceToOutline(p: readonly number[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2], az = p[i - 1], dx = p[i] - ax, dz = p[i + 1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
