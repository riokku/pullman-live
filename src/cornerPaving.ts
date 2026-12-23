import * as THREE from 'three';
import type { MapRoad } from './data';
import type { RoadTops } from './drive/roadTops';
import { clearFolds, type RibbonBuilder, type SurfacePoint } from './ribbons';
import { arc, arcPieces, type CornerFinder, type CornerStreet, type Mouth, oldCorner, type RoundCorner } from './roundCorners';
import type { Terrain } from './terrain';

/**
 * The asphalt of the rounded corners (`roundCorners.ts`): from each curve in to where the square
 * corner was, and on over the dark gutters painted along both streets' edges there, so no line
 * shows where it joins them. See docs/decisions/0226-rounded-corners.md.
 */

/** A street's gutter is painted from this far across it (0 its middle, 1 its edge; see `roads.ts`), and the corner reaches in to there. */
const GUTTER_FROM = 0.8;
/** The corner lies this far over the streets it joins (metres): under their paint. */
const OVER = 0.015;
/** Heights along a street's very edge are read this far in from it (metres), and only within this far of the ground (not off a bridge above). */
const JUST_IN = 0.02, NEAR_GROUND = 1;
/** The asphalt across a street's mouth follows the ground every this far (metres). */
const MOUTH_STEP = 2;

/** How a street under a corner is drawn: its colour, its strip's number, and how high it floats over the ground. */
export interface DrawnStreet { road: MapRoad; colour: THREE.Color; seed: number; lift: number }

/** Lays every corner's asphalt, and over the gutters across the streets' mouths, once the streets themselves are in `tops`. */
export function layCorners(asphalt: RibbonBuilder, corners: CornerFinder, drawn: (road: number) => DrawnStreet, tops: RoadTops, terrain: Terrain): void {
  for (const mouth of corners.mouths) {
    const across = mouthSurface(mouth, drawn, tops, terrain);
    if (across) asphalt.addPoints(across.points, across.triangles);
  }
  for (const c of corners.corners) {
    const { points, triangles } = cornerSurface(c, drawn(c.a.road), drawn(c.b.road), tops, terrain);
    asphalt.addPoints(points, triangles);
  }
}

/** One corner's points, in rows of three from the streets out to the curve, and the triangles joining them. */
export function cornerSurface(c: RoundCorner, a: DrawnStreet, b: DrawnStreet, tops: Pick<RoadTops, 'at'>, terrain: Pick<Terrain, 'heightAt'>): { points: SurfacePoint[]; triangles: number[] } {
  const pieces = arcPieces(c), half = pieces / 2, curve = arc(c, c.r);
  const inA = ((1 - GUTTER_FROM) * a.road.w) / 2, inB = ((1 - GUTTER_FROM) * b.road.w) / 2;
  const old = oldCorner(c), inner = oldCorner(c, inA, inB);
  // The bigger street is drawn over the other, so where they overlap its colour shows.
  const top = a.lift >= b.lift ? a.colour : b.colour, between = a.colour.clone().lerp(b.colour, 0.5);
  const streetTop = topOf(tops, terrain);
  // How far each street's edge floats over the ground where the curve leaves it: the curve's edge goes smoothly from one to the other.
  const floats = [{ at: curve[0], lift: a.lift }, { at: curve[pieces], lift: b.lift }].map(({ at, lift }) => {
    const y = streetTop(at.x, at.z, at.ux, at.uz);
    return y === null ? lift : y - terrain.heightAt(at.x, at.z);
  });
  const float = (k: number) => floats[0] + ((floats[1] - floats[0]) * k) / pieces;

  const points: SurfacePoint[] = [], triangles: number[] = [];
  const side = (street: CornerStreet, drawn: DrawnStreet, onto: number, from: number) => {
    const first = points.length;
    for (let k = from; k <= from + half; k++) {
      // How far from where the curve touches this street (0) to the old corner (1).
      const t = Math.abs(k - (from === 0 ? 0 : pieces)) / half, out = curve[k];
      const touch = { x: c.x + street.ux * c.r, z: c.z + street.uz * c.r };
      const edge = { x: touch.x + (old.x - touch.x) * t, z: touch.z + (old.z - touch.z) * t };
      const start = { x: touch.x + street.ux * onto, z: touch.z + street.uz * onto };
      const rows = [{ x: start.x + (inner.x - start.x) * t, z: start.z + (inner.z - start.z) * t }, edge, out];
      const wide = Math.min(1, Math.hypot(out.x - edge.x, out.z - edge.z));
      const across = [GUTTER_FROM, 1 - (1 - GUTTER_FROM) * wide, 1];
      const along = alongLine(drawn.road.p, edge.x, edge.z);
      rows.forEach(({ x, z }, row) => {
        const onStreet = row < 2 && t > 0 ? streetTop(x, z, street.ux, street.uz) : row === 0 ? streetTop(x, z) : null;
        points.push({
          x, z, y: onStreet === null ? terrain.heightAt(x, z) + float(k) : onStreet + OVER,
          colour: t < 1 ? drawn.colour : row === 2 ? between : top,
          along, across: across[row] * street.side, seed: drawn.seed,
        });
      });
    }
    for (let k = 0; k < half; k++) for (let row = 0; row < 2; row++) {
      const p = first + k * 3 + row;
      for (const corners of [[p, p + 1, p + 3], [p + 1, p + 4, p + 3]]) addUpward(points, triangles, corners);
    }
  };
  side(c.a, a, inA, 0);
  side(c.b, b, inB, half);
  clearStreets(points, triangles, streetTop);
  const lifted = { xs: points.map((p) => p.x), ys: points.map((p) => p.y), zs: points.map((p) => p.z), triangles };
  clearFolds(terrain, lifted);
  points.forEach((p, i) => { p.y = lifted.ys[i]; });
  return { points, triangles };
}

/** The height of the drawn street at a spot, or just in from it (`ux`, `uz`), or null off the streets. */
function topOf(tops: Pick<RoadTops, 'at'>, terrain: Pick<Terrain, 'heightAt'>): (x: number, z: number, ux?: number, uz?: number) => number | null {
  return (x, z, ux = 0, uz = 0) => tops.at(x + ux * JUST_IN, z + uz * JUST_IN, terrain.heightAt(x, z) + NEAR_GROUND);
}

/**
 * Asphalt over the gutter that would run across a side street's mouth, from one rounded corner to
 * the other. Null where the side street is drawn over the one it meets, and hides that gutter itself.
 */
export function mouthSurface([first, second]: Mouth, drawn: (road: number) => DrawnStreet, tops: Pick<RoadTops, 'at'>, terrain: Pick<Terrain, 'heightAt'>): { points: SurfacePoint[]; triangles: number[] } | null {
  const met = drawn(first.a.road), onward = drawn(second.b.road), side = drawn(first.b.road);
  if (Math.max(met.lift, onward.lift) < side.lift) return null;
  const onto = (d: DrawnStreet) => ((1 - GUTTER_FROM) * d.road.w) / 2;
  const edge = [oldCorner(first), oldCorner(second)], inner = [oldCorner(first, onto(met), onto(side)), oldCorner(second, onto(side), onto(onward))];
  const steps = Math.max(1, Math.ceil(Math.hypot(edge[1].x - edge[0].x, edge[1].z - edge[0].z) / MOUTH_STEP));
  const streetTop = topOf(tops, terrain), points: SurfacePoint[] = [], triangles: number[] = [];
  for (let k = 0; k <= steps; k++) for (const [from, to] of [inner, edge]) {
    const t = k / steps, x = from.x + (to.x - from.x) * t, z = from.z + (to.z - from.z) * t;
    points.push({
      x, z, y: (streetTop(x, z, first.a.ux, first.a.uz) ?? terrain.heightAt(x, z) + met.lift) + OVER,
      colour: t < 1 ? met.colour : onward.colour, along: alongLine(met.road.p, x, z), across: GUTTER_FROM * first.a.side, seed: met.seed,
    });
    const p = points.length - 1;
    if (p >= 3 && p % 2 === 1) for (const corners of [[p - 3, p - 2, p - 1], [p - 2, p, p - 1]]) addUpward(points, triangles, corners);
  }
  clearStreets(points, triangles, streetTop);
  return { points, triangles };
}

/** Spots inside a triangle (as fractions along two of its sides) where `clearStreets` checks the street. */
const SPOTS = [[0.5, 0], [0, 0.5], [0.5, 0.5], [1 / 3, 1 / 3]] as const;

/** Raises each triangle wherever the street under it, whose own triangles fold elsewhere, would come up through it. */
function clearStreets(points: readonly SurfacePoint[], triangles: readonly number[], streetTop: (x: number, z: number) => number | null): void {
  const raise = points.map(() => 0);
  for (let t = 0; t < triangles.length; t += 3) {
    const corners = [triangles[t], triangles[t + 1], triangles[t + 2]], [a, b, c] = corners.map((i) => points[i]);
    let worst = 0;
    for (const [u, w] of SPOTS) {
      const at = (k: 'x' | 'y' | 'z') => a[k] + (b[k] - a[k]) * u + (c[k] - a[k]) * w;
      worst = Math.max(worst, (streetTop(at('x'), at('z')) ?? -Infinity) + OVER - at('y'));
    }
    // (A hair over is close enough: raising a corner lifts its neighbours too.)
    if (worst > 0.002) for (const i of corners) raise[i] = Math.max(raise[i], worst);
  }
  points.forEach((p, i) => { p.y += raise[i]; });
}

/** Adds a triangle facing up, whichever way round its corners come; one with no size is left out. */
function addUpward(points: readonly SurfacePoint[], triangles: number[], [i, j, k]: number[]): void {
  const a = points[i], b = points[j], c = points[k];
  const size = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
  if (Math.abs(size) < 1e-4) return;
  if (size < 0) triangles.push(i, j, k);
  else triangles.push(i, k, j);
}

/** How far along a line its nearest place to (x, z) is (metres). */
function alongLine(p: readonly number[], x: number, z: number): number {
  let travelled = 0, along = 0, nearest = Infinity;
  for (let i = 2; i < p.length; i += 2) {
    const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], length = Math.hypot(dx, dz);
    if (!length) continue;
    const t = Math.max(0, Math.min(1, ((x - p[i - 2]) * dx + (z - p[i - 1]) * dz) / (length * length)));
    const away = Math.hypot(x - p[i - 2] - dx * t, z - p[i - 1] - dz * t);
    if (away < nearest) { nearest = away; along = travelled + length * t; }
    travelled += length;
  }
  return along;
}
