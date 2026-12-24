import * as THREE from 'three';
import type { FlatPoints, MapBuilding, MapData, MapRoad, MapWaterway } from './data';
import { bareShrub } from './bareBranches';
import { bareBranchesFor, bareCrowns, isBare } from './bareTrees';
import { DETAIL_TIME } from './details';
import { leafyBush, paintedSprays, withoutSprays } from './leafyCrowns';
import { PALETTE } from './palette';
import { seededRandom } from './random';
import { densify } from './ribbons';
import { SNOW_UNIFORM, type Season } from './seasons';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';
import { inTileOrder } from './townTiles';
import { WATER_LIGHT, WATER_LIGHT_GLSL } from './waterLight';
import { SNOW_WHITE } from './winterPaving';

/**
 * The South Fork of the Palouse River, its creeks and the ponds, matched to
 * photos of them: murky grey-green water that drifts downstream, low in a
 * channel lined with willow brush, and dark basalt boulders along the
 * downtown Riverwalk. The banks' grass and mud are painted on the ground
 * (`ground.ts`). 1 unit = 1 m.
 */

/** The water fills this share of the channel's width; the rest is muddy bank. */
export const WATER_SHARE = 0.75;
/** How far the water floats above the ground it follows (m); roads sit higher. */
const WATER_LIFT = 0.12;
/** Across a stream, from its left bank (-1) to its right (1): just the banks where the ground between them is lower, every quarter where it stands up through the water. */
const BANKS = [-1, 1], QUARTERS = [-1, -0.5, 0, 0.5, 1];
/** How far apart the water is checked against the ground along a stream, and laid where the ground stands up through it (m). */
const HUMP_EVERY = 1;
/** How fast the ripples drift downstream (m/s). */
const FLOW_SPEED = 0.5;
/** Willow brush is tried this often along each bank (m)... */
const BRUSH_EVERY = 3.5;
/** ...and kept at this share of the tries, so it grows in clumps with gaps. */
const BRUSH_CHANCE = 0.78;
/** Brush and boulders keep this far clear of roads, paths and buildings (m). */
const CLEARANCE = 1.5;
/** Boulders line the river where it's this close to the downtown Riverwalk (m)... */
const RIVERWALK_REACH = 35;
/** ...one tried this often along each bank (m). */
const BOULDER_EVERY = 2.2;
const RIVERWALK = 'Downtown Riverwalk';

/** Willow and red-osier dogwood along the banks, through the year (bare red stems in winter, as in photos). */
export const BRUSH_COLOURS: Record<Season, string[]> = {
  spring: ['#93c463', '#a3cf6f', '#86b85a', '#b3c95f'],
  summer: ['#6f9b50', '#7da858', '#668f4a', '#8aa85c'],
  fall: ['#d9b23f', '#c99a3a', '#b8873a', '#a8a04a'],
  winter: ['#8e4f3f', '#9a6046', '#7d5a48', '#a0704f'],
};
/** Basalt boulders, dark grey-brown. */
const BOULDER_COLOURS = ['#5f5b56', '#6c665e', '#55534f', '#736b62'];
/** Moss on the boulders' tops. */
const MOSS = '#5e6e3c';
/** Bare brush fades to a haze of its outline from this far off (m), fullest from this far on: farther than the bushes in yards, as it's bigger. */
const BRUSH_HAZE = { from: 50, full: 200 };
/** How a bare bush (a unit tall and a unit out) is sized to a clump of brush: narrower, so its stems stand up like willow's. */
const BARE_BRUSH = { across: 0.66, tall: 0.88 };
/** Willow grows as many thin whips: this many stems to a clump, this thick against a yard bush's. */
const WHIPS = { stems: 15, thin: 0.45 };

/** One clump of brush or one boulder: where, how big (m across) and a random shade and turn. */
export interface BankSpot { x: number; z: number; size: number; shade: number; turn: number }

/** Finds roads, paths and buildings near a point quickly. */
class Obstacles {
  private readonly cells = new Map<string, { segments: number[]; buildings: FlatPoints[] }>();
  private static readonly CELL = 25;

  constructor(roads: readonly MapRoad[], buildings: readonly MapBuilding[]) {
    for (const road of roads) {
      for (let i = 2; i < road.p.length; i += 2) {
        const x0 = road.p[i - 2], z0 = road.p[i - 1], x1 = road.p[i], z1 = road.p[i + 1];
        const reach = road.w / 2 + CLEARANCE;
        this.each(Math.min(x0, x1) - reach, Math.min(z0, z1) - reach, Math.max(x0, x1) + reach, Math.max(z0, z1) + reach,
          (cell) => cell.segments.push(x0, z0, x1, z1, reach));
      }
    }
    for (const b of buildings) {
      let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
      for (let i = 0; i < b.p.length; i += 2) {
        minX = Math.min(minX, b.p[i]); maxX = Math.max(maxX, b.p[i]);
        minZ = Math.min(minZ, b.p[i + 1]); maxZ = Math.max(maxZ, b.p[i + 1]);
      }
      this.each(minX - CLEARANCE, minZ - CLEARANCE, maxX + CLEARANCE, maxZ + CLEARANCE, (cell) => cell.buildings.push(b.p));
    }
  }

  /** Whether something of radius `r` at (x, z) would sit on a road, path or building. */
  blocked(x: number, z: number, r: number): boolean {
    const cell = this.cells.get(Obstacles.key(x, z));
    if (!cell) return false;
    const s = cell.segments;
    for (let i = 0; i < s.length; i += 5) {
      if (distanceToSegment(x, z, s[i], s[i + 1], s[i + 2], s[i + 3]) < s[i + 4] + r) return true;
    }
    return cell.buildings.some((p) => inside(p, x, z) || distanceToOutline(p, x, z) < CLEARANCE + r);
  }

  private each(minX: number, minZ: number, maxX: number, maxZ: number, add: (cell: { segments: number[]; buildings: FlatPoints[] }) => void): void {
    const c = Obstacles.CELL;
    for (let i = Math.floor(minX / c); i <= Math.floor(maxX / c); i++) {
      for (let k = Math.floor(minZ / c); k <= Math.floor(maxZ / c); k++) {
        const key = `${i},${k}`;
        let cell = this.cells.get(key);
        if (!cell) this.cells.set(key, cell = { segments: [], buildings: [] });
        add(cell);
      }
    }
  }

  private static key(x: number, z: number): string {
    return `${Math.floor(x / Obstacles.CELL)},${Math.floor(z / Obstacles.CELL)}`;
  }
}

function distanceToSegment(x: number, z: number, x0: number, z0: number, x1: number, z1: number): number {
  const dx = x1 - x0, dz = z1 - z0;
  const len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / len2)) : 0;
  return Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t));
}

function distanceToOutline(p: FlatPoints, x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length;
    best = Math.min(best, distanceToSegment(x, z, p[i], p[i + 1], p[j], p[j + 1]));
  }
  return best;
}

function inside(p: FlatPoints, x: number, z: number): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if ((p[i + 1] > z) !== (p[j + 1] > z) && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  }
  return hit;
}

/**
 * Walks along both banks of each waterway, every `every` metres, calling
 * `place` with a spot `from` to `to` metres out from the middle of the channel.
 */
function alongBanks(
  waterways: readonly MapWaterway[], every: number,
  place: (river: MapWaterway, x: number, z: number, outX: number, outZ: number, along: number) => void,
): void {
  for (const river of waterways) {
    const line = densify(river.p, every);
    let along = 0;
    for (let i = 2; i < line.length; i += 2) {
      const dx = line[i] - line[i - 2], dz = line[i + 1] - line[i - 1];
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      along += len;
      for (const side of [-1, 1]) place(river, line[i], line[i + 1], (-dz / len) * side, (dx / len) * side, along);
    }
  }
}

/**
 * Where willow brush grows: in clumps along both banks of the river and the
 * creeks that run all year, just back from the water and clear of roads,
 * paths and buildings. Seasonal creeks are grassy, with none.
 */
export function bankBrush(map: Pick<MapData, 'waterways' | 'roads' | 'buildings'>, seed = 11): BankSpot[] {
  const rand = seededRandom(seed);
  const obstacles = new Obstacles(map.roads, map.buildings);
  const spots: BankSpot[] = [];
  alongBanks(map.waterways.filter((w) => !w.d), BRUSH_EVERY, (river, x, z, ox, oz) => {
    const roll = rand(), out = rand(), grow = rand(), shade = rand(), turn = rand();
    if (roll > BRUSH_CHANCE) return;
    const big = river.w >= 6;
    const size = big ? 3 + grow * 3 : 2 + grow * 1.8;
    const from = (river.w * WATER_SHARE) / 2 + size * 0.35;
    const d = from + out * (big ? 4 : 2.5);
    const bx = x + ox * d, bz = z + oz * d;
    if (obstacles.blocked(bx, bz, size / 2)) return;
    spots.push({ x: bx, z: bz, size, shade, turn: turn * Math.PI * 2 });
  });
  return spots;
}

/**
 * Basalt boulders at the water's edge along the river where the downtown
 * Riverwalk follows it, as in photos of it.
 */
export function riverwalkBoulders(map: Pick<MapData, 'waterways' | 'roads' | 'buildings'>, seed = 23): BankSpot[] {
  const walk: number[] = [];
  for (const r of map.roads) if (r.n === RIVERWALK) walk.push(...densify(r.p, 5));
  if (!walk.length) return [];
  const nearWalk = (x: number, z: number) => {
    for (let i = 0; i < walk.length; i += 2) if (Math.hypot(walk[i] - x, walk[i + 1] - z) < RIVERWALK_REACH) return true;
    return false;
  };
  const rand = seededRandom(seed);
  const obstacles = new Obstacles(map.roads, map.buildings);
  const spots: BankSpot[] = [];
  alongBanks(map.waterways.filter((w) => w.w >= 6), BOULDER_EVERY, (river, x, z, ox, oz) => {
    const out = rand(), grow = rand(), shade = rand(), turn = rand();
    if (!nearWalk(x, z)) return;
    const size = 0.7 + grow * 0.9;
    const d = (river.w * WATER_SHARE) / 2 + 0.1 + out * 1.4;
    const bx = x + ox * d, bz = z + oz * d;
    if (obstacles.blocked(bx, bz, size / 2)) return;
    spots.push({ x: bx, z: bz, size, shade, turn: turn * Math.PI * 2 });
  });
  return spots;
}

/** Keeps at most `max` of `items`, spread evenly through them (so brush thins out evenly on slower devices). */
export function evenlyThinned<T>(items: readonly T[], max: number): T[] {
  if (items.length <= max) return [...items];
  return items.filter((_, i) => Math.floor(((i + 1) * max) / items.length) > Math.floor((i * max) / items.length));
}

/** A line across a stream: its middle, how far (east, south) from there to its right bank, and how far downstream it is (m). */
interface StreamRow { x: number; z: number; ax: number; az: number; along: number }

/** The water's surface: a strip along each river and creek, and a flat sheet on each pond. */
export class WaterSurface {
  private readonly positions: number[] = [];
  /** across the channel from its middle (m, + to the right looking downstream) and along it, downstream (m) */
  private readonly flow: number[] = [];
  /** half the water's width (m); 0 on ponds, which are still */
  private readonly half: number[] = [];
  private readonly indices: number[] = [];

  constructor(private readonly terrain: Terrain) {}

  /** A river or creek: a strip `width` wide following the ground, its ripples drifting the way the line runs. */
  addStream(points: FlatPoints, width: number): void {
    const line = densify(points, this.terrain.step / 2);
    const n = line.length / 2;
    if (n < 2) return;
    const half = width / 2;
    const rows: StreamRow[] = [];
    let along = 0;
    for (let i = 0; i < n; i++) {
      const x = line[i * 2], z = line[i * 2 + 1];
      if (i > 0) along += Math.hypot(x - line[i * 2 - 2], z - line[i * 2 - 1]);
      const p = Math.max(i - 1, 0) * 2, q = Math.min(i + 1, n - 1) * 2;
      let dx = line[q] - line[p], dz = line[q + 1] - line[p + 1];
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      rows.push({ x, z, ax: -dz * half, az: dx * half, along });
    }
    let last: { across: readonly number[]; first: number } | null = null;
    for (let i = 0; i < n - 1; i++) {
      const pieces = this.piecesBetween(rows[i], rows[i + 1]);
      const across = pieces.length > 2 ? QUARTERS : BANKS;
      for (let j = 0; j < pieces.length - 1; j++) {
        // Pieces alike share the row between them, so the water runs on smoothly.
        const a: number = last?.across === across ? last.first : this.addRow(pieces[j], half, across);
        const b = this.addRow(pieces[j + 1], half, across);
        for (let k = 0; k < across.length - 1; k++) this.indices.push(a + k, a + k + 1, b + k, a + k + 1, b + k + 1, b + k);
        last = { across, first: b };
      }
    }
  }

  /** The rows to lay from one to the next: just those two, or many close together where the ground between them stands up through the water. */
  private piecesBetween(from: StreamRow, to: StreamRow): StreamRow[] {
    const pieces = Math.max(3, Math.ceil((to.along - from.along) / HUMP_EVERY));
    const between = Array.from({ length: pieces + 1 }, (_, i): StreamRow => {
      const t = i / pieces, mix = (key: keyof StreamRow) => from[key] + (to[key] - from[key]) * t;
      return { x: mix('x'), z: mix('z'), ax: mix('ax'), az: mix('az'), along: mix('along') };
    });
    const bank = (r: StreamRow, side: number) => this.terrain.heightAt(r.x + r.ax * side, r.z + r.az * side);
    const start = [bank(from, -1), bank(from, 1)], end = [bank(to, -1), bank(to, 1)];
    const humped = between.some((r, i) => QUARTERS.some((side) => {
      const t = i / pieces, left = start[0] + (end[0] - start[0]) * t, right = start[1] + (end[1] - start[1]) * t;
      return bank(r, side) > left + ((right - left) * (side + 1)) / 2 + WATER_LIFT;
    }));
    return humped ? between : [from, to];
  }

  /** A row of points across a stream, never under the ground. Gives the number of its first. */
  private addRow({ x, z, ax, az, along }: StreamRow, half: number, across: readonly number[]): number {
    const first = this.positions.length / 3;
    const left = this.terrain.heightAt(x - ax, z - az), right = this.terrain.heightAt(x + ax, z + az);
    for (const t of across) {
      const vx = x + ax * t, vz = z + az * t;
      // Over a hump it keeps twice as clear, as the ground can also peak between these points.
      const clear = Math.abs(t) < 1 ? this.terrain.heightAt(vx, vz) + WATER_LIFT * 2 : 0;
      this.positions.push(vx, Math.max(clear, left + ((right - left) * (t + 1)) / 2 + WATER_LIFT), vz);
      this.flow.push(half * t, along);
      this.half.push(half);
    }
    return first;
  }

  /** A pond: a level sheet over its outline. */
  addPond(outline: FlatPoints): void {
    const ring: THREE.Vector2[] = [];
    for (let i = 0; i < outline.length; i += 2) ring.push(new THREE.Vector2(outline[i], outline[i + 1]));
    if (ring.length > 2 && ring[0].equals(ring[ring.length - 1])) ring.pop();
    if (ring.length < 3) return;
    const level = pondLevel(ring.map((v) => this.terrain.heightAt(v.x, v.y))) + WATER_LIFT;
    const start = this.positions.length / 3;
    for (const v of ring) {
      this.positions.push(v.x, level, v.y);
      this.flow.push(0, 0);
      this.half.push(0);
    }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(ring, [])) this.indices.push(start + a, start + c, start + b);
  }

  build(): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('aFlow', new THREE.Float32BufferAttribute(this.flow, 2));
    geometry.setAttribute('aHalf', new THREE.Float32BufferAttribute(this.half, 1));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, waterMaterial());
    mesh.name = 'water';
    mesh.renderOrder = 1;
    return mesh;
  }
}

/**
 * How high a pond's water stands, from the ground's height round its edge:
 * a little above the lowest of them, so the water meets the low shore
 * without floating over it.
 */
export function pondLevel(edgeHeights: readonly number[]): number {
  const sorted = [...edgeHeights].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) * 0.15)];
}

function waterMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const colour = (c: string) => ({ value: new THREE.Color(c) });
  const uniforms = {
    uDetailTime: DETAIL_TIME, uSnow: SNOW_UNIFORM, uFlowSpeed: { value: FLOW_SPEED },
    uDeep: colour(PALETTE.waterDeep), uShallow: colour(PALETTE.waterShallow),
    uIce: colour('#d3dde2'), uIceDeep: colour('#8697a0'),
  };
  patchShader(material, 'water', (shader) => {
    Object.assign(shader.uniforms, uniforms, WATER_LIGHT);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec2 aFlow;
attribute float aHalf;
varying vec2 vFlow;
varying float vHalf;
varying vec3 vWaterWorld;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
vFlow = aFlow;
vHalf = aHalf;
vWaterWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec2 vFlow;
varying float vHalf;
varying vec3 vWaterWorld;
${WATER_LIGHT_GLSL}
uniform float uDetailTime;
uniform float uSnow;
uniform float uFlowSpeed;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uIce;
uniform vec3 uIceDeep;
float waterHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float waterNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(waterHash(i), waterHash(i + vec2(1.0, 0.0)), f.x),
             mix(waterHash(i + vec2(0.0, 1.0)), waterHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 waterSheenAdd = vec3(0.0);
{
  vec2 vWaterXZ = vWaterWorld.xz;
  // 0 at the bank, 1 mid-stream (ponds are all "mid-stream").
  float middle = vHalf > 0.0 ? clamp(1.0 - abs(vFlow.x) / vHalf, 0.0, 1.0) : 1.0;
  float t = uDetailTime;
  vec3 c = mix(uShallow, uDeep, smoothstep(0.05, 0.8, middle));
  // Painted strokes drifting downstream, long along the flow; still ponds just shimmer.
  bool stream = vHalf > 0.0;
  vec2 q = stream ? vec2(vFlow.x, vFlow.y - t * uFlowSpeed) : vWaterXZ + vec2(t * 0.16, -t * 0.1);
  // Fine detail fades out when zoomed far out, where it would only flicker.
  float near = 1.0 - smoothstep(0.35, 1.2, fwidth(vWaterXZ.x) + fwidth(vWaterXZ.y));
  // Broad strokes of lighter and darker water...
  float body = waterNoise(stream ? vec2(q.x * 0.9, q.y * 0.12) : q * 0.12);
  c *= 0.9 + 0.2 * body;
  // ...and light dabs of reflected sky on the ripples.
  float dab = waterNoise(stream ? vec2(q.x * 2.4, q.y * 0.42) : q * vec2(0.55, 0.9)) * 0.7 + waterNoise(stream ? vec2(q.x * 5.0, q.y * 0.9) + 4.1 : q * 1.7 + 4.1) * 0.3;
  vec3 sky = vec3(0.74, 0.84, 0.82);
  c = mix(c, sky, smoothstep(0.6, 0.82, dab) * (0.3 + 0.35 * near));
  // A light line where the water meets its bank: edges catch the light.
  if (stream) {
    float rim = smoothstep(0.06, 0.14, middle) * (1.0 - smoothstep(0.16, 0.3, middle));
    c = mix(c, vec3(0.86, 0.9, 0.82), rim * 0.5);
  }
  // Ripples drift downstream on a river (the way 'along' grows, worked out
  // from how it changes across the screen) and wander slowly on a pond.
  vec2 drift = vec2(t * 0.08, -t * 0.05);
  if (stream) {
    vec2 dx = dFdx(vWaterXZ), dy = dFdy(vWaterXZ);
    float ax = dFdx(vFlow.y), ay = dFdy(vFlow.y);
    float det = dx.x * dy.y - dx.y * dy.x;
    vec2 down = abs(det) > 1e-10 ? vec2(ax * dy.y - dx.y * ay, dx.x * ay - ax * dy.x) / det : vec2(1.0, 0.0);
    drift = -normalize(down + 1e-6) * t * uFlowSpeed * 0.32;
  }
  vec3 rippled = waterRipple(vWaterXZ, drift, stream ? 0.5 : 0.3, 1.0 - near);
  // The sky mirrored across the water, darker near the banks where the brush and bank would show.
  float edgeShade = stream ? (1.0 - smoothstep(0.1, 0.6, middle)) * 0.4 : 0.0;
  vec4 sheen = waterSheen(normalize(vWaterWorld - cameraPosition), rippled, 0.85, edgeShade);
  c *= mix(sheen.a, 1.0, uSnow);
  waterSheenAdd = sheen.rgb * (1.0 - uSnow * 0.85);
  // Iced over at the edges in snowy weather.
  c = mix(c, mix(uIce, uIceDeep, smoothstep(0.25, 0.95, middle)), uSnow * 0.9);
  diffuseColor.rgb = c;
  // Soft edges, so the water meets its muddy bank gently.
  diffuseColor.a = smoothstep(0.0, 0.3, middle);
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += waterSheenAdd;`);
  });
  return material;
}

/**
 * A clump of willow brush, about 1.2 m across: three rounded masses of leaves
 * sitting on the ground, painted lighter on top and cooler underneath (the
 * seasons colour it, as they do the trees). Near the camera sprays of willow
 * leaves stand up from it (decision 0186).
 */
export function brushShape(): THREE.BufferGeometry {
  const a = new THREE.IcosahedronGeometry(0.5, 0).scale(1, 0.8, 1).translate(0, 0.34, 0);
  const b = new THREE.IcosahedronGeometry(0.38, 0).scale(1, 0.85, 1).rotateY(0.7).translate(0.36, 0.26, 0.14);
  const c = new THREE.IcosahedronGeometry(0.33, 0).scale(1, 0.85, 1).rotateY(1.9).translate(-0.3, 0.22, -0.2);
  return paintLight(mergeAll([a, b, c]), { top: [1, 0.98, 0.9], side: [0.84, 0.86, 0.86], under: [0.58, 0.64, 0.76] });
}

/** The outline of bare brush, in a bare bush's own space. */
function brushHull(): THREE.BufferGeometry {
  return paintLight(new THREE.IcosahedronGeometry(0.8, 0).scale(1, 0.62, 1).translate(0, 0.45, 0), { top: [1, 1, 1], side: [0.86, 0.86, 0.88], under: [0.6, 0.62, 0.7] });
}

/** Bare brush a long way off, where its stems are too thin to see: only the haze (decision 0185). */
export function farBareBrush(): THREE.BufferGeometry {
  const haze = withoutSprays(brushHull().scale(BARE_BRUSH.across, BARE_BRUSH.tall, BARE_BRUSH.across)), corners = haze.getAttribute('position').count;
  haze.setAttribute('bareHaze', new THREE.Float32BufferAttribute(new Float32Array(corners).fill(1), 1));
  haze.setAttribute('bareGirth', new THREE.Float32BufferAttribute(new Float32Array(corners * 3), 3));
  return haze;
}

/** The brush in winter: bare upright stems, with its outline as a faint haze from afar (decision 0130). */
export function bareBrushShape(): THREE.BufferGeometry {
  return withoutSprays(bareShrub(brushHull(), WHIPS.stems, WHIPS.thin).scale(BARE_BRUSH.across, BARE_BRUSH.tall, BARE_BRUSH.across));
}

/** One broken-off block of basalt: where it stands, how far out and how tall it is, and how many sides it has. */
interface Block { x: number; z: number; reach: number; tall: number; sides: number }
/** The boulders' shapes, about 1 m across: basalt cracks into many-sided columns, so each is a stump or two of them. */
const BOULDERS: readonly Block[][] = [
  [{ x: -0.1, z: 0, reach: 0.46, tall: 0.48, sides: 6 }, { x: 0.38, z: 0.14, reach: 0.27, tall: 0.26, sides: 5 }],
  [{ x: 0, z: 0, reach: 0.54, tall: 0.4, sides: 7 }],
  [{ x: -0.2, z: -0.04, reach: 0.34, tall: 0.54, sides: 5 }, { x: 0.26, z: 0.08, reach: 0.34, tall: 0.36, sides: 5 }],
];
export const BOULDER_SHAPES = BOULDERS.length;
/** How far the boulders reach into the ground, so none floats on a sloping bank (share of their size). */
const BOULDER_FOOT = 0.28;

/** A basalt boulder about 1 m across, sunk into the ground: light on top, each face its own shade, dark and cool at its foot. It has no underside. */
export function boulderShape(variant = 0): THREE.BufferGeometry {
  const rand = seededRandom(53 + variant);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(BOULDERS[variant].flatMap((block) => basaltBlock(block, rand)), 3));
  geometry.computeVertexNormals();
  paintLight(geometry, { top: [1.16, 1.12, 1.02], side: [0.9, 0.9, 0.93], under: [0.62, 0.66, 0.78] });
  const p = geometry.getAttribute('position'), c = geometry.getAttribute('color');
  for (let i = 0; i < p.count; i += 3) {
    const face = 0.88 + rand() * 0.24;
    for (let j = i; j < i + 3; j++) {
      const damp = 1 - THREE.MathUtils.smoothstep(p.getY(j), -0.05, 0.3);
      c.setXYZ(j, c.getX(j) * face * (1 - 0.42 * damp), c.getY(j) * face * (1 - 0.38 * damp), c.getZ(j) * face * (1 - 0.26 * damp));
    }
  }
  return geometry;
}

/** The corners of a block's triangles: uneven upright sides, a chipped edge, and a flat top broken off at a slant. */
function basaltBlock({ x, z, reach, tall, sides }: Block, rand: () => number): number[] {
  const slant = rand() * Math.PI * 2, steep = 0.08 + rand() * 0.14;
  const leanX = (rand() - 0.5) * 0.3, leanZ = (rand() - 0.5) * 0.3;
  const corners = Array.from({ length: sides }, (_, k) => {
    const angle = ((k + (rand() - 0.5) * 0.55) / sides) * Math.PI * 2, r = reach * (0.86 + rand() * 0.28);
    const top = tall * (1 + steep * Math.cos(angle - slant)), chip = 0.62 + rand() * 0.24, inset = 0.7 + rand() * 0.16;
    const at = (share: number, y: number) => new THREE.Vector3(x + Math.cos(angle) * r * share + leanX * y, y, z + Math.sin(angle) * r * share + leanZ * y);
    return [at(1.04, -BOULDER_FOOT), at(1, top * chip), at(inset, top)];
  });
  const out: number[] = [];
  const face = (...points: THREE.Vector3[]) => { for (const p of points) out.push(p.x, p.y, p.z); };
  corners.forEach((a, k) => {
    const b = corners[(k + 1) % sides];
    for (const ring of [0, 1]) {
      face(a[ring], a[ring + 1], b[ring + 1]);
      face(a[ring], b[ring + 1], b[ring]);
    }
    if (k > 0 && k < sides - 1) face(corners[0][2], b[2], a[2]);
  });
  return out;
}

/** Painted basalt, with ragged patches of moss on what faces the sky, and snow lying there when it snows. */
function boulderMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true });
  paintedFinish(material);
  const moss = new THREE.Color(MOSS).toArray().map((v) => v.toFixed(3)).join(', ');
  // (Uses the painted finish's place on the map and its noise.)
  patchShader(material, 'mossy-basalt', (shader) => {
    shader.uniforms.uRockSnow = SNOW_UNIFORM;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `uniform float uRockSnow;
void main() {
  // How much this face looks at the sky, with a ragged edge to whatever lies on it.
  float rockUp = normalize(cross(dFdx(vStoryWorld), dFdy(vStoryWorld))).y;
  float rockPatch = storyNoise(vStoryWorld.xz * 3.1 + vStoryWorld.y * 2.3) * 0.65 + storyNoise(vStoryWorld.xz * 9.0 + 5.0) * 0.35;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${moss}) * (0.7 + 0.6 * rockPatch), 0.85 * smoothstep(0.75, 1.0, rockUp + (rockPatch - 0.5) * 1.1));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW_WHITE}, 0.95 * uRockSnow * smoothstep(0.4, 0.6, rockUp + (rockPatch - 0.5) * 0.4));`);
  });
  return material;
}

/** Paints each face by which way it looks: `top` facing up, `side` level, `under` facing down. */
function paintLight(geometry: THREE.BufferGeometry, light: Record<'top' | 'side' | 'under', [number, number, number]>): THREE.BufferGeometry {
  const p = geometry.getAttribute('position');
  const colours = new Float32Array(p.count * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    const up = b.clone().sub(a).cross(c.clone().sub(a)).normalize().y;
    const [from, to, t] = up >= 0 ? [light.side, light.top, up] : [light.side, light.under, -up];
    for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) colours[(i + k) * 3 + j] = from[j] + (to[j] - from[j]) * t;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return geometry;
}

function mergeAll(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const positions: number[] = [];
  for (const part of parts) {
    const flat = part.index ? part.toNonIndexed() : part; // some shapes come without an index already
    positions.push(...(flat.getAttribute('position').array as Float32Array));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Instanced clumps (brush or boulders) at their spots, standing on the ground. */
function plantSpots(shape: THREE.BufferGeometry, material: THREE.Material, spots: readonly BankSpot[], terrain: Terrain, colours: readonly string[], name: string): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(shape, material, spots.length);
  mesh.name = name;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), colour = new THREE.Color();
  spots.forEach((s, i) => {
    q.setFromAxisAngle(up, s.turn);
    const squash = 0.8 + s.shade * 0.4;
    m.compose(new THREE.Vector3(s.x, terrain.heightAt(s.x, s.z), s.z), q, new THREE.Vector3(s.size, s.size * squash, s.size));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, colour.set(colours[Math.floor(((s.shade * 7.31) % 1) * colours.length)]));
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

/** The plants by the water, coloured by the seasons like the trees (see `Seasons`). */
export interface BankPlants {
  leafy: true;
  crowns: THREE.InstancedMesh;
  spots: BankSpot[];
  shades: number[];
  matrices: Float32Array;
  colours: Record<Season, string[]>;
  /** Its shape for blocks of the town a long way off (see `TownTiles`). */
  far: () => THREE.BufferGeometry;
}

export interface Waterways {
  group: THREE.Group;
  /** the willow brush, for the seasons to colour */
  brush: BankPlants;
  /** the sprays of willow leaves that stand on the brush near the camera (see `BushFoliage`) */
  brushSprays: { shape: THREE.BufferGeometry; material: THREE.Material };
}

/**
 * The willow brush: painted leaves over its plain body, sprays that stand on it near the camera, and bare
 * stems in winter. `foliage` (0 to 1) is how many sprays it has.
 */
function plantBrush(spots: readonly BankSpot[], terrain: Terrain, foliage: number): { mesh: THREE.InstancedMesh; body: THREE.BufferGeometry; sprays: Waterways['brushSprays'] } {
  const bodyMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  const spraysMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const material of [bodyMaterial, spraysMaterial]) {
    paintedFinish(material);
    paintedSprays(material, 'bush');
  }
  bareCrowns(bodyMaterial, BRUSH_HAZE);
  const { body, sprays } = leafyBush('willow', brushShape(), foliage), bare = bareBrushShape();
  // The bare branches' shader reads these from both shapes: none of the leafy one is haze, and stems keep the thickness they're built with.
  const corners = body.getAttribute('position').count;
  body.setAttribute('bareHaze', new THREE.Float32BufferAttribute(new Float32Array(corners), 1));
  for (const shape of [body, bare]) shape.setAttribute('bareGirth', new THREE.Float32BufferAttribute(new Float32Array(shape.getAttribute('position').count * 3), 3));
  const mesh = plantSpots(body, bodyMaterial, spots, terrain, BRUSH_COLOURS.summer, 'bank-brush');
  bareBranchesFor(mesh, bare);
  return { mesh, body, sprays: { shape: sprays, material: spraysMaterial } };
}

/**
 * Builds the water, the brush along the banks and the Riverwalk's boulders. `maxBrush` limits the brush on
 * slower devices, and `foliage` (0 to 1) is how thickly it's covered in leaves near the camera.
 */
export function buildWaterways(map: MapData, terrain: Terrain, maxBrush: number, foliage = 1): Waterways {
  const surface = new WaterSurface(terrain);
  for (const river of map.waterways) if (!river.d) surface.addStream(river.p, river.w * WATER_SHARE);
  for (const area of map.areas) if (area.k === 'water') surface.addPond(area.p);

  const spots = inTileOrder(evenlyThinned(bankBrush(map), maxBrush));
  const { mesh: brush, body, sprays } = plantBrush(spots, terrain, foliage);
  const rocks = riverwalkBoulders(map), rock = boulderMaterial();
  const boulders = BOULDERS.map((_, variant) =>
    plantSpots(boulderShape(variant), rock, rocks.filter((_, i) => i % BOULDER_SHAPES === variant), terrain, BOULDER_COLOURS, 'riverwalk-boulders'));

  const farBare = farBareBrush();
  const group = new THREE.Group();
  group.name = 'waterways';
  group.add(surface.build(), brush, ...boulders);
  return {
    group,
    brush: {
      leafy: true, crowns: brush, spots, shades: spots.map((s) => s.shade),
      matrices: new Float32Array(brush.instanceMatrix.array), colours: BRUSH_COLOURS,
      far: () => (isBare() ? farBare : body),
    },
    brushSprays: sprays,
  };
}
