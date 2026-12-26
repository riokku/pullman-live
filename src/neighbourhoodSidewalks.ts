import * as THREE from 'three';
import type { FlatPoints, MapRoad } from './data';
import { CURB_WIDTH, type StreetSides } from './curbs';
import { offsetLine } from './lines';
import { densify, stripOnGround } from './ribbons';
import { shovelledSnow } from './winterPaving';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';
import type { CornerFinder } from './roundCorners';
import { bulbArc, outsideCircles, type Bulb } from './turningCircles';

/**
 * The sidewalks around town, as concrete slabs. They were painted into the ground's picture,
 * which holds less than one dot per metre, so up close they were a soft pale smudge. Now each is
 * a strip of concrete slabs: along every sidewalk path OpenStreetMap maps, and behind the curb on
 * each side of a street that has its sidewalk right there (`curbs.ts` works out which). The
 * blocks around downtown Main keep the sidewalks they have (decision 0037 and after). See
 * docs/decisions/0050-neighbourhood-sidewalks.md.
 */

/** How wide a sidewalk behind the curb is, and a mapped sidewalk path (metres). */
export const BEHIND_CURB_WIDTH = 1.6;
export const PATH_WIDTH = 1.8;
/** The concrete is scored into slabs this long (metres). */
export const SLAB = 1.5;
/** Downtown's blocks around Main, which have their own sidewalks. */
export const DOWNTOWN = { minX: -380, maxX: 25, minZ: 55, maxZ: 255 } as const;
/** How far apart the points along each sidewalk are, to follow the ground (metres; its grid is 8 m or more). */
const STEP = 3;
/** How far above the ground the concrete lies (metres); a hair more for some, so where two cross they don't flicker. */
const LIFT = 0.06;
const LIFT_STEP = 0.006;

/** Whether a point is among downtown's blocks around Main. */
export function inDowntown(x: number, z: number): boolean {
  return x >= DOWNTOWN.minX && x <= DOWNTOWN.maxX && z >= DOWNTOWN.minZ && z <= DOWNTOWN.maxZ;
}

/**
 * The runs of a line whose stretches are (`keep` true) or aren't (false) downtown, judged by
 * each stretch's middle.
 */
export function runs(line: FlatPoints, downtown: boolean): FlatPoints[] {
  const out: FlatPoints[] = [];
  let run: number[] = [];
  for (let i = 0; i + 3 < line.length; i += 2) {
    const keep = inDowntown((line[i] + line[i + 2]) / 2, (line[i + 1] + line[i + 3]) / 2) === downtown;
    if (keep) {
      if (!run.length) run.push(line[i], line[i + 1]);
      run.push(line[i + 2], line[i + 3]);
    } else if (run.length) {
      out.push(run);
      run = [];
    }
  }
  if (run.length) out.push(run);
  return out;
}

/** One sidewalk: its middle line and width. */
export interface SidewalkLine {
  p: FlatPoints;
  w: number;
}

/** The middle of each side's sidewalk behind the curb, as a line, for a street with `sides` (`curbs.ts`). */
export function behindCurb(road: MapRoad, sides: StreetSides | null): FlatPoints[] {
  if (!sides || road.k === 'path' || road.k === 'service' || road.b === 1) return [];
  const lines: FlatPoints[] = [];
  for (const side of [-1, 1] as const) {
    if ((side < 0 ? sides.left : sides.right) === 'y') lines.push(offsetLine(road.p, road.w / 2 + CURB_WIDTH + BEHIND_CURB_WIDTH / 2, side));
  }
  return lines;
}

/**
 * Every sidewalk outside downtown: the mapped sidewalk paths, and those behind the curbs. Round a
 * dead-end street's bulb (`turningCircles.ts`) the sidewalk behind its curb follows the bulb's curb
 * round, and the straight ones stop where they meet it. Round a rounded corner likewise.
 */
export function sidewalkLines(roads: readonly MapRoad[], sides: readonly (StreetSides | null)[], bulbs: readonly Bulb[] = [], corners?: CornerFinder): SidewalkLine[] {
  const lines: SidewalkLine[] = [];
  const out = BEHIND_CURB_WIDTH / 2 + CURB_WIDTH;
  const rounds = bulbs.filter((b) => b.sidewalk).map((b) => ({ x: b.x, z: b.z, r: b.r + out }));
  roads.forEach((road, i) => {
    if (road.k === 'path' && road.f) for (const p of runs(road.p, false)) lines.push({ p, w: PATH_WIDTH });
    for (const line of behindCurb(road, sides[i] ?? null)) {
      for (const p of runs(line, false)) for (const piece of outsideCircles(p, rounds)) {
        for (const straight of corners?.walksUpTo(piece) ?? [piece]) lines.push({ p: straight, w: BEHIND_CURB_WIDTH });
      }
    }
  });
  for (const p of corners?.walks() ?? []) lines.push({ p, w: BEHIND_CURB_WIDTH });
  for (const b of bulbs) {
    if (!b.sidewalk) continue;
    const arc = bulbArc(b, b.r + out, b.half + out);
    if (arc.length >= 4) lines.push({ p: arc, w: BEHIND_CURB_WIDTH });
  }
  return lines;
}

/**
 * The sidewalks as one strip each, lying on the ground (lifted clear of its folds, as the streets
 * are): u counts slabs along it, v runs 0 to 1 across.
 */
export function sidewalkGeometry(lines: readonly SidewalkLine[], terrain: Terrain): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  lines.forEach(({ p, w }, k) => {
    const line = densify(p, STEP);
    if (line.length < 4) return;
    const strip = stripOnGround(terrain, line, w);
    const lift = LIFT + (k % 3) * LIFT_STEP;
    const start = positions.length / 3;
    let along = 0;
    for (let v = 0; v < strip.xs.length; v++) {
      const i = Math.floor(v / strip.rows), r = v % strip.rows;
      if (r === 0 && i > 0) along += Math.hypot(line[i * 2] - line[i * 2 - 2], line[i * 2 + 1] - line[i * 2 - 1]);
      positions.push(strip.xs[v], strip.ys[v] + lift, strip.zs[v]);
      uvs.push(along / SLAB, r / (strip.rows - 1));
    }
    for (const t of strip.triangles) indices.push(start + t);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const CONCRETE = '#dcd6ca';
const JOINT = '#aea797';

/** Paints one slab: u along the sidewalk (the joint at its start), v across it, with its edges a little darker. */
export function paintSlab(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.fillStyle = CONCRETE;
  ctx.fillRect(0, 0, size, size);
  // A soft mottle in the concrete.
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 24; k++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,250,240,0.04)' : 'rgba(120,110,95,0.025)';
    const r = (0.08 + rand() * 0.18) * size;
    ctx.beginPath();
    ctx.ellipse(rand() * size, rand() * size, r * 1.5, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The edges, worn a little darker, and the joint across.
  const edge = Math.max(1, Math.round(size * 0.03));
  ctx.fillStyle = 'rgba(120,110,95,0.18)';
  ctx.fillRect(0, 0, size, edge);
  ctx.fillRect(0, size - edge, size, edge);
  ctx.fillStyle = JOINT;
  ctx.fillRect(0, 0, Math.max(1, Math.round(size * 0.025)), size);
}

/** The sidewalks' painted concrete slabs: one slab to each unit of u, snow lying on them in winter. */
export function slabMaterial(maxAnisotropy = 1): THREE.MeshLambertMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  paintSlab(canvas.getContext('2d')!, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  // Nudged in front of the parking lots, or their asphalt hides a path that runs along a lot's edge.
  const material = new THREE.MeshLambertMaterial({ map: texture, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  paintedFinish(material);
  // Snow lies on them too, shovelled clear in stretches, less often than downtown (`winterPaving.ts`).
  shovelledSnow(material, 0.6);
  return material;
}

/** The sidewalks around town, ready to add to the scene. */
export function buildNeighbourhoodSidewalks(lines: readonly SidewalkLine[], terrain: Terrain, maxAnisotropy = 1): THREE.Mesh {
  return neighbourhoodSidewalkMesh(sidewalkGeometry(lines, terrain), maxAnisotropy);
}

/** The same, from their shape. */
export function neighbourhoodSidewalkMesh(geometry: THREE.BufferGeometry, maxAnisotropy: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, slabMaterial(maxAnisotropy));
  mesh.name = 'neighbourhood-sidewalks';
  return mesh;
}
