import type { MapRoad } from './data';
import { nearestOnLine } from './bridgeApproaches';

/**
 * The sidewalks on the street bridges (decision 0236). OpenStreetMap draws a sidewalk that crosses
 * a bridge as a footbridge of its own beside the street's. In the aerial photos every one of them
 * is the edge of the street's own deck, behind a kerb, with the bridge's railing on its outer side.
 */

/** The names of the bridges with cast-concrete balustrades and lantern pillars, as in photos: just Kamiaken Street's, over the South Fork (1930). */
const BALUSTRADES: ReadonlySet<string> = new Set(['Northeast Kamiaken Street']);

/** A footpath whose middle is on average this close beyond the street's edge is on the street's own bridge (metres). */
const BESIDE = 4.6;
/** Half a sidewalk's width on a bridge: the railing stands this far beyond the mapped path's middle (metres). */
const HALF_WALK = 1.25;
/** Never a narrower walk than this (metres). */
const NARROWEST = 1.6;
/** How high a bridge's walks stand above its street (metres). */
export const WALK_KERB = 0.15;

/** How much wider than its street a bridge's deck is on each side, for its walks (0 where it has none), and the footpaths on them. */
export interface BridgeWalks {
  /** beyond the street's edge on the left and the right of the way along it (metres) */
  left: number;
  right: number;
  paths: MapRoad[];
}

export const hasBalustrade = (road: MapRoad): boolean => road.b === 1 && road.k !== 'path' && BALUSTRADES.has(road.n ?? '');

/** The walks on a street's bridge, from the footbridges mapped alongside it. */
export function walksOn(bridge: MapRoad, roads: readonly MapRoad[]): BridgeWalks {
  const walks: BridgeWalks = { left: 0, right: 0, paths: [] };
  if (bridge.b !== 1 || bridge.k === 'path') return walks;
  for (const path of roads) {
    if (path.b !== 1 || path.k !== 'path') continue;
    const beside = offsetBeside(bridge.p, path.p);
    if (beside === null || Math.abs(beside) > bridge.w / 2 + BESIDE) continue;
    const wide = Math.max(NARROWEST, Math.abs(beside) + HALF_WALK - bridge.w / 2);
    const side = beside < 0 ? 'left' : 'right';
    walks[side] = Math.max(walks[side], wide);
    walks.paths.push(path);
  }
  return walks;
}

/** How far a path runs beside a line, on average (metres; right of the way along it is positive), or null if it crosses the line or is nowhere near it. */
function offsetBeside(line: readonly number[], path: readonly number[]): number | null {
  let sum = 0, alongside = false;
  const signs = new Set<number>();
  for (let i = 0; i < path.length; i += 2) {
    const { across, side, beside } = place(line, path[i], path[i + 1]);
    if (across > 20) return null;
    sum += across * side;
    signs.add(side);
    alongside ||= beside;
  }
  // A short path between the points of a longer bridge, or the other way round, is beside it all the same.
  for (let i = 0; !alongside && i < line.length; i += 2) alongside = place(path, line[i], line[i + 1]).beside;
  return signs.size === 1 && alongside ? sum / (path.length / 2) : null;
}

/** How far a spot is from a line carried on straight past both its ends, on which side, and whether it's beside the line itself. */
function place(line: readonly number[], x: number, z: number): { across: number; side: number; beside: boolean } {
  let best = { across: Infinity, side: 1, beside: false };
  const last = line.length - 2;
  for (let k = 2; k <= last; k += 2) {
    const ax = line[k - 2], az = line[k - 1], dx = line[k] - ax, dz = line[k + 1] - az;
    const length = Math.hypot(dx, dz);
    if (length < 1e-6) continue;
    const t = ((x - ax) * dx + (z - az) * dz) / (length * length);
    const on = Math.min(k === last ? Infinity : 1, Math.max(k === 2 ? -Infinity : 0, t));
    const across = Math.hypot(x - ax - dx * on, z - az - dz * on);
    if (across < best.across) best = { across, side: Math.sign((z - az) * dx - (x - ax) * dz) || 1, beside: t >= 0 && t <= 1 };
  }
  return best;
}

/** Takes away the surveyed bushes that would grow up through a street bridge's walks. Changes the list (five numbers a bush, x and z first). */
export function bushesOffBridges(bushes: number[], roads: readonly MapRoad[]): void {
  const decks = roads.filter((r) => r.b === 1 && r.k !== 'path').map((r) => ({ p: r.p, half: r.w / 2, ...walksOn(r, roads) })).filter((d) => d.left || d.right);
  for (let t = bushes.length - 5; t >= 0; t -= 5) {
    const on = decks.some(({ p, half, left, right }) => {
      // (Most are nowhere near one.)
      if (Math.abs(bushes[t] - p[0]) + Math.abs(bushes[t + 1] - p[1]) > 150) return false;
      const { across, side, beside } = place(p, bushes[t], bushes[t + 1]);
      return beside && across < half + (side < 0 ? left : right) + bushes[t + 3] / 2;
    });
    if (on) bushes.splice(t, 5);
  }
}

/** A walk's height along a footpath on a street's bridge, as `[s, y, ...]`: the street's own slope, `up` higher. */
export function walkProfile(path: readonly number[], bridge: number[], h0: number, h1: number, total: number, up: number): number[] {
  const out: number[] = [];
  let travelled = 0;
  for (let i = 0; i + 3 < path.length; i += 2) {
    const dx = path[i + 2] - path[i], dz = path[i + 3] - path[i + 1];
    const length = Math.hypot(dx, dz);
    const parts = Math.max(1, Math.ceil(length / 3));
    for (let k = i ? 1 : 0; k <= parts; k++) {
      const { along } = nearestOnLine(bridge, path[i] + (dx * k) / parts, path[i + 1] + (dz * k) / parts);
      const t = total ? Math.min(1, Math.max(0, along / total)) : 0;
      out.push(travelled + (length * k) / parts, h0 + (h1 - h0) * t + up);
    }
    travelled += length;
  }
  return out;
}
