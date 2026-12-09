import type { MapRoad } from '../data';
import { hashString, seededRandom } from '../random';
import type { TreeSpot } from '../trees';
import { pushOutOfCircle, type Push } from './obstacles';

/**
 * Things by the road the car can knock over: small trees and garden fences.
 * Big trees are solid: the car bumps off them (and they sway).
 * This file holds the rules; `scenery.ts` draws things falling over.
 */
export interface Smashable {
  x: number;
  z: number;
  /** how far from its middle the car touches it (metres) */
  r: number;
  /** the slowest speed (m/s) that knocks it over; Infinity for things too big to knock over */
  breakAt: number;
  /** the share of the car's speed it keeps after knocking it over */
  keep: number;
  /** false once knocked over, until it's put back */
  standing: boolean;
}

/** Small trees go over at about 11 mph or more; slower than that, you just bump them. */
export const TREE_BREAK_SPEED = 5;
/** Knocking a small tree over takes some speed off. */
export const TREE_KEEP = 0.72;
/** Fences go over whenever you push into them; they barely slow you down. */
export const FENCE_BREAK_SPEED = 0.5;
export const FENCE_KEEP = 0.92;
/** How close (metres) the car's body gets to a trunk's middle before it touches. */
const TRUNK_RADIUS = 0.5;
/** Broadleaf trees shorter than this (metres) are small enough to knock over... */
const SMALL_BROADLEAF = 10.5;
/** ...and so are conifers shorter than this. */
const SMALL_CONIFER = 13;

/** Whether a tree is small enough to knock over with the car. */
export function canKnockOver(tree: Pick<TreeSpot, 'height' | 'conifer'>): boolean {
  return tree.height < (tree.conifer ? SMALL_CONIFER : SMALL_BROADLEAF);
}

/** A tree as something to drive into. */
export function treeSmashable(tree: TreeSpot): Smashable {
  return {
    x: tree.x, z: tree.z, r: TRUNK_RADIUS,
    breakAt: canKnockOver(tree) ? TREE_BREAK_SPEED : Infinity,
    keep: TREE_KEEP, standing: true,
  };
}

/**
 * What happens when a round part of the car (a circle at cx, cz) meets a
 * thing: nothing (not touching, or already knocked over), it gets knocked
 * over (fast enough), or the car bumps off it (too slow, or it's too big).
 */
export function meet(cx: number, cz: number, radius: number, speed: number, thing: Smashable): 'smash' | Push | null {
  if (!thing.standing) return null;
  const push = pushOutOfCircle(cx, cz, radius, thing);
  if (!push) return null;
  return Math.abs(speed) >= thing.breakAt ? 'smash' : push;
}

const CELL = 16;

/** Smashable things filed by grid square, so the car only checks the ones near it. */
export class SmashGrid<T extends Smashable> {
  private readonly grid = new Map<string, T[]>();

  add(thing: T): void {
    const key = `${Math.floor(thing.x / CELL)},${Math.floor(thing.z / CELL)}`;
    const list = this.grid.get(key);
    if (list) list.push(thing);
    else this.grid.set(key, [thing]);
  }

  /** Everything filed within a grid square of (x, z): at least everything within 16 m. */
  *near(x: number, z: number): Iterable<T> {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cz - 1; j <= cz + 1; j++) yield* this.grid.get(`${i},${j}`) ?? [];
    }
  }
}

/** One panel of garden fence: its middle on the ground and which way it runs (0 = along +z). */
export interface FenceSpot { x: number; z: number; heading: number }

/** A fence panel is this long (metres). */
export const PANEL_LENGTH = 2.4;
/** Fences stand this far out from the edge of the road (a pavement's width). */
const FENCE_SETBACK = 2.4;
/** Streets are split into stretches about a garden long... */
const STRETCH = 26;
/** ...this share of which have a fence... */
const FENCED_SHARE = 0.4;
/** ...with a gap this long at each end, for driveways and paths. */
const GAP = 3;

/**
 * OpenStreetMap doesn't list Pullman's garden fences, so drive mode puts
 * picket fences along some house fronts on residential streets: in front of
 * a house, off the road and out of buildings, with gaps for driveways.
 * The same seed gives the same fences on every visit.
 *
 * @param fits whether a fence can stand at a spot (not on a road or in a building)
 * @param homeBehind whether there's a house a little way back from a spot, in direction (nx, nz)
 */
export function placeFences(
  roads: readonly MapRoad[],
  fits: (x: number, z: number) => boolean,
  homeBehind: (x: number, z: number, nx: number, nz: number) => boolean,
  seed = 77,
): FenceSpot[] {
  const fences: FenceSpot[] = [];
  roads.forEach((road, r) => {
    if (road.k !== 'minor') return;
    const p = road.p;
    const offset = road.w / 2 + FENCE_SETBACK;
    for (const side of [-1, 1]) {
      let travelled = 0;
      for (let i = 2; i < p.length; i += 2) {
        const ax = p[i - 2], az = p[i - 1];
        const dx = p[i] - ax, dz = p[i + 1] - az;
        const length = Math.hypot(dx, dz);
        if (length < PANEL_LENGTH) { travelled += length; continue; }
        const fx = dx / length, fz = dz / length;
        // Out to this side of the street.
        const nx = fz * side, nz = -fx * side;
        for (let t = PANEL_LENGTH / 2; t + PANEL_LENGTH / 2 <= length; t += PANEL_LENGTH) {
          const along = travelled + t;
          const into = along % STRETCH;
          if (into < GAP || into > STRETCH - GAP) continue;
          const stretch = Math.floor(along / STRETCH);
          if (seededRandom(hashString(`${seed}:${r}:${side}:${stretch}`))() > FENCED_SHARE) continue;
          const x = ax + fx * t + nx * offset, z = az + fz * t + nz * offset;
          const half = PANEL_LENGTH / 2;
          if (!fits(x, z) || !fits(x - fx * half, z - fz * half) || !fits(x + fx * half, z + fz * half)) continue;
          if (!homeBehind(x, z, nx, nz)) continue;
          fences.push({ x, z, heading: Math.atan2(fx, fz) });
        }
        travelled += length;
      }
    }
  });
  return fences;
}
