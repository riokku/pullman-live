import * as THREE from 'three';
import { footprint, type HouseDoor } from './buildings';
import { CURB_WIDTH } from './curbs';
import type { MapBuilding, MapRoad } from './data';
import { DRIVEWAY_WIDTH, type Driveway } from './driveways';
import { pointInRing } from './houseKit';
import { SpatialGrid, stretchGrid, type Stretch } from './lines';
import { densify, stripOnGround } from './ribbons';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';

/**
 * Front steps and front walks for the storybook houses. Aerial photos of Pullman's
 * neighbourhoods show a narrow concrete walk from most front doors straight out to
 * the street, and every house's door stands a step above the ground. The map has
 * neither, so they are placed by rule: a step at each house's front door, and a walk
 * from it to the curb wherever that's a short, clear, straight run. Walks are kept
 * off the trees, bushes and buildings the map and the lidar survey know of, and a walk that
 * meets a driveway on its way out stops there, joining it.
 * See docs/decisions/0051-front-walks.md.
 */

/** A house's front door and its sill (see buildBuildings), its step, and its walk to the curb (`out` metres from the wall; 0 for none). */
export interface FrontWalk extends HouseDoor { out: number }

/** The step is this wide (along the wall)... */
export const STEP_WIDTH = 1.5;
/** ...and stands this far out from the wall. */
export const STEP_DEPTH = 0.9;
/** A walk is this wide (metres)... */
export const WALK_WIDTH = 1.1;
/** ...and no longer than this, from the wall to the curb. */
export const LONGEST = 24;
/** No tree trunk within this far of a walk's edge, or of the step. */
export const CLEAR_OF_TRUNKS = 0.4;
/** A bush may reach this share of its radius over a walk's edge (its leaves overhang). */
const BUSH_OVERLAP = 0.5;
/** How often to check along a walk for buildings in the way (metres). */
const STEP = 0.5;
/** A walk that meets a driveway runs this far onto it (metres), tucked under its edge. */
const ONTO_DRIVEWAY = 0.3;
/** How often to check along a walk for a driveway (metres). */
const DRIVEWAY_CHECK = 0.25;
/** Grid squares (metres) for finding the walks near a tree, a bush or a building. */
const CELL = 10;

/**
 * The step at each house's front door, and its walk straight out to the curb where that's a short
 * run clear of trees, bushes and buildings. A walk that meets a driveway stops there, joining it.
 *
 * @param doors the houses' front doors, as buildBuildings found them
 * @param trees trunks (from the lidar survey and the street trees)
 * @param bushes the survey's bushes, each with its radius
 * @param driveways the houses' driveways (see drivewayPlaces)
 */
export function frontWalkPlaces(
  doors: readonly HouseDoor[],
  buildings: readonly MapBuilding[],
  roads: readonly MapRoad[],
  trees: readonly { x: number; z: number }[],
  bushes: readonly { x: number; z: number; radius: number }[],
  driveways: readonly Driveway[] = [],
): FrontWalk[] {
  const half = WALK_WIDTH / 2;
  const curbs = stretchGrid(roads.flatMap((r, owner) => (r.k === 'minor' || r.k === 'major' ? [{ p: r.p, half: r.w / 2 + CURB_WIDTH, owner }] : [])));
  /** Each stretch filed once, so a curb in several squares counts once. */
  const seen = new Set<object>();

  // How far out of the wall each door's walk reaches the curb (0 if it doesn't).
  const walks: FrontWalk[] = doors.map((door) => {
    const { x, z, nx, nz } = door;
    const ex = x + nx * LONGEST, ez = z + nz * LONGEST;
    let out = Infinity;
    seen.clear();
    for (let i = Math.floor(Math.min(x, ex) / 25); i <= Math.floor(Math.max(x, ex) / 25); i++) {
      for (let k = Math.floor(Math.min(z, ez) / 25); k <= Math.floor(Math.max(z, ez) / 25); k++) {
        for (const s of curbs.at((i + 0.5) * 25, (k + 0.5) * 25)) {
          if (seen.has(s)) continue;
          seen.add(s);
          out = Math.min(out, rayIntoStretch(x, z, nx, nz, s));
        }
      }
    }
    // No street ahead, or the step is right on it; else tucked just under the curb's back.
    return { ...door, out: out > LONGEST || out <= STEP_DEPTH + STEP ? 0 : out + 0.05 };
  });
  meetDriveways(walks, driveways);

  // File each step-and-walk in the grid squares its box touches, then check what's near them.
  const filed = new SpatialGrid<number>(CELL);
  const boxes = walks.map((w) => {
    const reach = Math.max(STEP_DEPTH, w.out) + 0.1, wide = STEP_WIDTH / 2 + 0.1;
    const xs = [w.x - w.nz * wide, w.x + w.nz * wide, w.x + w.nx * reach - w.nz * wide, w.x + w.nx * reach + w.nz * wide];
    const zs = [w.z + w.nx * wide, w.z - w.nx * wide, w.z + w.nz * reach + w.nx * wide, w.z + w.nz * reach - w.nx * wide];
    return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
  });
  boxes.forEach(([minX, minZ, maxX, maxZ], i) => filed.add(minX, minZ, maxX, maxZ, i));
  const noStep = new Set<number>(), noWalk = new Set<number>();
  const across = (w: FrontWalk, px: number, pz: number) => Math.abs((px - w.x) * w.nz - (pz - w.z) * w.nx);
  const along = (w: FrontWalk, px: number, pz: number) => (px - w.x) * w.nx + (pz - w.z) * w.nz;
  /** Each walk filed in a grid square the box within `by` of (x, z) touches (perhaps more than once). */
  const nearEach = (x: number, z: number, by: number, visit: (i: number) => void): void => {
    for (let gx = Math.floor((x - by) / CELL); gx <= Math.floor((x + by) / CELL); gx++) {
      for (let gz = Math.floor((z - by) / CELL); gz <= Math.floor((z + by) / CELL); gz++) {
        for (const i of filed.at((gx + 0.5) * CELL, (gz + 0.5) * CELL)) visit(i);
      }
    }
  };

  for (const t of trees) {
    nearEach(t.x, t.z, CLEAR_OF_TRUNKS, (i) => {
      const w = walks[i], a = along(w, t.x, t.z), c = across(w, t.x, t.z);
      if (a > -0.1 && a < STEP_DEPTH + CLEAR_OF_TRUNKS && c < STEP_WIDTH / 2 + CLEAR_OF_TRUNKS) noStep.add(i);
      else if (a > 0 && a < w.out + CLEAR_OF_TRUNKS && c < half + CLEAR_OF_TRUNKS) noWalk.add(i);
    });
  }
  for (const b of bushes) {
    nearEach(b.x, b.z, b.radius, (i) => {
      const w = walks[i], a = along(w, b.x, b.z);
      if (a > STEP_DEPTH - b.radius && a < w.out + b.radius && across(w, b.x, b.z) < half + b.radius * BUSH_OVERLAP) noWalk.add(i);
    });
  }
  // No building (a neighbour's, a garage, or a wing of its own) across a walk: check its middle and both edges.
  const checkedFor = new Int32Array(walks.length).fill(-1);
  for (let index = 0; index < buildings.length; index++) {
    const p = buildings[index].p;
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (let k = 0; k + 1 < p.length; k += 2) {
      if (p[k] < minX) minX = p[k];
      if (p[k] > maxX) maxX = p[k];
      if (p[k + 1] < minZ) minZ = p[k + 1];
      if (p[k + 1] > maxZ) maxZ = p[k + 1];
    }
    let ring: [number, number][] | null = null;
    for (let gx = Math.floor(minX / CELL); gx <= Math.floor(maxX / CELL); gx++) {
      for (let gz = Math.floor(minZ / CELL); gz <= Math.floor(maxZ / CELL); gz++) {
        for (const i of filed.at((gx + 0.5) * CELL, (gz + 0.5) * CELL)) {
          const w = walks[i];
          if (checkedFor[i] === index || w.out === 0 || noWalk.has(i)) continue;
          checkedFor[i] = index;
          const [bx0, bz0, bx1, bz1] = boxes[i];
          if (bx1 < minX || bx0 > maxX || bz1 < minZ || bz0 > maxZ) continue;
          ring ??= footprint(p);
          walk: for (let d = STEP_DEPTH; d <= w.out; d += STEP) {
            for (const side of [-half, 0, half]) {
              const px = w.x + w.nx * d - w.nz * side, pz = w.z + w.nz * d + w.nx * side;
              if (px < minX || px > maxX || pz < minZ || pz > maxZ) continue;
              if (pointInRing([px, pz], ring)) { noWalk.add(i); break walk; }
            }
          }
        }
      }
    }
  }
  return walks.flatMap((w, i) => (noStep.has(i) ? [] : [noWalk.has(i) ? { ...w, out: 0 } : w]));
}

/**
 * Each walk that meets a driveway on its way to the curb (any part of its width) stops there,
 * running just onto the driveway, which carries on to the street. A walk that would meet one
 * right at its step has none.
 */
function meetDriveways(walks: FrontWalk[], driveways: readonly Driveway[]): void {
  if (driveways.length === 0) return;
  const wide = DRIVEWAY_WIDTH / 2;
  const grid = new SpatialGrid<{ x0: number; z0: number; ux: number; uz: number; length: number }>(CELL);
  for (const d of driveways) {
    const length = Math.hypot(d.x1 - d.x0, d.z1 - d.z0);
    if (length < 1e-6) continue;
    grid.add(Math.min(d.x0, d.x1) - wide, Math.min(d.z0, d.z1) - wide, Math.max(d.x0, d.x1) + wide, Math.max(d.z0, d.z1) + wide,
      { x0: d.x0, z0: d.z0, ux: (d.x1 - d.x0) / length, uz: (d.z1 - d.z0) / length, length });
  }
  const half = WALK_WIDTH / 2;
  const near = new Set<{ x0: number; z0: number; ux: number; uz: number; length: number }>();
  for (const w of walks) {
    if (w.out === 0) continue;
    // The driveways filed in the grid squares the walk's box touches.
    near.clear();
    const ex = w.x + w.nx * w.out, ez = w.z + w.nz * w.out;
    for (let gx = Math.floor((Math.min(w.x, ex) - half) / CELL); gx <= Math.floor((Math.max(w.x, ex) + half) / CELL); gx++) {
      for (let gz = Math.floor((Math.min(w.z, ez) - half) / CELL); gz <= Math.floor((Math.max(w.z, ez) + half) / CELL); gz++) {
        for (const s of grid.at((gx + 0.5) * CELL, (gz + 0.5) * CELL)) near.add(s);
      }
    }
    if (near.size === 0) continue;
    meet: for (let d = STEP_DEPTH; d <= w.out; d += DRIVEWAY_CHECK) {
      for (const side of [-half, 0, half]) {
        const px = w.x + w.nx * d - w.nz * side, pz = w.z + w.nz * d + w.nx * side;
        for (const s of near) {
          const ox = px - s.x0, oz = pz - s.z0, along = ox * s.ux + oz * s.uz;
          if (along < 0 || along > s.length || Math.abs(ox * -s.uz + oz * s.ux) > wide) continue;
          w.out = d <= STEP_DEPTH + STEP ? 0 : Math.min(w.out, d + ONTO_DRIVEWAY);
          break meet;
        }
      }
    }
  }
}

/**
 * How far along the ray from (x, z) in unit direction (dx, dz) it first comes within `s.half` of the
 * stretch (0 if it starts there; Infinity if it never does): into the band along it or a round end.
 */
export function rayIntoStretch(x: number, z: number, dx: number, dz: number, s: Stretch): number {
  let best = Infinity;
  // The round ends.
  for (const [cx, cz] of [[s.x0, s.z0], [s.x1, s.z1]]) {
    const ox = x - cx, oz = z - cz;
    const b = ox * dx + oz * dz, c = ox * ox + oz * oz - s.half * s.half;
    if (c <= 0) return 0;
    const disc = b * b - c;
    if (disc >= 0 && -b - Math.sqrt(disc) >= 0) best = Math.min(best, -b - Math.sqrt(disc));
  }
  // The band between them: within `half` across the stretch and between its ends along it.
  const length = Math.hypot(s.x1 - s.x0, s.z1 - s.z0);
  if (length > 1e-6) {
    const ux = (s.x1 - s.x0) / length, uz = (s.z1 - s.z0) / length;
    const ox = x - s.x0, oz = z - s.z0;
    let lo = 0, hi = Infinity;
    for (const [start, rate, min, max] of [
      [ox * -uz + oz * ux, dx * -uz + dz * ux, -s.half, s.half],
      [ox * ux + oz * uz, dx * ux + dz * uz, 0, length],
    ]) {
      if (Math.abs(rate) < 1e-9) {
        if (start < min || start > max) { lo = Infinity; break; }
        continue;
      }
      const t0 = (min - start) / rate, t1 = (max - start) / rate;
      lo = Math.max(lo, Math.min(t0, t1));
      hi = Math.min(hi, Math.max(t0, t1));
    }
    if (lo <= hi) best = Math.min(best, lo);
  }
  return best;
}

/** How far a walk floats over the ground: under the driveways and sidewalks where they meet. */
const LIFT = 0.04;
/** The walk's concrete is scored into squares this long (metres). */
const SLAB = 1.2;

/** All the walks as one surface, following the ground (fold-safe, as the streets are). */
export function walkGeometry(walks: readonly FrontWalk[], terrain: Terrain): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (const w of walks) {
    if (w.out <= 0) continue;
    // From just under the step's front edge to the curb.
    const from = STEP_DEPTH - 0.1;
    const line = densify([w.x + w.nx * from, w.z + w.nz * from, w.x + w.nx * w.out, w.z + w.nz * w.out], Math.min(2, terrain.step / 2));
    const strip = stripOnGround(terrain, line, WALK_WIDTH);
    const start = positions.length / 3;
    for (let v = 0; v < strip.xs.length; v++) {
      const i = Math.floor(v / strip.rows), r = v % strip.rows;
      const along = Math.hypot(line[i * 2] - line[0], line[i * 2 + 1] - line[1]);
      positions.push(strip.xs[v], strip.ys[v] + LIFT, strip.zs[v]);
      uvs.push(along / SLAB, r / (strip.rows - 1));
    }
    for (const t of strip.triangles) indices.push(start + t);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A step rises no more than this; a higher door gets a second, lower step in front. */
const RISE = 0.3;

const STEP_TOP: [number, number, number] = [0.86, 0.83, 0.78];
const STEP_SIDE: [number, number, number] = [0.66, 0.63, 0.58];

/**
 * The front steps: a concrete block from the ground up to the door's sill, and a second, lower
 * block in front where the door stands high over sloping ground.
 */
export function stepGeometry(walks: readonly FrontWalk[], groundAt: (x: number, z: number) => number): THREE.BufferGeometry {
  const positions: number[] = [], colours: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[], colour: [number, number, number]) => {
    for (const p of [a, b, c, a, c, d]) {
      positions.push(p[0], p[1], p[2]);
      colours.push(...colour);
    }
  };
  /** A block on the door's line, from `near` to `far` out of the wall, `half` wide either side, from `bottom` to `top`. */
  const block = (w: FrontWalk, near: number, far: number, half: number, bottom: number, top: number) => {
    const at = (d: number, s: number, y: number) => [w.x + w.nx * d - w.nz * s, y, w.z + w.nz * d + w.nx * s];
    // Wound anticlockwise seen from outside, so each face looks out.
    quad(at(near, half, top), at(far, half, top), at(far, -half, top), at(near, -half, top), STEP_TOP);
    quad(at(far, -half, bottom), at(far, -half, top), at(far, half, top), at(far, half, bottom), STEP_SIDE);
    quad(at(near, -half, bottom), at(near, -half, top), at(far, -half, top), at(far, -half, bottom), STEP_SIDE);
    quad(at(far, half, bottom), at(far, half, top), at(near, half, top), at(near, half, bottom), STEP_SIDE);
  };
  for (const w of walks) {
    const floor = w.floor;
    const ground = Math.min(
      groundAt(w.x, w.z),
      groundAt(w.x + w.nx * STEP_DEPTH - w.nz * STEP_WIDTH / 2, w.z + w.nz * STEP_DEPTH + w.nx * STEP_WIDTH / 2),
      groundAt(w.x + w.nx * STEP_DEPTH + w.nz * STEP_WIDTH / 2, w.z + w.nz * STEP_DEPTH - w.nx * STEP_WIDTH / 2),
    );
    const top = floor - 0.01;
    block(w, -0.05, STEP_DEPTH, STEP_WIDTH / 2, ground - 0.3, top);
    if (top - ground > RISE + 0.08) {
      const lower = Math.max(ground + 0.12, top - RISE);
      block(w, STEP_DEPTH - 0.05, STEP_DEPTH + 0.4, STEP_WIDTH / 2 - 0.1, ground - 0.3, lower);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const CONCRETE = '#ddd7cb';
const JOINT = '#aca594';

/** Paints one square of walk: u along it (the joint at its start), v across it, its edges a little darker. */
export function paintWalkSlab(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.fillStyle = CONCRETE;
  ctx.fillRect(0, 0, size, size);
  let seed = 23;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 18; k++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,250,240,0.05)' : 'rgba(120,110,95,0.03)';
    const r = (0.08 + rand() * 0.16) * size;
    ctx.beginPath();
    ctx.ellipse(rand() * size, rand() * size, r * 1.4, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const edge = Math.max(1, Math.round(size * 0.04));
  ctx.fillStyle = 'rgba(110,100,85,0.2)';
  ctx.fillRect(0, 0, size, edge);
  ctx.fillRect(0, size - edge, size, edge);
  ctx.fillStyle = JOINT;
  ctx.fillRect(0, 0, Math.max(1, Math.round(size * 0.03)), size);
}

/** Snow lies on the steps and walks too, a little thinner (they get shovelled). */
function snowy(material: THREE.MeshLambertMaterial, name: string): void {
  patchShader(material, name, (shader) => {
    shader.uniforms.uWalkSnow = SNOW_UNIFORM;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWalkSnow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), uWalkSnow * 0.7);');
  });
}

/** The front steps and walks, ready to add to the scene. */
export function buildFrontWalks(
  walks: readonly FrontWalk[], terrain: Terrain, maxAnisotropy = 1,
): THREE.Group {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  paintWalkSlab(canvas.getContext('2d')!, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  const walkMaterial = new THREE.MeshLambertMaterial({ map: texture });
  paintedFinish(walkMaterial);
  snowy(walkMaterial, 'front-walk-snow');
  const walkMesh = new THREE.Mesh(walkGeometry(walks, terrain), walkMaterial);
  walkMesh.name = 'front-walks';
  walkMesh.receiveShadow = true;

  const stepMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  paintedFinish(stepMaterial);
  snowy(stepMaterial, 'front-step-snow');
  const steps = new THREE.Mesh(stepGeometry(walks, (x, z) => terrain.heightAt(x, z)), stepMaterial);
  steps.name = 'front-steps';
  steps.castShadow = steps.receiveShadow = true;

  const group = new THREE.Group();
  group.name = 'front-walks-and-steps';
  group.add(walkMesh, steps);
  return group;
}
