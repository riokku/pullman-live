import * as THREE from 'three';
import type { FlatPoints } from './data';
import type { Terrain } from './terrain';

/** A flat shape laid on the ground: its points (x, ground height, z) and triangles (as indices into them). */
export interface GroundPatch {
  xs: number[];
  ys: number[];
  zs: number[];
  triangles: number[];
}

type Point = [number, number];

/** Ground measured on a grid of squares: the terrain, or a level sheet of water. */
export type GridGround = Pick<Terrain, 'minX' | 'minZ' | 'step' | 'heightAt'>;

/**
 * An outline (a closed ring, as the map stores areas) laid on the ground, cut along the ground's
 * own triangles so every piece lies exactly on one of them: no ground pokes through it, however
 * the land folds, and it doesn't float. Used for the sports fields; anything flat on the ground
 * with crisp edges can use it.
 */
export function groundPatch(terrain: GridGround, ring: FlatPoints): GroundPatch {
  const outline = ringPoints(ring);
  const patch: GroundPatch = { xs: [], ys: [], zs: [], triangles: [] };
  if (outline.length < 3) return patch;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of outline) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  const step = terrain.step;
  let parts: Point[][] | undefined;
  const c0 = Math.floor((minX - terrain.minX) / step), c1 = Math.floor((maxX - terrain.minX) / step);
  const r0 = Math.floor((minZ - terrain.minZ) / step), r1 = Math.floor((maxZ - terrain.minZ) / step);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const x0 = terrain.minX + c * step, z0 = terrain.minZ + r * step, x1 = x0 + step, z1 = z0 + step;
      // Each grid square is split along the same diagonal as the ground's mesh (see Terrain.heightAt).
      for (const triangle of [[[x0, z0], [x0, z1], [x1, z0]], [[x1, z0], [x0, z1], [x1, z1]]] as Point[][]) {
        const piece = clipToTriangle(outline, triangle);
        if (addPiece(patch, terrain, piece)) continue;
        // An outline with inward corners can come apart here, its bits joined along the cut: lay its own triangles instead.
        parts ??= THREE.ShapeUtils.triangulateShape(outline.map(([x, z]) => new THREE.Vector2(x, z)), []).map((corners) => corners.map((i) => outline[i]));
        for (const part of parts) addPiece(patch, terrain, clipToTriangle(part, triangle));
      }
    }
  }
  return patch;
}

/** The ring's points, without the repeated closing point. */
function ringPoints(ring: FlatPoints): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < ring.length; i += 2) out.push([ring[i], ring[i + 1]]);
  if (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
  return out;
}

/** The part of an outline inside a triangle (Sutherland–Hodgman: the outline cut by each of the triangle's sides in turn). */
export function clipToTriangle(outline: readonly Point[], triangle: readonly Point[]): Point[] {
  const [a, b, c] = triangle;
  const turn = Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  let points = outline.slice();
  for (let i = 0; i < 3 && points.length; i++) {
    const p = triangle[i], q = triangle[(i + 1) % 3];
    const side = (s: Point) => turn * ((q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]));
    const kept: Point[] = [];
    for (let j = 0; j < points.length; j++) {
      const s = points[j], e = points[(j + 1) % points.length];
      const ss = side(s), se = side(e);
      if (ss >= 0) kept.push(s);
      if ((ss >= 0) !== (se >= 0)) {
        const t = ss / (ss - se);
        kept.push([s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t]);
      }
    }
    points = kept;
  }
  return points;
}

/** How far a piece's triangles may differ from its true size (square metres) before they count as wrong. */
const STRAY = 0.01;

/** Lays a piece on the ground. False, and nothing laid, if its triangles don't cover just its own shape. */
function addPiece(patch: GroundPatch, terrain: GridGround, piece: Point[]): boolean {
  if (piece.length < 3) return true;
  const triangles = THREE.ShapeUtils.triangulateShape(piece.map(([x, z]) => new THREE.Vector2(x, z)), []);
  const covered = triangles.reduce((sum, corners) => sum + size(corners.map((i) => piece[i])), 0);
  if (piece.length > 3 && Math.abs(covered - size(piece)) > STRAY) return false;
  const start = patch.xs.length;
  for (const [x, z] of piece) {
    patch.xs.push(x);
    patch.ys.push(terrain.heightAt(x, z));
    patch.zs.push(z);
  }
  for (const [i, j, k] of triangles) {
    // Facing up (y), so it's seen from above.
    const [ax, az] = piece[i], [bx, bz] = piece[j], [cx, cz] = piece[k];
    const up = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    if (up >= 0) patch.triangles.push(start + i, start + j, start + k);
    else patch.triangles.push(start + i, start + k, start + j);
  }
  return true;
}

/** The area inside a ring of points. */
function size(points: readonly Point[]): number {
  return Math.abs(points.reduce((sum, [x, z], i) => {
    const [nx, nz] = points[(i + 1) % points.length];
    return sum + x * nz - nx * z;
  }, 0)) / 2;
}
