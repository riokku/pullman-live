import type { MapRoad } from '../src/data';
import type { PavedGap } from '../src/crossingIslands';
import { SpatialGrid } from '../src/lines';
import { streetStrip } from '../src/ribbons';
import type { Terrain } from '../src/terrain';
import type { Bulb } from '../src/turningCircles';
import type * as THREE from 'three';

/** Looks through the whole town for scraps left at crossings, for `crossingIslands.test.ts`. */

/** Flat ground: only the shapes seen from above matter here. */
export const FLAT = { heightAt: () => 0, step: 8 } as unknown as Terrain;
/** The town is looked at in rows this far apart (m). */
const ROW = 0.25;
/** Edges this close together touch (m). */
const TOUCH = 0.01;
/** Bits of curb within this far of each other are one scrap (m). */
const TOGETHER = 6;
/** How far past a curb's front edge, each way, is looked at (m): beyond its back. */
const PAST = 0.4;

/** A scrap: where, and how big (m² of ground, or m of curb). */
export interface Scrap { x: number; z: number; size: number }

/** Every space closed in on all sides by streets, smaller than `most` m². */
export function closedGaps(roads: readonly MapRoad[], bulbs: readonly Bulb[], paved: readonly PavedGap[], most: number): Scrap[] {
  const rows = new Map<number, [number, number][]>();
  const cover = (r: number, from: number, to: number) => {
    const row = rows.get(r);
    if (row) row.push([from - TOUCH, to + TOUCH]);
    else rows.set(r, [[from - TOUCH, to + TOUCH]]);
  };
  const eachRow = (minZ: number, maxZ: number, at: (r: number, z: number) => void) => {
    for (let r = Math.ceil(minZ / ROW - 0.5); r <= Math.floor(maxZ / ROW - 0.5); r++) at(r, (r + 0.5) * ROW);
  };
  for (const road of roads) {
    if (road.k === 'path') continue;
    const { xs, zs, triangles } = streetStrip(FLAT, road.p, road.w);
    for (let t = 0; t < triangles.length; t += 3) {
      const c = [triangles[t], triangles[t + 1], triangles[t + 2]];
      eachRow(Math.min(...c.map((v) => zs[v])), Math.max(...c.map((v) => zs[v])), (r, z) => {
        const cuts: number[] = [];
        c.forEach((a, i) => {
          const b = c[(i + 1) % 3];
          if (zs[a] <= z !== zs[b] <= z) cuts.push(xs[a] + ((xs[b] - xs[a]) * (z - zs[a])) / (zs[b] - zs[a]));
        });
        if (cuts.length === 2) cover(r, Math.min(...cuts), Math.max(...cuts));
      });
    }
  }
  for (const { x, z: mid, r: radius } of [...bulbs, ...paved]) {
    eachRow(mid - radius, mid + radius, (r, z) => {
      const half = Math.sqrt(Math.max(0, radius * radius - (z - mid) ** 2));
      cover(r, x - half, x + half);
    });
  }
  // Join the uncovered runs of each row to those they touch in the row above.
  const parent: number[] = [], area: number[] = [], sx: number[] = [], sz: number[] = [];
  const top = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  let above: [number, number, number][] = [], aboveRow = -Infinity;
  for (const r of [...rows.keys()].sort((a, b) => a - b)) {
    const runs: [number, number, number][] = [];
    const open = (from: number, to: number) => {
      const id = parent.length, size = Number.isFinite(to - from) ? (to - from) * ROW : Infinity;
      parent.push(id); area.push(size); sx.push(((from + to) / 2) * size); sz.push((r + 0.5) * ROW * size);
      runs.push([from, to, id]);
      // The first row after a break is open to the outside.
      if (r !== aboveRow + 1) area[id] = Infinity;
    };
    let end = -Infinity;
    for (const [from, to] of rows.get(r)!.sort((a, b) => a[0] - b[0])) {
      if (from > end) open(end, from);
      end = Math.max(end, to);
    }
    open(end, Infinity);
    let first = 0;
    for (const [from, to, id] of runs) {
      while (first < above.length && above[first][1] <= from) first++;
      for (let k = first; k < above.length && above[k][0] < to; k++) {
        const a = top(above[k][2]), b = top(id);
        if (a === b) continue;
        parent[b] = a; area[a] += area[b]; sx[a] += sx[b]; sz[a] += sz[b];
      }
    }
    above = runs; aboveRow = r;
  }
  const gaps: Scrap[] = [];
  parent.forEach((p, i) => { if (p === i && area[i] < most) gaps.push({ x: sx[i] / area[i], z: sz[i] / area[i], size: area[i] }); });
  return gaps;
}

/** Whether a spot is on the asphalt, as it's drawn. */
export function asphalt(drawn: readonly MapRoad[]): (x: number, z: number) => boolean {
  const triangles = new SpatialGrid<number[]>(20);
  for (const road of drawn) {
    if (road.k === 'path') continue;
    const { xs, zs, triangles: t } = streetStrip(FLAT, road.p, road.w);
    for (let i = 0; i < t.length; i += 3) {
      const [a, b, c] = [t[i], t[i + 1], t[i + 2]];
      triangles.add(Math.min(xs[a], xs[b], xs[c]), Math.min(zs[a], zs[b], zs[c]), Math.max(xs[a], xs[b], xs[c]), Math.max(zs[a], zs[b], zs[c]), [xs[a], zs[a], xs[b], zs[b], xs[c], zs[c]]);
    }
  }
  return (x, z) => triangles.at(x, z).some(([ax, az, bx, bz, cx, cz]) => {
    const u = (bx - ax) * (z - az) - (bz - az) * (x - ax), v = (cx - bx) * (z - bz) - (cz - bz) * (x - bx), w = (ax - cx) * (z - cz) - (az - cz) * (x - cx);
    return (u >= -0.05 && v >= -0.05 && w >= -0.05) || (u <= 0.05 && v <= 0.05 && w <= 0.05);
  });
}

/** Where curbs run `least` m or more across a street, with asphalt past them on both sides. */
export function curbsAcross(curbs: THREE.Mesh, onAsphalt: (x: number, z: number) => boolean, least: number): Scrap[] {
  const { index, attributes: { position, aCast } } = curbs.geometry;
  const found: Scrap[] = [];
  for (let i = 0; i < index!.count; i += 6) {
    // The faces across the top go from the front edge (0) to the back (-1).
    const a = index!.getX(i), b = index!.getX(i + 1), d = index!.getX(i + 5);
    if (aCast.getY(a) !== 0 || aCast.getY(b) !== -1) continue;
    const dx = position.getX(d) - position.getX(a), dz = position.getZ(d) - position.getZ(a), length = Math.hypot(dx, dz);
    if (length < 0.05) continue;
    const parts = Math.ceil(length / ROW), sx = (-dz / length) * PAST, sz = (dx / length) * PAST;
    for (let k = 0; k < parts; k++) {
      const x = position.getX(a) + (dx * (k + 0.5)) / parts, z = position.getZ(a) + (dz * (k + 0.5)) / parts;
      if (onAsphalt(x + sx, z + sz) && onAsphalt(x - sx, z - sz)) {
        const near = found.find((f) => Math.hypot(f.x - x, f.z - z) < TOGETHER);
        if (near) near.size += length / parts;
        else found.push({ x, z, size: length / parts });
      }
    }
  }
  return found.filter((f) => f.size >= least);
}

/** Where two streets' ends meet at a bend with more than `least` m² of the bend's outside left bare. */
export function bittenBends(roads: readonly MapRoad[], onAsphalt: (x: number, z: number) => boolean, least: number): Scrap[] {
  const ends = new Map<string, number[]>();
  roads.forEach((r) => {
    if (r.k === 'path' || r.b === 1) return;
    for (const i of [0, r.p.length - 2]) {
      const key = `${r.p[i]},${r.p[i + 1]}`;
      ends.set(key, [...(ends.get(key) ?? []), r.w]);
    }
  });
  const out: Scrap[] = [];
  for (const [key, widths] of ends) {
    if (widths.length < 2) continue;
    const [x, z] = key.split(',').map(Number);
    // As far out as the second widest of them reaches.
    const reach = widths.sort((a, b) => b - a)[1] / 2, step = 0.2;
    let bare = 0;
    for (let a = -reach; a <= reach; a += step) for (let b = -reach; b <= reach; b += step) if (a * a + b * b < reach * reach && !onAsphalt(x + a, z + b)) bare += step * step;
    if (bare > least) out.push({ x, z, size: bare });
  }
  return out;
}
