import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The countryside past the edge of the map (decision 0071). It was a flat skirt, so beyond the
 * town the Palouse looked like a tablecloth. Now it rolls: soft hills a few hundred metres across
 * and up to about 55 m high, like the real wheat hills round Pullman, rising gently from the map's
 * edge (where they meet the lidar ground exactly) and sinking out of sight under the fog far away.
 * The hills are made up from a seeded pattern, not surveyed: the lidar stops at the map's edge.
 */

/** How far out each ring of the countryside lies from the map's edge (metres): close together near it, where it shows. */
export const RINGS = [0, 25, 60, 110, 180, 270, 380, 520, 700, 920, 1180, 1500, 1900, 2400, 3000, 3800, 4800, 6000, 7000];
/** The hills grow to full height over about this far from the map's edge (metres)... */
const RISE_OVER = 300;
/** ...and the edge's own height eases to the edge's average over about this far. */
const LEVEL_OVER = 1500;
/** At the far edge the ground has sunk this far, out of sight under the fog (metres). */
const FAR_DROP = 30;

/** A steady number from 0 to 1 for a grid corner (no Math.random, so the hills are the same on every visit). */
function cornerHash(i: number, j: number, seed: number): number {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise from -1 to 1, one bump about every grid square. */
function smoothNoise(x: number, z: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(z);
  const fx = x - i, fz = z - j;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = cornerHash(i, j, seed), b = cornerHash(i + 1, j, seed);
  const c = cornerHash(i, j + 1, seed), d = cornerHash(i + 1, j + 1, seed);
  return ((a + (b - a) * sx) * (1 - sz) + (c + (d - c) * sx) * sz) * 2 - 1;
}

/** How far the rolling hills rise or dip at a point (metres): big hills, smaller ones on them, and swells on those. */
export function palouseRise(x: number, z: number): number {
  return 38 * smoothNoise(x / 520, z / 520, 1) + 15 * smoothNoise(x / 210, z / 210, 2) + 5 * smoothNoise(x / 90, z / 90, 3);
}

/** The countryside's height `d` metres out from a point on the map's edge at `edgeY` (with the edge's average `meanY`), at (x, z). */
export function countrysideHeight(x: number, z: number, d: number, edgeY: number, meanY: number, reach: number): number {
  const level = edgeY + (meanY - edgeY) * (1 - Math.exp(-d / LEVEL_OVER));
  const rise = palouseRise(x, z) * (1 - Math.exp(-d / RISE_OVER));
  return level + rise - FAR_DROP * (d / reach) ** 2;
}

/** One side of the map's edge: its points (x, height, z) in order, and the way out from it (unit x, z). */
export interface EdgeSide {
  points: [number, number, number][];
  dir: [number, number];
}

/** The rings' distances out from the edge for a countryside reaching `reach` metres. */
function ringDistances(reach: number): number[] {
  return RINGS.map((d) => (d * reach) / RINGS[RINGS.length - 1]);
}

/** The height of a countryside point `d` out from an edge point at `edgeY` (the edge itself a hair low). */
function vertexHeight(sides: readonly EdgeSide[], reach: number): (x: number, z: number, d: number, edgeY: number) => number {
  const all = sides.flatMap((s) => s.points);
  const meanY = all.reduce((sum, p) => sum + p[1], 0) / all.length;
  return (x, z, d, edgeY) => (d === 0 ? edgeY - 0.05 : countrysideHeight(x, z, d, edgeY, meanY, reach));
}

/**
 * The countryside as rings round the map's edge, each ring following the edge outward; the corners
 * are filled ring by ring between one side and the next. The first ring is the edge itself (a hair
 * lower, so it never shows through the ground), so the two meet without a gap.
 */
export function countrysideGeometry(sides: readonly EdgeSide[], reach = RINGS[RINGS.length - 1]): THREE.BufferGeometry {
  const rings = ringDistances(reach);
  const vertexY = vertexHeight(sides, reach);
  const positions: number[] = [];
  const indices: number[] = [];
  const push = (x: number, z: number, d: number, edgeY: number) => {
    positions.push(x, vertexY(x, z, d, edgeY), z);
    return positions.length / 3 - 1;
  };
  /** Joins two rows of points (each running the same way) with triangles. */
  const join = (inner: number[], outer: number[]) => {
    for (let i = 0; i + 1 < inner.length; i++) indices.push(inner[i], outer[i], inner[i + 1], inner[i + 1], outer[i], outer[i + 1]);
  };
  sides.forEach((side, s) => {
    let previous: number[] | null = null;
    for (const d of rings) {
      const row = side.points.map(([x, y, z]) => push(x + side.dir[0] * d, z + side.dir[1] * d, d, y));
      if (previous) join(previous, row);
      previous = row;
    }
    // The corner between this side and the next: at each ring, from this side's last point out
    // along its way, round the diagonal, to the next side's first point out along the next way.
    const next = sides[(s + 1) % sides.length];
    const [x, y, z] = side.points[side.points.length - 1];
    let previousCorner: number[] | null = null;
    for (const d of rings) {
      const row = [
        push(x + side.dir[0] * d, z + side.dir[1] * d, d, y),
        push(x + (side.dir[0] + next.dir[0]) * d, z + (side.dir[1] + next.dir[1]) * d, d, y),
        push(x + next.dir[0] * d, z + next.dir[1] * d, d, y),
      ];
      if (previousCorner) join(previousCorner, row);
      previousCorner = row;
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  // Where a side's rings meet a corner's, they share their points, so the light runs smoothly across.
  const merged = mergeVertices(geometry, 0.01);
  merged.computeVertexNormals();
  return merged;
}

/** Height at (x, z) on the triangle a–b–c (each x, height, z), or null when the point is outside it. */
function onTriangle(x: number, z: number, a: number[], b: number[], c: number[]): number | null {
  const det = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
  if (Math.abs(det) < 1e-9) return null;
  const wa = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / det;
  const wb = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / det;
  const wc = 1 - wa - wb;
  if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) return null;
  return wa * a[1] + wb * b[1] + wc * c[1];
}

/**
 * The countryside's height at any point outside the map, matching its triangles exactly, so roads
 * and buildings past the edge sit on the hills rather than floating over them or sinking in. Each
 * side's points must be evenly spaced in a straight line, as the map's edge is.
 */
export function countrysideHeightAt(sides: readonly EdgeSide[], reach = RINGS[RINGS.length - 1]): (x: number, z: number) => number {
  const rings = ringDistances(reach);
  const vertexY = vertexHeight(sides, reach);
  /** The ring just inside distance d, and how far (0–1) d is towards the next one. */
  const ringAt = (d: number): [number, number] => {
    d = Math.min(Math.max(d, 0), reach);
    let i = 0;
    while (i < rings.length - 2 && rings[i + 1] <= d) i++;
    return [i, (d - rings[i]) / (rings[i + 1] - rings[i])];
  };
  return (x, z) => {
    for (let s = 0; s < sides.length; s++) {
      const side = sides[s];
      const [ax, , az] = side.points[0];
      const [bx, , bz] = side.points[side.points.length - 1];
      const length = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / length, uz = (bz - az) / length;
      const along = (x - ax) * ux + (z - az) * uz;
      const out = (x - ax) * side.dir[0] + (z - az) * side.dir[1];
      if (out < 0) continue;
      if (along >= 0 && along <= length) {
        // Straight out from this side: its rows are evenly spaced, so the quad is a rectangle.
        const f = Math.min((along / length) * (side.points.length - 1), side.points.length - 1.0001);
        const j = Math.floor(f), tj = f - j;
        const [i, ti] = ringAt(out);
        const p0 = side.points[j], p1 = side.points[j + 1];
        const h = (p: [number, number, number], d: number) => vertexY(p[0] + side.dir[0] * d, p[2] + side.dir[1] * d, d, p[1]);
        const h00 = h(p0, rings[i]), h10 = h(p1, rings[i]), h01 = h(p0, rings[i + 1]), h11 = h(p1, rings[i + 1]);
        // Split along the outer[j]–inner[j+1] diagonal, as countrysideGeometry joins them.
        if (tj + ti <= 1) return h00 + (h10 - h00) * tj + (h01 - h00) * ti;
        return h11 + (h01 - h11) * (1 - tj) + (h10 - h11) * (1 - ti);
      }
      const next = sides[(s + 1) % sides.length];
      const a = (x - bx) * side.dir[0] + (z - bz) * side.dir[1];
      const b = (x - bx) * next.dir[0] + (z - bz) * next.dir[1];
      if (along > length && a >= 0 && b >= 0) {
        // In the corner past this side's last point: rings there are squares round that point.
        const edgeY = side.points[side.points.length - 1][1];
        const [i] = ringAt(Math.max(a, b));
        const corner = (d: number, k: number) => {
          const [dx, dz] = k === 0 ? side.dir : k === 2 ? next.dir : [side.dir[0] + next.dir[0], side.dir[1] + next.dir[1]];
          const px = bx + dx * d, pz = bz + dz * d;
          return [px, vertexY(px, pz, d, edgeY), pz];
        };
        const k = a >= b ? 0 : 1;
        const in0 = corner(rings[i], k), in1 = corner(rings[i], k + 1);
        const out0 = corner(rings[i + 1], k), out1 = corner(rings[i + 1], k + 1);
        const y = onTriangle(x, z, in0, out0, in1) ?? onTriangle(x, z, in1, out0, out1);
        if (y !== null) return y;
        return (in0[1] + in1[1] + out0[1] + out1[1]) / 4;
      }
    }
    return vertexY(x, z, 0, sides[0].points[0][1]);
  };
}
