import * as THREE from 'three';
import type { MapBuilding, MapRoad } from './data';
import { type SidewalkPoint, fromLine, inside, pavingMaterial, shopfrontDistance, sidewalkGeometry, sidewalkStretches, toPoints, unfolded } from './downtownSidewalks';
import { MAIN } from './streetTrees';

/**
 * The sidewalks along the streets that cross downtown Main: Grand Avenue, Kamiaken Street and Pine
 * Street. An aerial photo shows plain concrete there, from the curb to the shopfronts, so they're
 * the same pale scored concrete as Main's but without its brick. Each runs from Main's sidewalk
 * for one downtown block. See docs/decisions/0045-side-street-sidewalks.md.
 */

/** Which streets, and how far along each from Main their sidewalks run (metres). */
export const SIDE_STREETS: readonly { name: string; length: number }[] = [
  { name: 'Grand Avenue', length: 45 },
  { name: 'North Grand Avenue', length: 45 },
  { name: 'Northeast Kamiaken Street', length: 50 },
  { name: 'Southeast Kamiaken Street', length: 75 },
  { name: 'Southeast Pine Street', length: 75 },
];
/** Where no shop stands anywhere along a stretch, the sidewalk is this wide (metres). */
export const SIDE_WIDTH = 3;
/** Shopfronts further than this from the curb don't count (metres). */
const FURTHEST_SHOP = 8;
/** Leave out scraps shorter than this many points (a metre apart), cut off between two streets. */
const SHORTEST = 6;
/** How often the sidewalk's edges are measured along the street (metres). */
const STEP = 1;

/** Points along a road's middle line every `STEP` metres for `length` metres from its end nearest `from`, with its heading there. */
function walk(p: readonly number[], from: (x: number, z: number) => number, length: number): { x: number; z: number; dx: number; dz: number }[] {
  let pts: [number, number][] = [];
  for (let i = 0; i < p.length; i += 2) pts.push([p[i], p[i + 1]]);
  if (from(...pts[pts.length - 1]) < from(...pts[0])) pts = pts.reverse();
  const out: { x: number; z: number; dx: number; dz: number }[] = [];
  let travelled = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [[ax, az], [bx, bz]] = [pts[i], pts[i + 1]];
    const l = Math.hypot(bx - ax, bz - az);
    if (!l) continue;
    for (let t = out.length * STEP - travelled; t < l && out.length * STEP <= length; t += STEP) {
      out.push({ x: ax + ((bx - ax) * t) / l, z: az + ((bz - az) * t) / l, dx: (bx - ax) / l, dz: (bz - az) / l });
    }
    travelled += l;
  }
  return out;
}

/**
 * The stretches of sidewalk along the side streets, on both sides of each: from the curb's face out
 * to the shopfronts, leaving off where they meet Main's sidewalks or another street.
 */
export function sideStreetStretches(roads: readonly MapRoad[], buildings: readonly MapBuilding[], mainStretches = sidewalkStretches(roads, buildings)): SidewalkPoint[][] {
  const main = roads.filter((r) => r.n === MAIN && r.k !== 'path');
  const streets = roads.filter((r) => r.k === 'major' || r.k === 'minor');
  // Main's sidewalks, as little four-sided pieces, so these stop where they begin.
  const mainWalks = mainStretches.flatMap((stretch) =>
    stretch.slice(1).map((b, i) => {
      const a = stretch[i];
      return [...a.curb, ...a.outer, ...b.outer, ...b.curb];
    }),
  );
  let walksHere = mainWalks;
  const onMain = (x: number, z: number) => main.some((r) => fromLine(r.p, x, z) < r.w / 2 + 0.3) || walksHere.some((q) => inside(q, x, z));
  const fromMain = (x: number, z: number) => Math.min(...main.map((r) => fromLine(r.p, x, z)));
  const stretches: SidewalkPoint[][] = [];
  for (const { name, length } of SIDE_STREETS) {
    // Only the piece of the street that meets Main: the same names run on across town.
    const meetsMain = (r: MapRoad) => Math.min(fromMain(r.p[0], r.p[1]), fromMain(r.p[r.p.length - 2], r.p[r.p.length - 1])) < 3;
    for (const road of roads.filter((r) => r.n === name && r.k !== 'path' && meetsMain(r))) {
      // Only Main's sidewalk pieces near this street can meet it.
      const [ex, ez] = fromMain(road.p[0], road.p[1]) < 3 ? [road.p[0], road.p[1]] : [road.p[road.p.length - 2], road.p[road.p.length - 1]];
      walksHere = mainWalks.filter((q) => Math.hypot(q[0] - ex, q[1] - ez) < 30);
      const others = streets.filter((r) => r.n !== name && r.n !== MAIN && fromLine(r.p, ex, ez) < length + 30);
      const near = buildings.filter(({ p }) => p.some((v, i) => i % 2 === 0 && Math.hypot(v - ex, p[i + 1] - ez) < length + 30));
      const half = road.w / 2;
      for (const side of [-1, 1]) {
        let stretch: { x: number; z: number; nx: number; nz: number; half: number; shop: number | null }[] = [];
        const clear = (x: number, z: number) => !onMain(x, z) && !others.some((r) => fromLine(r.p, x, z) < r.w / 2);
        const finish = () => {
          // A gap between shops takes its width from the shops either side, so check again across its whole width.
          let run: SidewalkPoint[] = [];
          const keep = () => {
            const points = unfolded(run);
            if (points.length >= SHORTEST) stretches.push(points);
            run = [];
          };
          for (const p of toPoints(stretch, SIDE_WIDTH)) {
            const ok = [0.05, 0.5, 0.95, 1].every((t) => clear(p.curb[0] + (p.outer[0] - p.curb[0]) * t, p.curb[1] + (p.outer[1] - p.curb[1]) * t));
            if (ok) run.push(p);
            else keep();
          }
          keep();
          stretch = [];
        };
        for (const at of walk(road.p, fromMain, length)) {
          const nx = -at.dz * side, nz = at.dx * side;
          const shop = shopfrontDistance(near, at.x + nx * half, at.z + nz * half, nx, nz, FURTHEST_SHOP);
          const reach = (shop ?? SIDE_WIDTH) + 0.3;
          const blocked = [0.05, reach / 2, reach].some((d) => !clear(at.x + nx * (half + d), at.z + nz * (half + d)));
          if (blocked) finish();
          else stretch.push({ x: at.x, z: at.z, nx, nz, half, shop });
        }
        finish();
      }
    }
  }
  return stretches;
}

/** The side streets' sidewalks, ready to add to the scene. */
export function buildSideStreetSidewalks(roads: readonly MapRoad[], buildings: readonly MapBuilding[], groundAt: (x: number, z: number) => number, maxAnisotropy = 1): THREE.Mesh {
  const mesh = new THREE.Mesh(sidewalkGeometry(sideStreetStretches(roads, buildings), groundAt), pavingMaterial(false, maxAnisotropy));
  mesh.name = 'side-street-sidewalks';
  return mesh;
}
