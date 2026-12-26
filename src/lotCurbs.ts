import * as THREE from 'three';
import { CURB_HEIGHT, CURB_WIDTH, curbMaterial } from './curbs';
import type { FlatPoints, MapArea, MapData } from './data';
import { distanceToSegment, SpatialGrid, stretchGrid } from './lines';
import { ConcreteSweep } from './paintedConcrete';
import { insideRing, lotSurface } from './parkingLots';
import { densify } from './ribbons';
import type { Terrain } from './terrain';

/**
 * Concrete curbs round the parking lots, where they meet the grass (decision 0200). The map
 * doesn't say which lots have one, so every paved lot does, with openings for its aisles,
 * streets, paths, buildings and the lot next door. Gravel lots have none, and neither do the
 * lots traced by hand, whose real curbs are in `siteFixes.ts`.
 */

/** The lots' edges are checked this often (m), and a straight stretch of curb has a corner about this often. */
const CHECK_EVERY = 1;
const CORNER_EVERY = 4;
/** No piece of curb is shorter than this (m). */
const SHORTEST = 5;
/** A curb stops this far from the edge of a service road or path, and of a street, which has its own curb and sidewalk (m). */
const ROAD_CLEAR = 0.35;
const STREET_CLEAR = 2.2;
/** It's left out where there's a building or another lot this close behind it (m)... */
const BEHIND = 0.5;
/** ...or a curb traced by hand this near. */
const TRACED_CLEAR = 1;
/** How far the feet reach below the lot and the grass, as the ground bends between corners (m). */
const SINK = { front: 0.12, back: 0.12 };
/** The lots float this far over the ground (as `parkingLots.ts` lays them). */
const LOT_LIFT = 0.03;
/** The curbs are drawn in squares of the town this big, so those out of view are skipped (m). */
const BLOCK = 500;

/** A point on a lot's edge, and the way out of the lot there (longer at corners, so the curb keeps its width). */
export interface EdgePoint { x: number; z: number; ox: number; oz: number }

/** A lot's edge as points at least every `CHECK_EVERY` metres, with the way out at each. */
export function lotEdge(ring: FlatPoints): EdgePoint[] {
  const line = densify(ring, CHECK_EVERY);
  const points: [number, number][] = [];
  let area = 0;
  for (let i = 0; i + 3 < line.length; i += 2) {
    area += line[i] * line[i + 3] - line[i + 2] * line[i + 1];
    if (Math.hypot(line[i + 2] - line[i], line[i + 3] - line[i + 1]) > 1e-3) points.push([line[i], line[i + 1]]);
  }
  const turn = area > 0 ? 1 : -1, n = points.length;
  const out = (i: number): [number, number] => {
    const [ax, az] = points[(i + n) % n], [bx, bz] = points[(i + 1) % n], len = Math.hypot(bx - ax, bz - az);
    return [((bz - az) / len) * turn, (-(bx - ax) / len) * turn];
  };
  return points.map(([x, z], i) => {
    const [ax, az] = out(i - 1), [bx, bz] = out(i);
    const share = Math.max(0.35, 1 + ax * bx + az * bz);
    return { x, z, ox: (ax + bx) / share, oz: (az + bz) / share };
  });
}

/** The stretches of curb: each a run of points along a lot's edge (a whole edge ends where it starts). */
export function lotCurbLines(map: Pick<MapData, 'areas' | 'roads'> & Partial<Pick<MapData, 'buildings'>>, traced: readonly FlatPoints[] = []): EdgePoint[][] {
  const isLot = (a: MapArea) => a.k === 'parking' && a.p.length >= 8;
  const lots = ringGrid(map.areas.filter(isLot).map((a) => a.p));
  const buildings = ringGrid((map.buildings ?? []).map((b) => b.p));
  const roads = stretchGrid(map.roads.map((r, owner) => ({ p: r.p, half: r.w / 2 + (r.k === 'minor' || r.k === 'major' ? STREET_CLEAR : ROAD_CLEAR), owner })));
  const byHand = stretchGrid(traced.map((p, owner) => ({ p, half: TRACED_CLEAR, owner })));
  const near = (grid: typeof roads, x: number, z: number) => grid.at(x, z).some((s) => distanceToSegment(x, z, s.x0, s.z0, s.x1, s.z1) < s.half);
  const within = (grid: ReturnType<typeof ringGrid>, x: number, z: number, but?: FlatPoints) => grid.at(x, z).some((ring) => ring !== but && insideRing(x, z, ring));
  const runs: EdgePoint[][] = [];
  for (const lot of map.areas) {
    if (!isLot(lot) || lot.t || lotSurface(lot) === 'gravel') continue;
    const edge = lotEdge(lot.p), n = edge.length;
    if (n < 3) continue;
    const open = edge.map(({ x, z, ox, oz }) => {
      const bx = x + ox * BEHIND, bz = z + oz * BEHIND;
      return !near(roads, x, z) && !near(roads, x + ox * CURB_WIDTH, z + oz * CURB_WIDTH) && !near(byHand, x, z)
        && !within(buildings, x, z) && !within(buildings, bx, bz) && !within(lots, x, z, lot.p) && !within(lots, bx, bz);
    });
    const gap = open.indexOf(false);
    if (gap < 0) { runs.push(thinned([...edge, edge[0]])); continue; }
    let run: EdgePoint[] = [];
    for (let k = 1; k <= n; k++) {
      const i = (gap + k) % n;
      if (open[i]) { run.push(edge[i]); continue; }
      if (run.length > 1 && lengthOf(run) >= SHORTEST) runs.push(thinned(run));
      run = [];
    }
  }
  return runs;
}

export function ringGrid(rings: readonly FlatPoints[]): SpatialGrid<FlatPoints> {
  const grid = new SpatialGrid<FlatPoints>(50);
  for (const p of rings) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      minX = Math.min(minX, p[i]); maxX = Math.max(maxX, p[i]);
      minZ = Math.min(minZ, p[i + 1]); maxZ = Math.max(maxZ, p[i + 1]);
    }
    grid.add(minX, minZ, maxX, maxZ, p);
  }
  return grid;
}

function lengthOf(run: readonly EdgePoint[]): number {
  let length = 0;
  for (let i = 1; i < run.length; i++) length += Math.hypot(run[i].x - run[i - 1].x, run[i].z - run[i - 1].z);
  return length;
}

/** Keeps a run's ends and bends, and a point every `CORNER_EVERY` metres between. */
function thinned(run: readonly EdgePoint[]): EdgePoint[] {
  let last = run[0];
  return run.filter((q, i) => {
    const bend = i === 0 || i === run.length - 1 || Math.abs(Math.hypot(q.ox, q.oz) - 1) > 1e-4;
    if (!bend && Math.hypot(q.x - last.x, q.z - last.z) < CORNER_EVERY) return false;
    last = q;
    return true;
  });
}

/** The curbs, ready to add to the scene. */
export function buildLotCurbs(...args: Parameters<typeof lotCurbShapes>): THREE.Group {
  return lotCurbMeshes(lotCurbShapes(...args));
}

/** The lots' curbs, ready to add to the scene. */
export function lotCurbMeshes(blocks: readonly THREE.BufferGeometry[]): THREE.Group {
  const group = new THREE.Group(), material = curbMaterial();
  group.name = 'lot-curbs';
  for (const block of blocks) {
    const mesh = new THREE.Mesh(block, material);
    mesh.name = 'lot-curbs';
    group.add(mesh);
  }
  return group;
}

/** Works out the lots' curbs, a shape for each block of the town. */
export function lotCurbShapes(map: Parameters<typeof lotCurbLines>[0], terrain: Terrain, traced: readonly FlatPoints[] = []): THREE.BufferGeometry[] {
  const blocks = new Map<string, ConcreteSweep>();
  for (const run of lotCurbLines(map, traced)) {
    const key = `${Math.floor(run[0].x / BLOCK)},${Math.floor(run[0].z / BLOCK)}`;
    let sweep = blocks.get(key);
    if (!sweep) blocks.set(key, sweep = new ConcreteSweep());
    sweep.add(run.map(({ x, z, ox, oz }) => {
      const bx = x + ox * CURB_WIDTH, bz = z + oz * CURB_WIDTH;
      const lot = terrain.heightAt(x, z) + LOT_LIFT, land = terrain.heightAt(bx, bz);
      const top = Math.max(lot + CURB_HEIGHT, land + 0.05);
      return [[x, lot - SINK.front, z], [x, top, z], [bx, top, bz], [bx, land - SINK.back, bz]];
    }), SINK);
  }
  return [...blocks.values()].map((sweep) => sweep.geometry());
}
