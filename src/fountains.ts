import * as THREE from 'three';
import type { MapData } from './data';
import { DETAIL_TIME } from './details';
import { StreetFinder } from './roadMarkings';
import { SNOW_UNIFORM, type Season } from './seasons';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import { WATER_LIGHT, WATER_LIGHT_GLSL } from './waterLight';

/**
 * Pullman's fountains, where OpenStreetMap maps them (decision 0077): a stone
 * basin with a pedestal in the middle that spouts a jet of water into a bowl,
 * spilling over into the pool below. A fountain mapped by its basin's outline
 * (the octagon on campus) is built to that outline; one mapped only as a point
 * gets a small round basin. The water is turned off in winter: the basin
 * stands empty and snow settles in it.
 */

/** A fountain mapped only as a point gets a basin this wide across (metres). */
export const SMALL_BASIN = 2.2;
/** The basin's stone rim: how thick, and how high above the highest ground round it (metres). */
export const RIM = 0.3;
export const RIM_HEIGHT = 0.45;
/** The water lies this far below the top of the rim, and the basin's floor this far (metres). */
const WATER_DROP = 0.1;
const FLOOR_DROP = 0.38;
/** The basin's round edge, in this many sides. */
const ROUND_SIDES = 16;
/** A fountain mapped on a street or a building is moved out to the nearest clear spot, at most this far (metres). */
const MAX_STEP = 6;
/** The water runs in these seasons; in the rest it's turned off. */
export const RUNNING: readonly Season[] = ['spring', 'summer', 'fall'];

const STONE = '#ddd3c2';
const STONE_DARK = '#b9ad99';
const WATER = new THREE.Color('#5aa8b8');

type Point = [number, number];

/** One fountain, ready to build. */
export interface Fountain {
  x: number;
  z: number;
  /** The inside edge of the rim, round the water. */
  ring: Point[];
  /** How far from the middle to the inside of the rim, at its nearest (metres). */
  reach: number;
  /** The top of the rim (metres above sea level, like the ground). */
  level: number;
}

function circle(x: number, z: number, radius: number, sides: number): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    pts.push([x + Math.cos(a) * radius, z + Math.sin(a) * radius]);
  }
  return pts;
}

function insidePolygon(x: number, z: number, p: readonly number[]): boolean {
  let inside = false;
  for (let i = 0, j = p.length - 2; i + 1 < p.length; j = i, i += 2) {
    const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** The ring of points pushed out by `by` metres from the middle (x, z), along each corner's mitred outward direction. */
export function pushedOut(pts: readonly Point[], by: number): Point[] {
  return pts.map((p, i) => {
    const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
    const n1 = outward(a, p, pts), n2 = outward(p, b, pts);
    let nx = n1[0] + n2[0], nz = n1[1] + n2[1];
    const len = Math.hypot(nx, nz) || 1;
    nx /= len; nz /= len;
    const cos = Math.max(0.5, nx * n1[0] + nz * n1[1]);
    return [p[0] + (nx * by) / cos, p[1] + (nz * by) / cos];
  });
}

/** The unit direction square to the side a→b, pointing away from the ring's middle. */
function outward(a: Point, b: Point, ring: readonly Point[]): Point {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nx = (b[1] - a[1]) / len, nz = -(b[0] - a[0]) / len;
  let cx = 0, cz = 0;
  for (const [x, z] of ring) { cx += x; cz += z; }
  cx /= ring.length; cz /= ring.length;
  const mx = (a[0] + b[0]) / 2 - cx, mz = (a[1] + b[1]) / 2 - cz;
  return mx * nx + mz * nz >= 0 ? [nx, nz] : [-nx, -nz];
}

/**
 * The fountains from the map, each set level. A mapped outline is the basin's
 * outside edge; the rim is built just inside it. A fountain that would stand
 * on a street or in a building is moved to the nearest clear spot, or left out.
 */
export function fountainsOf(map: Pick<MapData, 'roads' | 'buildings'> & Partial<Pick<MapData, 'fountains'>>, groundAt: (x: number, z: number) => number): Fountain[] {
  const streets = new StreetFinder(map.roads.filter((r) => r.k !== 'path'));
  const fountains: Fountain[] = [];
  for (const f of map.fountains ?? []) {
    let outer: Point[];
    if (f.p && f.p.length >= 8) {
      outer = [];
      for (let i = 0; i + 1 < f.p.length; i += 2) outer.push([f.p[i], f.p[i + 1]]);
      const [fx, fz] = outer[0], [lx, lz] = outer[outer.length - 1];
      if (fx === lx && fz === lz) outer.pop();
    } else {
      outer = circle(f.x, f.z, SMALL_BASIN / 2, ROUND_SIDES);
    }
    const near = map.buildings.filter(({ p }) => p.some((v, i) => (i % 2 ? Math.abs(v - f.z) : Math.abs(v - f.x)) < 80));
    const clear = (dx: number, dz: number) =>
      outer.every(([x, z]) => !streets.at(x + dx, z + dz, 0.6) && !near.some((b) => insidePolygon(x + dx, z + dz, b.p))) &&
      !near.some((b) => insidePolygon(f.x + dx, f.z + dz, b.p));
    let shift: Point | null = clear(0, 0) ? [0, 0] : null;
    for (let r = 0.5; !shift && r <= MAX_STEP; r += 0.5) {
      for (let k = 0; k < 16 && !shift; k++) {
        const a = (k / 16) * Math.PI * 2;
        if (clear(Math.cos(a) * r, Math.sin(a) * r)) shift = [Math.cos(a) * r, Math.sin(a) * r];
      }
    }
    if (!shift) continue;
    const [sx, sz] = shift;
    outer = outer.map(([x, z]) => [x + sx, z + sz]);
    let cx = 0, cz = 0;
    for (const [x, z] of outer) { cx += x; cz += z; }
    cx /= outer.length; cz /= outer.length;
    const ring = pushedOut(outer, -RIM);
    let reach = Infinity;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      reach = Math.min(reach, distanceToSide(cx, cz, a, b));
    }
    if (!(reach > 0.4)) continue;
    let top = -Infinity;
    for (const [x, z] of outer) top = Math.max(top, groundAt(x, z));
    top = Math.max(top, groundAt(cx, cz));
    fountains.push({ x: cx, z: cz, ring, reach, level: top + RIM_HEIGHT });
  }
  return fountains;
}

const UP = [0, 1, 0] as const;

/** Whether the triangle a, b, c (counter-clockwise seen from its front) faces the way `face` points. */
function facing(a: readonly number[], b: readonly number[], c: readonly number[], face: readonly number[]): boolean {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  return nx * face[0] + ny * face[1] + nz * face[2] >= 0;
}

function distanceToSide(x: number, z: number, a: Point, b: Point): number {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / len2)) : 0;
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

/** How far out from its middle each fountain reaches: for the car to bump into in drive mode, and to keep bushes off it. */
export function fountainCircles(fountains: readonly Fountain[]): { x: number; z: number; r: number }[] {
  return fountains.map((f) => {
    let r = 0;
    for (const [x, z] of f.ring) r = Math.max(r, Math.hypot(x - f.x, z - f.z));
    return { x: f.x, z: f.z, r: r + RIM };
  });
}

/** The size of the centre piece, scaled to the basin: the pedestal's height, the bowl's reach and its height. */
export function centrePiece(f: Pick<Fountain, 'reach'>): { pedestal: number; bowl: number; bowlTop: number } {
  const s = Math.min(1, f.reach / 1.6);
  return { pedestal: 0.12 + 0.1 * s, bowl: 0.35 + 0.45 * s, bowlTop: 0.45 + 0.55 * s };
}

/**
 * The stone: each basin's rim (a flat top, a lip down to the floor inside and
 * a skirt down past the ground outside), the floor, and the pedestal and bowl
 * in the middle.
 */
export function stoneGeometry(fountains: readonly Fountain[], groundAt: (x: number, z: number) => number): THREE.BufferGeometry {
  const positions: number[] = [], colours: number[] = [];
  const light = new THREE.Color(STONE), dark = new THREE.Color(STONE_DARK);
  // Each face is turned to look the way `face` points.
  const tri = (a: number[], b: number[], c: number[], colour: THREE.Color, face: readonly number[]) => {
    positions.push(...a, ...(facing(a, b, c, face) ? [...b, ...c] : [...c, ...b]));
    for (let i = 0; i < 3; i++) colours.push(colour.r, colour.g, colour.b);
  };
  const quad = (a: number[], b: number[], c: number[], d: number[], colour: THREE.Color, face: readonly number[]) => {
    tri(a, b, c, colour, face);
    tri(a, c, d, colour, face);
  };
  for (const f of fountains) {
    const inner = f.ring, outer = pushedOut(inner, RIM);
    const top = f.level, floor = f.level - FLOOR_DROP;
    for (let i = 0; i < inner.length; i++) {
      const j = (i + 1) % inner.length;
      const [ix, iz] = inner[i], [jx, jz] = inner[j], [ox, oz] = outer[i], [px, pz] = outer[j];
      const out = [(ix + jx) / 2 - f.x, 0, (iz + jz) / 2 - f.z], into = [-out[0], 0, -out[2]];
      quad([ix, top, iz], [jx, top, jz], [px, top, pz], [ox, top, oz], light, UP);
      quad([jx, top, jz], [ix, top, iz], [ix, floor, iz], [jx, floor, jz], dark, into);
      quad([ox, top, oz], [px, top, pz], [px, groundAt(px, pz) - 0.2, pz], [ox, groundAt(ox, oz) - 0.2, oz], light, out);
      tri([f.x, floor, f.z], [jx, floor, jz], [ix, floor, iz], dark, UP);
    }
    // The pedestal and its bowl, turned on a lathe.
    const { pedestal, bowl, bowlTop } = centrePiece(f);
    const profile = [
      [pedestal * 1.5, 0], [pedestal * 1.5, 0.08], [pedestal, 0.16], [pedestal, bowlTop - 0.22],
      [bowl * 0.35, bowlTop - 0.16], [bowl, bowlTop - 0.02], [bowl, bowlTop], [bowl - 0.06, bowlTop], [bowl * 0.3, bowlTop - 0.1],
      [0.07, bowlTop - 0.1], [0.07, bowlTop + 0.12], [0, bowlTop + 0.14],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const lathe = new THREE.LatheGeometry(profile, 12).toNonIndexed();
    const p = lathe.getAttribute('position');
    for (let i = 0; i < p.count; i += 3) {
      const shade = p.getY(i) < bowlTop - 0.11 && p.getY(i) > 0.15 ? light : dark;
      for (let k = 0; k < 3; k++) {
        positions.push(f.x + p.getX(i + k), floor + p.getY(i + k), f.z + p.getZ(i + k));
        colours.push(shade.r, shade.g, shade.b);
      }
    }
    lathe.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The water: the pool inside each rim and the little pool in the bowl, each
 * point marked with how far it is from the fountain's middle (metres), for
 * the rings spreading out from where the water falls.
 */
export function waterGeometry(fountains: readonly Fountain[]): THREE.BufferGeometry {
  const positions: number[] = [], spread: number[] = [];
  const add = (x: number, y: number, z: number, f: Fountain) => {
    positions.push(x, y, z);
    spread.push(Math.hypot(x - f.x, z - f.z));
  };
  // Each triangle faces up.
  const tri = (a: number[], b: number[], c: number[], f: Fountain) => {
    for (const [x, y, z] of facing(a, b, c, UP) ? [a, b, c] : [a, c, b]) add(x, y, z, f);
  };
  for (const f of fountains) {
    const y = f.level - WATER_DROP;
    for (let i = 0; i < f.ring.length; i++) {
      const [ax, az] = f.ring[i], [bx, bz] = f.ring[(i + 1) % f.ring.length];
      tri([f.x, y, f.z], [bx, y, bz], [ax, y, az], f);
    }
    const { bowl, bowlTop } = centrePiece(f);
    const by = f.level - FLOOR_DROP + bowlTop - 0.04;
    const r = bowl - 0.06;
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
      tri([f.x, by, f.z], [f.x + Math.cos(a1) * r, by, f.z + Math.sin(a1) * r], [f.x + Math.cos(a0) * r, by, f.z + Math.sin(a0) * r], f);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('spread', new THREE.Float32BufferAttribute(spread, 1));
  return geometry;
}

/**
 * The falling water: a jet straight up from the top of the pedestal, and a
 * thin sheet spilling over the bowl's lip into the pool, each marked with how
 * far along the fall each point is (0 where the water leaves, 1 where it lands).
 */
export function sprayGeometry(fountains: readonly Fountain[]): THREE.BufferGeometry {
  const positions: number[] = [], fall: number[] = [];
  const sides = 12;
  const tube = (x: number, z: number, rings: readonly [number, number, number][]) => {
    for (let k = 0; k + 1 < rings.length; k++) {
      const [r0, y0, t0] = rings[k], [r1, y1, t1] = rings[k + 1];
      for (let i = 0; i < sides; i++) {
        const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
        const p00 = [x + Math.cos(a0) * r0, y0, z + Math.sin(a0) * r0], p01 = [x + Math.cos(a1) * r0, y0, z + Math.sin(a1) * r0];
        const p10 = [x + Math.cos(a0) * r1, y1, z + Math.sin(a0) * r1], p11 = [x + Math.cos(a1) * r1, y1, z + Math.sin(a1) * r1];
        positions.push(...p00, ...p10, ...p11, ...p00, ...p11, ...p01);
        fall.push(t0, t1, t1, t0, t1, t0);
      }
    }
  };
  for (const f of fountains) {
    const floor = f.level - FLOOR_DROP;
    const { bowl, bowlTop } = centrePiece(f);
    const nozzle = floor + bowlTop + 0.14;
    const jet = 0.35 + 0.35 * Math.min(1, f.reach / 1.6);
    // The jet rises, thins, and opens into a little crown that falls back into the bowl.
    tube(f.x, f.z, [[0.05, nozzle, 0], [0.035, nozzle + jet * 0.7, 0.35], [0.02, nozzle + jet, 0.5], [0.12, nozzle + jet * 0.92, 0.65], [0.26, nozzle + jet * 0.55, 0.85], [bowl * 0.6, floor + bowlTop - 0.02, 1]]);
    // The sheet over the bowl's lip, curling out and down to the pool.
    const water = f.level - WATER_DROP;
    tube(f.x, f.z, [[bowl + 0.005, floor + bowlTop, 0], [bowl + 0.07, floor + bowlTop - 0.08, 0.2], [bowl + 0.13, (floor + bowlTop + water) / 2, 0.6], [bowl + 0.16, water, 1]]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('fall', new THREE.Float32BufferAttribute(fall, 1));
  geometry.computeVertexNormals();
  return geometry;
}

/** The water and spray of every fountain built, shown only while the water's running. */
const runningWater = new Set<THREE.Object3D>();
let running = true;

/** Turns the water on in its seasons, and off in the rest. */
export function setFountainSeason(season: Season): void {
  running = RUNNING.includes(season);
  for (const o of runningWater) o.visible = running;
}

function stoneMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  paintedFinish(material);
  patchShader(material, 'fountain-stone-snow', (shader) => {
    shader.uniforms.uFountainSnow = SNOW_UNIFORM;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vFountainUp;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvFountainUp = objectNormal.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFountainSnow;\nvarying float vFountainUp;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), uFountainSnow * smoothstep(0.6, 0.9, vFountainUp) * 0.9);');
  });
  return material;
}

function waterMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ color: WATER });
  patchShader(material, 'fountain-water', (shader) => {
    Object.assign(shader.uniforms, { uFountainTime: DETAIL_TIME }, WATER_LIGHT);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float spread;\nvarying float vSpread;\nvarying vec3 vFountainWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpread = spread;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFountainWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uFountainTime;\nvarying float vSpread;\nvarying vec3 vFountainWorld;\n${WATER_LIGHT_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
// Rings spreading out from where the water falls, fading toward the rim.
float rings = sin(vSpread * 14.0 - uFountainTime * 5.0) * exp(-vSpread * 0.9);
float fountainFar = smoothstep(0.04, 0.2, fwidth(vSpread));
vec3 fountainNormal = waterRipple(vFountainWorld.xz * 3.0, vec2(uFountainTime * 0.12, -uFountainTime * 0.1), 0.25 + 0.3 * abs(rings), fountainFar);
vec4 fountainSheen = waterSheen(normalize(vFountainWorld - cameraPosition), fountainNormal, 1.0, 0.0);
diffuseColor.rgb *= fountainSheen.a * (1.0 + rings * 0.08 * (1.0 - fountainFar));
diffuseColor.rgb += vec3(1.0) * smoothstep(0.55, 0.95, rings) * 0.12 * (1.0 - fountainFar);
vec3 fountainSheenAdd = fountainSheen.rgb;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += fountainSheenAdd;');
  });
  return material;
}

function sprayMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ color: 0xeaf6fa, transparent: true, depthWrite: false, side: THREE.DoubleSide, emissive: 0x2a3438 });
  patchShader(material, 'fountain-spray', (shader) => {
    shader.uniforms.uFountainTime = DETAIL_TIME;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float fall;\nvarying float vFall;\nvarying float vAround;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvFall = fall;\nvAround = atan(objectNormal.z, objectNormal.x);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFountainTime;\nvarying float vFall;\nvarying float vAround;')
      .replace('#include <color_fragment>', `#include <color_fragment>
// Streaks running down the falling water, and pulses of it sliding down them.
float streak = 0.5 + 0.5 * sin(vAround * 18.0 + sin(vAround * 5.0) * 1.5);
float pulse = 0.5 + 0.5 * sin(vFall * 14.0 - uFountainTime * 7.0 + vAround * 3.0);
diffuseColor.rgb *= 0.92 + 0.16 * streak * pulse;
diffuseColor.a = (0.2 + 0.28 * streak * (0.6 + 0.4 * pulse)) * (1.0 - 0.5 * smoothstep(0.75, 1.0, vFall));`);
  });
  return material;
}

/** The fountains, ready to add to the scene. */
export function buildFountains(fountains: readonly Fountain[], groundAt: (x: number, z: number) => number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'fountains';
  if (!fountains.length) return group;
  const stone = new THREE.Mesh(stoneGeometry(fountains, groundAt), stoneMaterial());
  stone.name = 'fountain-stone';
  stone.castShadow = stone.receiveShadow = true;
  const water = new THREE.Mesh(waterGeometry(fountains), waterMaterial());
  water.name = 'fountain-water';
  water.receiveShadow = true;
  const spray = new THREE.Mesh(sprayGeometry(fountains), sprayMaterial());
  spray.name = 'fountain-spray';
  spray.renderOrder = 2;
  // The water's drawn only while it's running.
  water.visible = spray.visible = running;
  runningWater.add(water).add(spray);
  group.add(stone, water, spray);
  return group;
}
