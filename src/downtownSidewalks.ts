import * as THREE from 'three';
import type { MapBuilding, MapRoad } from './data';
import { shovelledSnow } from './winterPaving';
import { paintedFinish } from './storybook';
import { mainAt, MAIN } from './streetTrees';

/**
 * Downtown's sidewalks since Main Street was rebuilt in 2024: pale concrete, scored into squares,
 * running from the curb to the shopfronts, with a band of red brick along the curb (where the
 * street trees and lamp posts stand) and stripes of brick across to the shops. The ground painting
 * is too coarse for paving this fine, so these are laid over it as their own surface.
 * See docs/decisions/0037-downtown-sidewalks.md.
 */

/** Where they run along Main: from Grand Avenue to Spring Street, by x (metres east). */
export const SIDEWALK_SPAN = { fromX: -368, toX: 12 } as const;
/** How often the sidewalk's edges are measured along the street (metres). */
const STEP = 1;
/** The brick band runs from the curb's face back this far (metres), taking in the curb itself. */
export const BRICK_BAND = 1.5;
/** A stripe of brick crosses the sidewalk once every this many metres along it, this wide. */
export const STRIPE_EVERY = 9.6;
export const STRIPE_WIDTH = 0.6;
/** The concrete is scored into squares this size (metres). */
export const SCORE = 1.6;
/** Shopfronts further than this from the curb don't count: the sidewalk there is as wide as its neighbours'. */
const FURTHEST_SHOP = 9;
/** Where no shop stands anywhere along a stretch, the sidewalk is this wide (metres). */
const USUAL_WIDTH = 5;
/** The paving runs this far in under a shop's wall, so no grass shows at its foot. */
export const UNDER_WALL = 0.3;
/** How far it floats over the ground, to stay clear of the ground painting but under the tree grates (metres). */
const LIFT = 0.015;

/** One point along a stretch of sidewalk: its edge at the curb's face, its outer edge, and how far along the stretch it is. */
export interface SidewalkPoint {
  curb: [number, number];
  outer: [number, number];
  /** metres along the stretch from its start */
  along: number;
  /** metres from the curb's face to the outer edge */
  width: number;
  /** whether a shop's wall stands at the outer edge here (not a gap filled in from the shops either side) */
  shop: boolean;
}

/** Each map's sidewalk stretches, once worked out. */
const worked = new WeakMap<readonly MapRoad[], WeakMap<readonly MapBuilding[], SidewalkPoint[][]>>();

/**
 * Both of downtown Main's sidewalks, as stretches between the crossing streets: each from the
 * curb's face out to the shopfronts. Where there's no shop (a parking lot, a gap), the sidewalk
 * keeps to the width of the shops either side of it.
 */
export function sidewalkStretches(roads: readonly MapRoad[], buildings: readonly MapBuilding[]): SidewalkPoint[][] {
  // Worked out once for a map: the benches, the side streets and the paving all ask.
  const known = worked.get(roads)?.get(buildings);
  if (known) return known;
  const stretches = workOutStretches(roads, buildings);
  if (!worked.has(roads)) worked.set(roads, new WeakMap());
  worked.get(roads)!.set(buildings, stretches);
  return stretches;
}

/** Whether a road comes anywhere near this part of Main Street, from west to east. */
function nearSpan(p: readonly number[]): boolean {
  const xs = p.filter((_, i) => i % 2 === 0);
  return Math.min(...xs) < SIDEWALK_SPAN.toX + 60 && Math.max(...xs) > SIDEWALK_SPAN.fromX - 60;
}

function workOutStretches(roads: readonly MapRoad[], buildings: readonly MapBuilding[]): SidewalkPoint[][] {
  const main = roads.filter((r) => r.n === MAIN && r.k !== 'path');
  // Other streets cut the sidewalk; alleys and driveways (service roads) don't.
  const crossing = roads.filter((r) => r.n !== MAIN && (r.k === 'major' || r.k === 'minor') && nearSpan(r.p));
  const nearby = buildings.filter(({ p }) => {
    for (let i = 0; i < p.length; i += 2) if (p[i] > SIDEWALK_SPAN.fromX - 20 && p[i] < SIDEWALK_SPAN.toX + 20) return true;
    return false;
  });
  const stretches: SidewalkPoint[][] = [];
  for (const side of [-1, 1]) {
    let stretch: { x: number; z: number; nx: number; nz: number; half: number; shop: number | null }[] = [];
    const finish = () => {
      const points = unfolded(toPoints(stretch));
      if (points.length >= 2) stretches.push(points);
      stretch = [];
    };
    for (let x = SIDEWALK_SPAN.fromX; x <= SIDEWALK_SPAN.toX; x += STEP) {
      const at = mainAt(main, x);
      if (!at) {
        finish();
        continue;
      }
      let nx = at.dz, nz = -at.dx;
      if (Math.sign(nz) !== side) {
        nx = -nx;
        nz = -nz;
      }
      const half = at.width / 2;
      const shop = shopfrontDistance(nearby, at.x + nx * half, at.z + nz * half, nx, nz);
      const reach = shop ?? USUAL_WIDTH;
      const onCrossing = [0, reach / 2, reach].some((d) => {
        const px = at.x + nx * (half + d), pz = at.z + nz * (half + d);
        return crossing.some((r) => fromLine(r.p, px, pz) < r.w / 2);
      });
      if (onCrossing) {
        finish();
        continue;
      }
      stretch.push({ x: at.x, z: at.z, nx, nz, half, shop });
    }
    finish();
  }
  return stretches;
}

/**
 * A stretch's points, its gaps between shops filled in from the shops either side (`usual` wide
 * where no shop stands anywhere along it).
 */
export function toPoints(stretch: readonly { x: number; z: number; nx: number; nz: number; half: number; shop: number | null }[], usual = USUAL_WIDTH): SidewalkPoint[] {
  const known = stretch.flatMap((s, i) => (s.shop === null ? [] : [i]));
  let along = 0;
  return stretch.map((s, i) => {
    if (i > 0) along += Math.hypot(s.x - stretch[i - 1].x, s.z - stretch[i - 1].z);
    let width = usual;
    if (s.shop !== null) width = s.shop + UNDER_WALL;
    else if (known.length) {
      const after = known.find((k) => k > i);
      const before = [...known].reverse().find((k) => k < i);
      const shopAt = (k: number) => stretch[k].shop! + UNDER_WALL;
      if (before === undefined) width = shopAt(after!);
      else if (after === undefined) width = shopAt(before);
      else width = shopAt(before) + ((shopAt(after) - shopAt(before)) * (i - before)) / (after - before);
    }
    const cx = s.x + s.nx * s.half, cz = s.z + s.nz * s.half;
    return { curb: [cx, cz], outer: [cx + s.nx * width, cz + s.nz * width], along, width, shop: s.shop !== null };
  });
}

/**
 * Leaves out points where the sidewalk's outer edge would step backwards (on the inside of a bend
 * in Main, or where it narrows sharply), which would fold the paving over on itself.
 */
export function unfolded(points: readonly SidewalkPoint[]): SidewalkPoint[] {
  const kept: SidewalkPoint[] = [];
  for (const p of points) {
    const last = kept[kept.length - 1];
    if (last) {
      const dx = p.curb[0] - last.curb[0], dz = p.curb[1] - last.curb[1];
      if ((p.outer[0] - last.outer[0]) * dx + (p.outer[1] - last.outer[1]) * dz <= 0.1 * Math.hypot(dx, dz)) continue;
    }
    kept.push(p);
  }
  return kept;
}

/** How far out from the curb's face (along nx, nz) the first shop wall is, if one is near enough. */
export function shopfrontDistance(buildings: readonly MapBuilding[], x: number, z: number, nx: number, nz: number, furthest = FURTHEST_SHOP): number | null {
  const near = buildings.filter(({ p }) => within(p, x, z, furthest + 1));
  for (let d = 0; d <= furthest; d += 0.25) {
    if (near.some(({ p }) => inside(p, x + nx * d, z + nz * d))) return d;
  }
  return null;
}

/** Whether the box round an outline comes this close to a point. */
function within(p: readonly number[], x: number, z: number, reach: number): boolean {
  let west = Infinity, east = -Infinity, north = Infinity, south = -Infinity;
  for (let i = 0; i < p.length; i += 2) {
    west = Math.min(west, p[i]);
    east = Math.max(east, p[i]);
    north = Math.min(north, p[i + 1]);
    south = Math.max(south, p[i + 1]);
  }
  return x > west - reach && x < east + reach && z > north - reach && z < south + reach;
}

/** Whether a point is inside an outline (x, z pairs). */
export function inside(p: readonly number[], x: number, z: number): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  }
  return hit;
}

/** How far a point is from a road's middle line (metres). */
export function fromLine(p: readonly number[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
    const l2 = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - (ax + (bx - ax) * t), z - (az + (bz - az) * t)));
  }
  return best;
}

/** Where across the sidewalk each row of its surface's points goes, as shares of its width, so it follows the ground. */
const ACROSS = [0, 0.25, 0.5, 0.75, 1];

/**
 * The sidewalks' surface: a strip for each stretch, following the ground, its texture coordinates
 * in paving tiles (`STRIPE_EVERY` metres each way) so the pattern keeps its size however wide the walk.
 */
export function sidewalkGeometry(stretches: readonly SidewalkPoint[][], groundAt: (x: number, z: number) => number): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (const stretch of stretches) {
    const start = positions.length / 3;
    for (const p of stretch) {
      for (const t of ACROSS) {
        const x = p.curb[0] + (p.outer[0] - p.curb[0]) * t, z = p.curb[1] + (p.outer[1] - p.curb[1]) * t;
        positions.push(x, groundAt(x, z) + LIFT, z);
        uvs.push(p.along / STRIPE_EVERY, (p.width * t) / STRIPE_EVERY);
      }
    }
    const cols = ACROSS.length;
    // Wind the triangles so they face up: out from the curb, then along, turns one way on the
    // north side and the other on the south.
    const [p0, p1] = stretch;
    const up = (p0.outer[1] - p0.curb[1]) * (p1.curb[0] - p0.curb[0]) - (p0.outer[0] - p0.curb[0]) * (p1.curb[1] - p0.curb[1]) > 0;
    for (let i = 0; i + 1 < stretch.length; i++) {
      for (let j = 0; j + 1 < cols; j++) {
        const a = start + i * cols + j, b = a + cols;
        if (up) indices.push(a, a + 1, b, a + 1, b + 1, b);
        else indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const CONCRETE = '#dcd6ca';
const JOINT = '#b4ad9f';
const BRICKS = ['#a24d3b', '#ad5744', '#97452f', '#b2604a', '#9d4a39'];
const MORTAR = '#c6a088';

/**
 * Paints one paving tile, `STRIPE_EVERY` metres each way: u along the street, v out from the curb.
 * Without `withBricks`, it's plain scored concrete, as on the streets crossing Main.
 */
export function paintPaving(ctx: CanvasRenderingContext2D, size: number, withBricks = true): void {
  const m = size / STRIPE_EVERY;
  ctx.fillStyle = CONCRETE;
  ctx.fillRect(0, 0, size, size);
  // A soft mottle in the concrete, steady from tile to tile.
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 220; k++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,250,240,0.10)' : 'rgba(120,110,95,0.07)';
    const r = (0.2 + rand() * 0.5) * m;
    ctx.beginPath();
    ctx.ellipse(rand() * size, rand() * size, r * 1.6, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Score lines.
  ctx.fillStyle = JOINT;
  const joint = Math.max(1, Math.round(0.035 * m));
  for (let along = 0; along < STRIPE_EVERY; along += SCORE) ctx.fillRect(Math.round(along * m), 0, joint, size);
  for (let out = withBricks ? BRICK_BAND : 0; out < STRIPE_EVERY; out += SCORE) ctx.fillRect(0, Math.round(out * m), size, joint);
  if (!withBricks) return;
  // The brick band along the curb, and the stripe across: bricks in running bond, long side along the street.
  bricks(ctx, m, 0, 0, STRIPE_EVERY, BRICK_BAND, rand, true);
  bricks(ctx, m, STRIPE_EVERY - STRIPE_WIDTH, BRICK_BAND, STRIPE_WIDTH, STRIPE_EVERY - BRICK_BAND, rand, false);
}

/** Lays bricks over a rectangle (metres: from u0, v0, so wide and so deep), lengthways along u or across it. */
export function bricks(ctx: CanvasRenderingContext2D, m: number, u0: number, v0: number, wide: number, deep: number, rand: () => number, alongU: boolean): void {
  ctx.fillStyle = MORTAR;
  ctx.fillRect(u0 * m, v0 * m, wide * m, deep * m);
  const [long, short] = [0.2, 0.1];
  const gap = Math.max(1, 0.015 * m);
  const rows = alongU ? deep / short : wide / short;
  const run = alongU ? wide : deep;
  for (let r = 0; r < rows; r++) {
    for (let s = -(r % 2) * (long / 2); s < run; s += long) {
      ctx.fillStyle = BRICKS[Math.floor(rand() * BRICKS.length)];
      const a = Math.max(0, s), b = Math.min(run, s + long);
      if (alongU) ctx.fillRect((u0 + a) * m + gap / 2, (v0 + r * short) * m + gap / 2, (b - a) * m - gap, short * m - gap);
      else ctx.fillRect((u0 + r * short) * m + gap / 2, (v0 + a) * m + gap / 2, short * m - gap, (b - a) * m - gap);
    }
  }
}

/** The paving's material: its painted tile, with snow lying on it in winter. */
export function pavingMaterial(withBricks: boolean, maxAnisotropy = 1): THREE.MeshLambertMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  paintPaving(canvas.getContext('2d')!, 512, withBricks);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  // The canvas's top row is the curb's edge (v = 0).
  texture.flipY = false;
  texture.anisotropy = maxAnisotropy;
  const material = new THREE.MeshLambertMaterial({ map: texture, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  paintedFinish(material);
  // Snow lies on the sidewalks too, shovelled clear in stretches by the shops (`winterPaving.ts`).
  shovelledSnow(material, 0.4);
  return material;
}

/** Downtown Main's sidewalks, ready to add to the scene. */
export function buildDowntownSidewalks(roads: readonly MapRoad[], buildings: readonly MapBuilding[], groundAt: (x: number, z: number) => number, maxAnisotropy = 1): THREE.Mesh {
  const mesh = new THREE.Mesh(sidewalkGeometry(sidewalkStretches(roads, buildings), groundAt), pavingMaterial(true, maxAnisotropy));
  mesh.name = 'downtown-sidewalks';
  return mesh;
}
