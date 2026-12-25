import * as THREE from 'three';
import type { FlatPoints, MapData } from './data';
import { DETAIL_TIME } from './details';
import { groundPatch } from './groundPatch';
import { SNOW_UNIFORM, type Season } from './seasons';
import { patchShader } from './shaderPatch';
import { WATER_LIGHT, WATER_LIGHT_GLSL } from './waterLight';
import { fieldRectangle } from './sportsFields';
import type { Terrain } from './terrain';
import { paintTrailConcrete, seeded } from './trails';

/**
 * Pullman's outdoor swimming pools (decision 0065): the seven OpenStreetMap maps, from the pair in
 * the park to backyard and apartment pools. Each sits level in a pale concrete deck, ringed by a stone
 * edge, its water painted turquoise with light rippling across the floor and lane lines in a lap pool.
 * Outside summer the pools are covered, and snow settles on the covers.
 */

/** How far the concrete deck reaches out from the pool's sides (metres). */
export const DECK = 1.6;
/** How wide the stone edge round the water is (metres). */
export const COPING = 0.35;
/** The water lies this far below the top of the stone edge (metres). */
const WATER_DROP = 0.08;
/** The edge stands this far above the highest ground under the pool (metres). */
const COPING_RISE = 0.14;
/** The deck lies this far above the ground: over the parking lots and trails, under the sidewalks. */
const DECK_LIFT = 0.042;
/** A pool for swimming laps at least this long and wide (metres) has lane lines. */
export const LAP_POOL = { length: 15, width: 8 } as const;
/** Lap lanes are this wide (metres). */
export const LANE = 2.5;
/** Pools are open, uncovered, in this season; covered the rest of the year. */
export const OPEN_SEASON: Season = 'summer';

type Point = [number, number];

/** One pool, ready to build: its outline, the level its edge stands at, and the rectangle it lies in. */
export interface Pool {
  ring: FlatPoints;
  /** For swimming laps: lane lines if it's big enough. */
  lap: boolean;
  /** The top of the stone edge (metres above sea level, like the ground). */
  level: number;
  x: number;
  z: number;
  /** Lengthways (a unit direction), and the pool's length and width along and across it. */
  dx: number;
  dz: number;
  length: number;
  width: number;
}

function pointsOf(ring: FlatPoints): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i + 1 < ring.length; i += 2) pts.push([ring[i], ring[i + 1]]);
  // A closed way repeats its first point at the end.
  if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
  return pts;
}

/** Twice the signed area of a ring of points: positive when it runs anticlockwise seen from above (x east, z south). */
function signedArea(pts: readonly Point[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
    a += ax * bz - bx * az;
  }
  return a;
}

/** The pools from the map, each set level: its edge a little above the highest ground under it. */
export function poolsOf(map: Pick<MapData, 'pools'>, groundAt: (x: number, z: number) => number): Pool[] {
  const pools: Pool[] = [];
  for (const { p: ring, l } of map.pools ?? []) {
    const pts = pointsOf(ring);
    if (pts.length < 3) continue;
    const frame = fieldRectangle(ring);
    if (frame.length < 1 || frame.width < 1) continue;
    // The highest ground under the pool and its edge: round the outline and across the middle.
    let top = -Infinity;
    for (const [x, z] of pts) top = Math.max(top, groundAt(x, z));
    for (let u = -0.5; u <= 0.5; u += 0.25) {
      for (let v = -0.5; v <= 0.5; v += 0.25) {
        const x = frame.x + frame.dx * u * frame.length - frame.dz * v * frame.width;
        const z = frame.z + frame.dz * u * frame.length + frame.dx * v * frame.width;
        top = Math.max(top, groundAt(x, z));
      }
    }
    pools.push({ ring, lap: l === 1, level: top + COPING_RISE, ...frame });
  }
  return pools;
}

/** The corners of the deck round a pool: its rectangle, reaching out `DECK` metres on every side. */
export function deckRing(pool: Pool): FlatPoints {
  const hl = pool.length / 2 + DECK, hw = pool.width / 2 + DECK;
  const out: number[] = [];
  for (const [u, v] of [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]]) {
    out.push(pool.x + pool.dx * u - pool.dz * v, pool.z + pool.dz * u + pool.dx * v);
  }
  return out;
}

/** Whether a point is inside any pool's deck, or within `reach` metres of it: the bushes the survey found there are left out. */
export function poolTest(pools: readonly Pool[]): (x: number, z: number, reach?: number) => boolean {
  return (x, z, reach = 0) =>
    pools.some((p) => {
      const ox = x - p.x, oz = z - p.z;
      const u = ox * p.dx + oz * p.dz, v = -ox * p.dz + oz * p.dx;
      return Math.abs(u) <= p.length / 2 + DECK + reach && Math.abs(v) <= p.width / 2 + DECK + reach;
    });
}

/** The ring of points pushed out by `by` metres along each corner's mitred outward direction. */
function pushedOut(pts: readonly Point[], by: number): Point[] {
  // Which side is outward depends on which way the ring runs.
  const turn = signedArea(pts) > 0 ? 1 : -1;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
    const n1 = edgeNormal(a, p, turn), n2 = edgeNormal(p, b, turn);
    let nx = n1[0] + n2[0], nz = n1[1] + n2[1];
    const len = Math.hypot(nx, nz) || 1;
    nx /= len; nz /= len;
    // Mitre: keep the edge `by` out from both sides, but not too far at sharp corners.
    const cos = Math.max(0.5, nx * n1[0] + nz * n1[1]);
    return [p[0] + (nx * by) / cos, p[1] + (nz * by) / cos];
  });
}

function edgeNormal(a: Point, b: Point, turn: number): Point {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(-(b[1] - a[1]) / len) * -turn, ((b[0] - a[0]) / len) * -turn];
}

/**
 * The water: the pool's outline, flat at its level less a little, with each corner's place in the pool
 * (metres along and across it from the middle) and the pool's length and width, for the shader.
 */
export function waterGeometry(pools: readonly Pool[]): THREE.BufferGeometry {
  const positions: number[] = [], spots: number[] = [], indices: number[] = [];
  for (const pool of pools) {
    const pts = pointsOf(pool.ring);
    const start = positions.length / 3;
    const y = pool.level - WATER_DROP;
    for (const [x, z] of pts) {
      const ox = x - pool.x, oz = z - pool.z;
      positions.push(x, y, z);
      // A pool without lanes passes its width as negative.
      spots.push(ox * pool.dx + oz * pool.dz, -ox * pool.dz + oz * pool.dx, pool.length, isLapPool(pool) ? pool.width : -pool.width);
    }
    const contour = pts.map(([x, z]) => new THREE.Vector2(x, z));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
      // Wound to face up (+y): with x east and z south, that's a negative signed area.
      if (signedArea([pts[a], pts[b], pts[c]]) < 0) indices.push(start + a, start + b, start + c);
      else indices.push(start + a, start + c, start + b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('poolSpot', new THREE.Float32BufferAttribute(spots, 4));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * The stone edge round each pool: a flat top `COPING` wide just outside the water, a lip down to the water
 * inside, and a skirt down past the ground outside, so it stands neatly on sloping ground.
 */
export function copingGeometry(pools: readonly Pool[], groundAt: (x: number, z: number) => number): THREE.BufferGeometry {
  const positions: number[] = [], indices: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => {
    const s = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    indices.push(s, s + 1, s + 2, s, s + 2, s + 3);
  };
  for (const pool of pools) {
    let inner = pointsOf(pool.ring);
    // Walk round the same way for every pool (the edge is seen from both sides, so which way doesn't matter for its looks).
    if (signedArea(inner) < 0) inner = [...inner].reverse();
    const outer = pushedOut(inner, COPING);
    const top = pool.level, water = pool.level - WATER_DROP;
    for (let i = 0; i < inner.length; i++) {
      const j = (i + 1) % inner.length;
      const [ix, iz] = inner[i], [jx, jz] = inner[j], [ox, oz] = outer[i], [px, pz] = outer[j];
      // The flat top.
      quad([ix, top, iz], [ox, top, oz], [px, top, pz], [jx, top, jz]);
      // The lip down to the water, facing in.
      quad([jx, top, jz], [jx, water - 0.02, jz], [ix, water - 0.02, iz], [ix, top, iz]);
      // The skirt down past the ground, facing out.
      quad([ox, top, oz], [ox, groundAt(ox, oz) - 0.2, oz], [px, groundAt(px, pz) - 0.2, pz], [px, top, pz]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** The concrete decks, laid on the ground round each pool. */
export function deckGeometry(pools: readonly Pool[], terrain: Terrain): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (const pool of pools) {
    const patch = groundPatch(terrain, deckRing(pool));
    const start = positions.length / 3;
    for (let v = 0; v < patch.xs.length; v++) {
      positions.push(patch.xs[v], patch.ys[v] + DECK_LIFT, patch.zs[v]);
      uvs.push(patch.xs[v] / 2, patch.zs[v] / 2);
    }
    for (const t of patch.triangles) indices.push(start + t);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Whether a pool this size gets lane lines. */
export function isLapPool(pool: Pick<Pool, 'lap' | 'length' | 'width'>): boolean {
  return pool.lap && pool.length >= LAP_POOL.length && pool.width >= LAP_POOL.width;
}

/** The GLSL that paints a pool: open water, or its cover, then snow. */
export function poolShaderCode(): string {
  return `
float poolHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float poolNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(poolHash(i), poolHash(i + vec2(1.0, 0.0)), f.x), mix(poolHash(i + vec2(0.0, 1.0)), poolHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
/** Light rippling over the pool floor: a soft net of bright lines that drifts. */
float poolCaustics(vec2 p, float t) {
  vec2 q = p * 1.7;
  q += vec2(sin(q.y * 1.3 + t * 0.9), cos(q.x * 1.1 - t * 0.7)) * 0.6;
  float a = abs(sin(q.x * 2.1 + sin(q.y * 1.7 + t)));
  float b = abs(sin(q.y * 2.3 + sin(q.x * 1.5 - t * 1.1)));
  return pow(1.0 - min(a, b), 9.0);
}
vec3 poolPaint(vec4 spot, float t, float covered, float snow) {
  vec2 p = spot.xy;
  // A negative width marks a pool without lanes.
  bool lanes = spot.w > 0.0;
  spot.w = abs(spot.w);
  vec2 half_ = spot.zw * 0.5;
  // How far in from the pool's sides (metres), and how far along toward the deep end (0 to 1).
  float fromWall = max(min(half_.x - abs(p.x), half_.y - abs(p.y)), 0.0);
  float deep = clamp(p.x / max(half_.x, 0.5) * 0.5 + 0.5, 0.0, 1.0);
  vec3 shallow = vec3(0.36, 0.76, 0.84);
  vec3 deepBlue = vec3(0.10, 0.46, 0.66);
  vec3 water = mix(shallow, deepBlue, deep * 0.75 + 0.15);
  // The white walls show through near the sides.
  water = mix(vec3(0.66, 0.90, 0.93), water, smoothstep(0.0, 0.9, fromWall));
  // Lane lines along a lap pool, stopping short of the ends with a cross at each end.
  if (lanes) {
    // A dark line down the middle of each lane, ending 1.5 m from each wall in a short cross bar.
    float laneCount = max(floor(spot.w / ${LANE.toFixed(1)}), 2.0);
    float laneWidth = spot.w / laneCount;
    float fromMiddle = abs(fract((p.y + half_.y) / laneWidth) - 0.5) * laneWidth;
    float toEnd = half_.x - abs(p.x);
    // Softened by how much a pixel covers, so far-off lines fade instead of flickering.
    float aa = fwidth(p.y) + fwidth(p.x);
    float stripe = (1.0 - smoothstep(0.12 - aa, 0.18 + aa, fromMiddle)) * step(1.5, toEnd);
    float bar = (1.0 - smoothstep(0.45 - aa, 0.5 + aa, fromMiddle)) * (1.0 - smoothstep(0.12 - aa, 0.18 + aa, abs(toEnd - 1.5)));
    water = mix(water, vec3(0.08, 0.26, 0.45), max(stripe, bar) * 0.75 / (1.0 + aa * 6.0));
  }
  // Light rippling across the floor, and a gentle shimmer on top.
  // (Faded out at a distance, where the net would be finer than a pixel.)
  float far = smoothstep(0.06, 0.25, fwidth(p.x) + fwidth(p.y));
  water += vec3(0.9, 1.0, 1.0) * mix(poolCaustics(p, t) * 0.16, 0.03, far);
  water *= 0.94 + 0.08 * poolNoise(p * 0.7 + vec2(t * 0.3, -t * 0.2));
  // The cover: dark green-grey vinyl with straps across it every metre and a half, sagging toward the middle.
  float strap = 1.0 - smoothstep(0.05, 0.09, abs(fract(p.x / 1.5) - 0.5) * 1.5);
  float sag = smoothstep(0.0, 1.2, fromWall);
  vec3 cover = vec3(0.26, 0.36, 0.29) * (1.0 - 0.12 * sag) * (0.95 + 0.06 * poolNoise(p * 1.7));
  cover = mix(cover, vec3(0.19, 0.26, 0.21), strap * 0.8);
  vec3 c = mix(water, cover, covered);
  // Snow settles on the cover (and on still water when it snows out of season).
  vec3 white = vec3(0.93, 0.95, 0.99) * (0.92 + 0.06 * poolNoise(p * 2.3));
  return mix(c, white, snow * mix(0.9, 0.95, covered) * (1.0 - 0.15 * strap * covered));
}
`;
}

/** The pools' covered state: 0 open, 1 covered. */
export const POOL_COVERED = { value: 0 };

/** Covers the pools outside the open season, and takes them off in it. */
export function setPoolSeason(season: Season): void {
  POOL_COVERED.value = season === OPEN_SEASON ? 0 : 1;
}

function waterMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  patchShader(material, 'pool-water', (shader) => {
    Object.assign(shader.uniforms, { uPoolTime: DETAIL_TIME, uPoolCovered: POOL_COVERED, uPoolSnow: SNOW_UNIFORM }, WATER_LIGHT);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 poolSpot;\nvarying vec4 vPoolSpot;\nvarying vec3 vPoolWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPoolSpot = poolSpot;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPoolWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uPoolTime;\nuniform float uPoolCovered;\nuniform float uPoolSnow;\nvarying vec4 vPoolSpot;\nvarying vec3 vPoolWorld;\n${WATER_LIGHT_GLSL}\n${poolShaderCode()}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= poolPaint(vPoolSpot, uPoolTime, uPoolCovered, uPoolSnow);
// Open water mirrors the sky like the river and ponds, calmer and glassier; a cover or snow doesn't.
float poolOpen = (1.0 - uPoolCovered) * (1.0 - uPoolSnow);
float poolFar = smoothstep(0.06, 0.25, fwidth(vPoolSpot.x) + fwidth(vPoolSpot.y));
vec4 poolSheen = waterSheen(normalize(vPoolWorld - cameraPosition), waterRipple(vPoolWorld.xz * 2.0, vec2(uPoolTime * 0.05, -uPoolTime * 0.04), 0.12, poolFar), 1.0, 0.0);
diffuseColor.rgb *= mix(1.0, poolSheen.a, poolOpen);
vec3 poolSheenAdd = poolSheen.rgb * poolOpen;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += poolSheenAdd;');
  });
  return material;
}

function snowy(material: THREE.MeshLambertMaterial, name: string): THREE.MeshLambertMaterial {
  patchShader(material, name, (shader) => {
    shader.uniforms.uPoolSnow = SNOW_UNIFORM;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uPoolSnow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), uPoolSnow * 0.8);');
  });
  return material;
}

function deckMaterial(maxAnisotropy: number): THREE.MeshLambertMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  paintTrailConcrete(canvas.getContext('2d')!, 256);
  // Scored into squares, like a pool deck poured in slabs.
  const ctx = canvas.getContext('2d')!;
  const rand = seeded(65);
  ctx.strokeStyle = 'rgba(90,84,76,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 254, 254);
  ctx.fillStyle = 'rgba(255,253,248,0.05)';
  for (let i = 0; i < 40; i++) ctx.fillRect(rand() * 256, rand() * 256, 10 + rand() * 30, 10 + rand() * 30);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  const material = new THREE.MeshLambertMaterial({ map: texture, color: 0xf4efe6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  return snowy(material, 'pool-deck-snow');
}

/** The pools, ready to add to the scene. */
export function buildSwimmingPools(pools: readonly Pool[], terrain: Terrain, groundAt: (x: number, z: number) => number, maxAnisotropy = 1): THREE.Group {
  const group = new THREE.Group();
  group.name = 'swimming-pools';
  if (!pools.length) return group;
  const deck = new THREE.Mesh(deckGeometry(pools, terrain), deckMaterial(maxAnisotropy));
  deck.receiveShadow = true;
  const coping = new THREE.Mesh(copingGeometry(pools, groundAt), snowy(new THREE.MeshLambertMaterial({ color: 0xe9e3d6, side: THREE.DoubleSide }), 'pool-edge-snow'));
  coping.castShadow = coping.receiveShadow = true;
  const water = new THREE.Mesh(waterGeometry(pools), waterMaterial());
  water.receiveShadow = true;
  group.add(deck, coping, water);
  return group;
}
