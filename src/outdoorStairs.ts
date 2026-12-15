import * as THREE from 'three';
import type { MapData, MapRoad } from './data';
import { Sweep } from './extrude';
import { directionAt } from './lines';
import { densify } from './ribbons';
import { paintedFinish } from './storybook';

/**
 * Pullman's outdoor steps. OpenStreetMap maps 92 flights, most of them on campus's hillsides,
 * and the map laid them as flat paths over the slope. Now each is a flight of concrete stairs:
 * it steps up with the ground a riser at a time, with a landing wherever the ground levels off,
 * its sides closed down to the ground, and handrails on both sides where OpenStreetMap says it
 * has them. See docs/decisions/0076-outdoor-stairs.md.
 */

/** Each step rises this much (metres). */
export const RISE = 0.16;
/** The stairs' top stands at least this far above the ground under it. */
const ABOVE = 0.03;
/** The sides reach this far into the ground. */
const INTO_GROUND = 0.15;
/** The ground is read every this many metres along the stairs: a tread is never shorter. */
export const SAMPLE = 0.25;
/** The handrails: how high over the steps, how far in from the sides, posts how far apart, and how thick (metres). */
const RAIL_HEIGHT = 0.9;
const RAIL_IN = 0.12;
const POST_EVERY = 2.4;
const RAIL_THICK = 0.05;
/** The rail follows the steps' height averaged over this far either way, so it runs smoothly. */
const RAIL_SMOOTH = 1.2;

const CONCRETE = '#e1dacd';
const IRON = '#3a3d42';

/** One flight: the points along its middle, the top of the step at each, the ground under it, and its width. */
export interface Flight {
  xs: number[];
  zs: number[];
  /** the step's top at each point (in steps of `RISE`) */
  tops: number[];
  /** the ground under each point (its highest, across the flight's width) */
  ground: number[];
  width: number;
  handrails: boolean;
}

/** The map's steps, built as stairs (and so not laid as flat trails). */
export function stairWays(map: Pick<MapData, 'roads'>): MapRoad[] {
  return map.roads.filter((r) => r.k === 'path' && r.st && !r.b && r.p.length >= 4);
}

/**
 * A flight's steps: the ground read every `SAMPLE` metres (its highest across the width), and the
 * step at each point the lowest whole number of risers up from the bottom end that stands clear of
 * it, never stepping back down on the way up. (Where the ground hardly climbs, that's a concrete
 * walk with a step or two.)
 */
export function flightOf(road: Pick<MapRoad, 'p' | 'w' | 'st'>, groundAt: (x: number, z: number) => number): Flight {
  const line = densify(road.p, SAMPLE);
  const n = line.length / 2;
  const xs: number[] = [], zs: number[] = [], ground: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = line[i * 2], z = line[i * 2 + 1];
    const { dx, dz } = directionAt(line, i);
    const half = road.w / 2;
    xs.push(x);
    zs.push(z);
    ground.push(Math.max(groundAt(x, z), groundAt(x - dz * half, z + dx * half), groundAt(x + dz * half, z - dx * half)));
  }
  // Work up from the bottom end.
  const up = ground[n - 1] > ground[0];
  const order = up ? [...Array(n).keys()] : [...Array(n).keys()].reverse();
  const base = ground[order[0]];
  const tops = new Array<number>(n);
  let level = 0;
  for (const i of order) {
    level = Math.max(level, Math.ceil((ground[i] + ABOVE - base) / RISE - 1e-9));
    tops[i] = base + level * RISE;
  }
  return { xs, zs, tops, ground, width: road.w, handrails: road.st === 2 };
}

/**
 * The concrete of a flight, swept along its middle: each point's cross-section is the two sides
 * down into the ground and the step's top between them; where the step changes, two cross-sections
 * at the same spot make the riser.
 */
export function addFlight(sweep: Sweep, flight: Flight): void {
  const { xs, zs, tops, ground, width } = flight;
  const n = xs.length;
  const half = width / 2;
  const sections: number[][][] = [];
  const section = (i: number, x: number, z: number, top: number) => {
    const { dx, dz } = directionAt(interleave(xs, zs), i);
    const lx = x - dz * half, lz = z + dx * half, rx = x + dz * half, rz = z - dx * half;
    const bottom = Math.min(ground[i], top) - INTO_GROUND;
    return [[lx, bottom, lz], [lx, top, lz], [rx, top, rz], [rx, bottom, rz]];
  };
  for (let i = 0; i < n; i++) {
    sections.push(section(i, xs[i], zs[i], tops[i]));
    if (i + 1 < n && tops[i + 1] !== tops[i]) {
      // The riser, halfway to the next point.
      const mx = (xs[i] + xs[i + 1]) / 2, mz = (zs[i] + zs[i + 1]) / 2;
      sections.push(section(i, mx, mz, tops[i]), section(i, mx, mz, tops[i + 1]));
    }
  }
  sweep.add(sections, true);
}

/** x, z pairs from separate lists. */
function interleave(xs: readonly number[], zs: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < xs.length; i++) out.push(xs[i], zs[i]);
  return out;
}

/**
 * A flight's two handrails: a square rail `RAIL_HEIGHT` over the steps (smoothed, so it runs at the
 * flight's slope), just in from each side, on posts every `POST_EVERY` metres and at each end.
 */
export function addHandrails(rails: Sweep, flight: Flight): void {
  const { xs, zs, tops } = flight;
  const n = xs.length;
  const line = interleave(xs, zs);
  const span = Math.round(RAIL_SMOOTH / SAMPLE);
  const smooth = tops.map((_, i) => {
    let sum = 0, count = 0;
    for (let k = Math.max(0, i - span); k <= Math.min(n - 1, i + span); k++) { sum += tops[k]; count++; }
    return sum / count;
  });
  const t = RAIL_THICK / 2;
  const off = flight.width / 2 - RAIL_IN;
  let travelled = 0;
  const posts: number[] = [0];
  for (let i = 1; i < n; i++) {
    travelled += Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]);
    if (travelled >= POST_EVERY && i < n - 2) { posts.push(i); travelled = 0; }
  }
  posts.push(n - 1);
  for (const side of [-1, 1]) {
    const sections: number[][][] = [];
    for (let i = 0; i < n; i++) {
      const { dx, dz } = directionAt(line, i);
      const cx = xs[i] - dz * off * side, cz = zs[i] + dx * off * side;
      const y = smooth[i] + RAIL_HEIGHT;
      sections.push([[cx - dz * t, y - t, cz + dx * t], [cx - dz * t, y + t, cz + dx * t], [cx + dz * t, y + t, cz - dx * t], [cx + dz * t, y - t, cz - dx * t]]);
    }
    rails.add(sections, true);
    for (const i of posts) {
      const { dx, dz } = directionAt(line, i);
      const cx = xs[i] - dz * off * side, cz = zs[i] + dx * off * side;
      // A short square post from the step up to the rail.
      const post = (y: number) => [[cx - t, y, cz - t], [cx - t, y, cz + t], [cx + t, y, cz + t], [cx + t, y, cz - t]];
      rails.add([post(tops[i] - 0.02), post(smooth[i] + RAIL_HEIGHT)], true);
    }
  }
}

/** Every flight's stairs and handrails. */
export function buildOutdoorStairs(map: Pick<MapData, 'roads'>, groundAt: (x: number, z: number) => number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'outdoor-stairs';
  const concrete = new Sweep();
  const rails = new Sweep();
  for (const road of stairWays(map)) {
    const flight = flightOf(road, groundAt);
    addFlight(concrete, flight);
    if (flight.handrails) addHandrails(rails, flight);
  }
  if (!concrete.empty) {
    const material = new THREE.MeshLambertMaterial({ color: CONCRETE, flatShading: true, side: THREE.DoubleSide });
    paintedFinish(material);
    group.add(concrete.build(material, 'stair-steps'));
  }
  if (!rails.empty) {
    const material = new THREE.MeshLambertMaterial({ color: IRON, flatShading: true, side: THREE.DoubleSide });
    group.add(rails.build(material, 'stair-handrails'));
  }
  return group;
}
