import type { MapRoad } from './data';
import { walksOn } from './bridgeWalks';

/**
 * The lidar ground is "bare earth": the survey takes bridges (and the fill under their ends)
 * out, so the ground at each end of a bridge is partway down the bank. Left like that, a bridge
 * sits a metre or two below the street leading onto it, and the street dips into a hollow
 * just before the bridge. This builds the street's embankment back up: the street keeps its own
 * grade right up to the bridge, and the bridge starts at that height.
 */

/** The ground, as far as levelling needs it. */
export interface Ground {
  /** the grid's spacing (metres) */
  readonly step: number;
  heightAt(x: number, z: number): number;
  /** Raises every grid point in the box to at least `target` there (or leaves it, where that's null). */
  raiseTo(minX: number, minZ: number, maxX: number, maxZ: number, target: (x: number, z: number) => number | null): void;
  /** Sets every grid point in the box to `target` there (or leaves it, where that's null). */
  levelTo(minX: number, minZ: number, maxX: number, maxZ: number, target: (x: number, z: number) => number | null): void;
}

/**
 * Up to here from a bridge's end, the street runs at its own grade, straight onto the bridge (metres).
 * Pullman's banks drop away over the last 6–10 m before a bridge in the lidar.
 */
const RAMP = 10;
/** By here, the embankment has blended back into the land (metres). */
const BLEND = 24;
/** The embankment is level this far beyond each edge of the street, then slopes down 1:1 (metres). */
const SHOULDER = 1.5;
/** Never builds a bridge's end up by more than this (metres), whatever the land does. */
const MAX_RISE = 4;

/** A bridge end's approach: the street leading away from the bridge, and how to build it up. */
export interface Approach {
  /** the street's line, from the bridge's end outward (x, z pairs) */
  line: number[];
  half: number;
  /** the street's height `d` metres out from the bridge's end, before blending back into the land */
  grade: { at0: number; perMetre: number };
}

/** Builds up the ground at both ends of every bridge so the streets run level onto them. */
export function levelBridgeApproaches(roads: readonly MapRoad[], ground: Ground): void {
  for (const approach of bridgeApproaches(roads, (x, z) => ground.heightAt(x, z))) {
    raiseApproach(approach, ground);
  }
  for (const road of roads) if (road.b === 1 && road.k !== 'path' && road.p.length >= 4) clearDeck(road, roads, ground);
}

/** Just off a bridge's end, the ground may stand this much over the end itself (metres). */
const END_RISE = 0.1;

/**
 * Lowers any land that stands higher than a street bridge's deck, where the bank rises to one side of
 * it, so no grass comes up through the street or its walks.
 */
function clearDeck(bridge: MapRoad, roads: readonly MapRoad[], ground: Ground): void {
  const { p } = bridge, { left, right } = walksOn(bridge, roads), n = p.length;
  // A grid square further than the deck on every side, or the land between two points would still show.
  const reach = bridge.w / 2 + Math.max(left, right) + ground.step;
  const h0 = ground.heightAt(p[0], p[1]), h1 = ground.heightAt(p[n - 2], p[n - 1]);
  let total = 0, minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (let k = 0; k < n; k += 2) {
    if (k) total += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]);
    minX = Math.min(minX, p[k]); maxX = Math.max(maxX, p[k]);
    minZ = Math.min(minZ, p[k + 1]); maxZ = Math.max(maxZ, p[k + 1]);
  }
  const fromFarEnd = reversed(p);
  ground.levelTo(minX - reach, minZ - reach, maxX + reach, maxZ + reach, (x, z) => {
    const { along, across } = nearestOnLine(p, x, z);
    if (across > reach || along < -ground.step) return null;
    const past = -nearestOnLine(fromFarEnd, x, z).along;
    if (past > ground.step) return null;
    const deck = h0 + (h1 - h0) * Math.min(1, Math.max(0, along / total)) + (along < 0 || past > 0 ? END_RISE : 0);
    return Math.min(deck, ground.heightAt(x, z));
  });
}

/** Both ends of every bridge, with the street that leads onto each. */
export function bridgeApproaches(roads: readonly MapRoad[], heightAt: (x: number, z: number) => number): Approach[] {
  const out: Approach[] = [];
  // Sidewalks mapped as several short bridges on one street's: where two meet is out over the creek, not on a bank.
  const carried = new Set(roads.flatMap((r) => (r.b === 1 && r.k !== 'path' ? walksOn(r, roads).paths : [])));
  const meets = (bridge: MapRoad, x: number, z: number) => [...carried].some((o) => o !== bridge && [0, o.p.length - 2].some((k) => Math.hypot(o.p[k] - x, o.p[k + 1] - z) < 0.1));
  for (const bridge of roads) {
    if (bridge.b !== 1 || bridge.p.length < 4) continue;
    const p = bridge.p;
    const half = Math.max(bridge.w, bridge.k === 'path' ? 2 : 0) / 2;
    for (const end of [0, 1]) {
      const i = end ? p.length - 2 : 0;
      const j = end ? p.length - 4 : 2;
      if (carried.has(bridge) && meets(bridge, p[i], p[i + 1])) continue;
      const line = outwardLine(roads, bridge, p[i], p[i + 1], p[i] - p[j], p[i + 1] - p[j + 1]);
      out.push({ line, half, grade: streetGrade(line, heightAt) });
    }
  }
  return out;
}

/**
 * The street's line going away from a bridge's end, at least `BLEND` metres long: the street joined
 * to that end if there is one (a road for a road bridge, a path for a footbridge), carried on straight
 * if it's shorter than that.
 */
function outwardLine(roads: readonly MapRoad[], bridge: MapRoad, x: number, z: number, dx: number, dz: number): number[] {
  const foot = bridge.k === 'path';
  let best: number[] | null = null;
  for (const road of roads) {
    if (road === bridge || road.b === 1 || (road.k === 'path') !== foot || road.p.length < 4) continue;
    const q = road.p;
    if (Math.hypot(q[0] - x, q[1] - z) < 1) best = q.slice();
    else if (Math.hypot(q[q.length - 2] - x, q[q.length - 1] - z) < 1) best = reversed(q);
    if (best && road.n && road.n === bridge.n) break;
  }
  const line = best ?? [x, z];
  line[0] = x;
  line[1] = z;
  let length = 0;
  for (let k = 2; k < line.length; k += 2) length += Math.hypot(line[k] - line[k - 2], line[k + 1] - line[k - 1]);
  if (length < BLEND) {
    // Carry on straight, the way the line was last going (the bridge's way, if there's no street).
    const n = line.length;
    let ux = n >= 4 ? line[n - 2] - line[n - 4] : dx;
    let uz = n >= 4 ? line[n - 1] - line[n - 3] : dz;
    const u = Math.hypot(ux, uz) || 1;
    ux /= u; uz /= u;
    const more = BLEND - length;
    line.push(line[n - 2] + ux * more, line[n - 1] + uz * more);
  }
  return line;
}

function reversed(p: number[]): number[] {
  const out: number[] = [];
  for (let k = p.length - 2; k >= 0; k -= 2) out.push(p[k], p[k + 1]);
  return out;
}

/**
 * The street's own grade just beyond the bank (from `RAMP` to `BLEND` metres out), carried back to
 * the bridge's end: a straight line fitted through the land's heights there. It's only ever used to
 * build up, never to dig.
 */
export function streetGrade(line: number[], heightAt: (x: number, z: number) => number): Approach['grade'] {
  let n = 0, sd = 0, sh = 0, sdd = 0, sdh = 0;
  for (let d = RAMP; d <= BLEND; d += 1) {
    const at = pointAt(line, d);
    const h = heightAt(at.x, at.z);
    n++; sd += d; sh += h; sdd += d * d; sdh += d * h;
  }
  const perMetre = (n * sdh - sd * sh) / (n * sdd - sd * sd);
  const at0 = (sh - perMetre * sd) / n;
  const end = heightAt(line[0], line[1]);
  return { at0: Math.min(at0, end + MAX_RISE), perMetre };
}

/** The embankment's height `d` metres out from the bridge's end (before the shoulders slope away). */
export function embankmentAt(approach: Approach, d: number, land: number): number {
  const { at0, perMetre } = approach.grade;
  const street = at0 + perMetre * Math.max(d, 0);
  if (d <= RAMP) return street;
  const t = Math.min(1, (d - RAMP) / (BLEND - RAMP));
  const blend = t * t * (3 - 2 * t);
  return street + (land - street) * blend;
}

function raiseApproach(approach: Approach, ground: Ground): void {
  const { line, half } = approach;
  // Reach back one grid square under the bridge too, so the ground right at its end comes up with it.
  const back = ground.step;
  const reach = half + SHOULDER + MAX_RISE + back;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (let k = 0; k < line.length; k += 2) {
    minX = Math.min(minX, line[k]); maxX = Math.max(maxX, line[k]);
    minZ = Math.min(minZ, line[k + 1]); maxZ = Math.max(maxZ, line[k + 1]);
  }
  ground.raiseTo(minX - reach, minZ - reach, maxX + reach, maxZ + reach, (x, z) => {
    const near = nearestOnLine(line, x, z);
    if (near.along < -back || near.along > BLEND) return null;
    const top = embankmentAt(approach, near.along, ground.heightAt(x, z));
    // Level across the street and its shoulders, then sloping down 1:1.
    return top - Math.max(0, near.across - half - SHOULDER);
  });
}

/** How far along a line the nearest point to (x, z) is, and how far from the line. Before its start counts as negative. */
export function nearestOnLine(line: number[], x: number, z: number): { along: number; across: number } {
  let best = { along: 0, across: Infinity };
  let travelled = 0;
  for (let k = 2; k < line.length; k += 2) {
    const ax = line[k - 2], az = line[k - 1];
    const dx = line[k] - ax, dz = line[k + 1] - az;
    const length = Math.hypot(dx, dz);
    if (length < 1e-6) continue;
    let t = ((x - ax) * dx + (z - az) * dz) / (length * length);
    // Only the first stretch reaches back behind the start (under the bridge).
    t = Math.min(1, k === 2 ? t : Math.max(0, t));
    const px = ax + dx * t, pz = az + dz * t;
    const across = Math.hypot(x - px, z - pz);
    if (across < best.across) best = { along: travelled + length * t, across };
    travelled += length;
  }
  return best;
}

function pointAt(line: number[], distance: number): { x: number; z: number } {
  let left = distance;
  for (let k = 2; k < line.length; k += 2) {
    const dx = line[k] - line[k - 2], dz = line[k + 1] - line[k - 1];
    const length = Math.hypot(dx, dz);
    if (left <= length || k === line.length - 2) {
      const t = length ? left / length : 0;
      return { x: line[k - 2] + dx * t, z: line[k - 1] + dz * t };
    }
    left -= length;
  }
  return { x: line[0], z: line[1] };
}
