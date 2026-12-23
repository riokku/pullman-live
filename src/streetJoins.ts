import type { FlatPoints, MapRoad } from './data';

/**
 * Joins the streets up where one stretch meets the next. OpenStreetMap cuts a street into stretches
 * wherever something about it changes, and each was drawn with its ends cut square. Where two
 * meet at an angle that left a wedge of grass bitten out of the outside of the bend, and a break in
 * its curb. Here both ends are turned to face half way round the bend, so their edges meet, and the
 * asphalt, curbs, sidewalks and paint drawn from their lines all carry on round it.
 * See docs/decisions/0211-tidy-crossings.md.
 */

/** Ends that meet closer to straight on than this are left alone: the bite is too thin to see (the cosine of 1°). */
const STRAIGHT = Math.cos(Math.PI / 180);
/** Ends that double back more sharply than this don't run on into each other (the cosine of 120°). */
const HAIRPIN = -0.5;
/** Each end is carried on in steps this long (metres), each facing a little further round; only their directions matter... */
const STEP = 0.02;
/** ...none turning more than this (radians), so the bend's outside is rounded. */
const TURN_A_STEP = Math.PI / 12;

/** One end of a road: which road, whether it's the line's last point, and the unit direction out of it. */
interface End { road: number; last: boolean; x: number; z: number; dx: number; dz: number }

/** The roads as they're drawn, in the same order: copies with their ends turned to meet, where two run on into each other. */
export function joinStreets(roads: readonly MapRoad[]): MapRoad[] {
  const meeting = new Map<string, End[]>();
  roads.forEach((road, i) => {
    // (Bridges are drawn as one straight slope, with railings to match.)
    if (road.k === 'path' || road.b === 1 || road.p.length < 4) return;
    for (const last of [false, true]) {
      const end = endOf(road.p, i, last);
      if (!end) continue;
      const key = `${end.x},${end.z}`, here = meeting.get(key);
      if (here) here.push(end);
      else meeting.set(key, [end]);
    }
  });
  const joined = roads.slice();
  for (const ends of meeting.values()) {
    const pair = straightestPair(ends);
    if (!pair) continue;
    const [a, b] = pair;
    // Half way between the way into the join and the way out of it.
    const mx = a.dx - b.dx, mz = a.dz - b.dz, len = Math.hypot(mx, mz);
    turnEnd(joined, a, mx / len, mz / len);
    turnEnd(joined, b, -mx / len, -mz / len);
  }
  return joined;
}

function endOf(p: FlatPoints, road: number, last: boolean): End | null {
  const at = last ? p.length - 2 : 0, before = last ? at - 2 : 2;
  const dx = p[at] - p[before], dz = p[at + 1] - p[before + 1], len = Math.hypot(dx, dz);
  return len < 0.01 ? null : { road, last, x: p[at], z: p[at + 1], dx: dx / len, dz: dz / len };
}

/** The two ends that run on into each other most nearly straight, if they bend at all but don't double back. */
function straightestPair(ends: readonly End[]): [End, End] | null {
  let best: [End, End] | null = null, straightest = HAIRPIN;
  for (let i = 0; i < ends.length; i++) {
    for (let j = i + 1; j < ends.length; j++) {
      const on = -(ends[i].dx * ends[j].dx + ends[i].dz * ends[j].dz);
      if (on <= straightest || ends[i].road === ends[j].road) continue;
      straightest = on;
      best = [ends[i], ends[j]];
    }
  }
  return straightest < STRAIGHT ? best : null;
}

/** Carries a road's end on a hair, turning to the direction (dx, dz), so its end faces that way. */
function turnEnd(roads: MapRoad[], end: End, dx: number, dz: number): void {
  const heading = Math.atan2(end.dz, end.dx), turn = Math.atan2(end.dx * dz - end.dz * dx, end.dx * dx + end.dz * dz);
  const steps = Math.ceil(Math.abs(turn) / TURN_A_STEP), on: number[] = [];
  let { x, z } = end;
  for (let k = 1; k <= steps; k++) {
    const way = heading + (turn * k) / steps;
    x += Math.cos(way) * STEP;
    z += Math.sin(way) * STEP;
    if (end.last) on.push(x, z);
    else on.unshift(x, z);
  }
  const { p } = roads[end.road];
  roads[end.road] = { ...roads[end.road], p: end.last ? [...p, ...on] : [...on, ...p] };
}
