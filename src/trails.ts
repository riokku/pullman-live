import * as THREE from 'three';
import type { FlatPoints, MapData, MapRoad } from './data';
import { densify, stripOnGround } from './ribbons';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';

/**
 * The paths and trails that aren't sidewalks (the Bill Chipman Palouse Trail, Koppel Farm, the
 * Riverwalk, the campus walks and the park paths), laid as crisp strips over the ground with a
 * painted surface: asphalt, concrete, gravel or dirt, as OpenStreetMap says (or by the kind of
 * path, when it doesn't). Before, they were pale bands drawn into the ground's own picture, soft
 * and blurry up close. See docs/decisions/0060-trails.md.
 */

/** What a trail is made of. */
export type TrailSurface = 'asphalt' | 'concrete' | 'gravel' | 'dirt';

/** The surfaces, in the order of the trails' materials (one group of triangles each). */
export const TRAIL_SURFACES: readonly TrailSurface[] = ['asphalt', 'concrete', 'gravel', 'dirt'];

const BY_LETTER: Record<NonNullable<MapRoad['s']>, TrailSurface> = { a: 'asphalt', c: 'concrete', g: 'gravel', d: 'dirt' };

/** One trail to lay: its line, how wide it is (metres) and what it's made of. */
export interface Trail {
  p: FlatPoints;
  w: number;
  surface: TrailSurface;
}

/**
 * The map's paths that are laid as trails: not the sidewalks (laid as slabs by
 * neighbourhoodSidewalks.ts), the footbridges (their deck is their surface) or the steps (built as
 * stairs by outdoorStairs.ts).
 */
export function trailsOf(map: Pick<MapData, 'roads'>): Trail[] {
  return map.roads
    .filter((road) => road.k === 'path' && !road.f && !road.b && !road.st && road.p.length >= 4)
    .map((road) => ({ p: road.p, w: road.w, surface: BY_LETTER[road.s ?? 'c'] }));
}

/** How far above the ground a trail floats (under the streets, sidewalks and driveways). */
const LIFT = 0.035;
/** Overlapping trails (where they meet) sit a hair apart, so they don't flicker through each other. */
const LAYER = 0.004;
/** The painted surface repeats every this many metres, along and across. */
export const TILE = 2;
/** Points along a trail are no further apart than this, so it follows the ground. */
const FOLLOW = 1.5;

/** A trail's line, carried on half its width past each end, so trails that meet join up without a notch. */
export function extendEnds(points: FlatPoints, by: number): number[] {
  const out = [...points];
  const n = out.length;
  const push = (i: number, j: number) => {
    const dx = out[i] - out[j], dz = out[i + 1] - out[j + 1];
    const len = Math.hypot(dx, dz);
    if (len < 0.01) return;
    out[i] += (dx / len) * by;
    out[i + 1] += (dz / len) * by;
  };
  push(0, 2);
  push(n - 2, n - 4);
  return out;
}

/**
 * All the trails as one surface hugging the ground, grouped by what they're made of (in
 * `TRAIL_SURFACES` order). Texture coordinates are in `TILE`s, so a surface keeps the same
 * scale on a narrow footway and a wide plaza; `trailEdge` is how far each point is from the
 * trail's middle (signed, metres) and half the trail's width, for the shader's edges.
 */
export function trailGeometry(trails: readonly Trail[], terrain: Terrain): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], edges: number[] = [], indices: number[] = [];
  const geometry = new THREE.BufferGeometry();
  const surfaceOf = (trail: Trail) => TRAIL_SURFACES.indexOf(trail.surface);
  const sorted = [...trails].sort((a, b) => surfaceOf(a) - surfaceOf(b));
  let groupStart = 0;
  for (const [k, trail] of sorted.entries()) {
    if (k > 0 && surfaceOf(trail) !== surfaceOf(sorted[k - 1])) {
      geometry.addGroup(groupStart, indices.length - groupStart, surfaceOf(sorted[k - 1]));
      groupStart = indices.length;
    }
    const line = densify(extendEnds(trail.p, trail.w / 2), Math.min(FOLLOW, terrain.step / 2));
    const strip = stripOnGround(terrain, line, trail.w);
    const start = positions.length / 3;
    const lift = LIFT + (k % 4) * LAYER;
    const half = trail.w / 2;
    let along = 0;
    for (let v = 0; v < strip.xs.length; v++) {
      const i = Math.floor(v / strip.rows), r = v % strip.rows;
      if (r === 0 && i > 0) along += Math.hypot(line[i * 2] - line[i * 2 - 2], line[i * 2 + 1] - line[i * 2 - 1]);
      const side = (r / (strip.rows - 1)) * 2 - 1;
      positions.push(strip.xs[v], strip.ys[v] + lift, strip.zs[v]);
      uvs.push(((side + 1) * half) / TILE, along / TILE);
      edges.push(side * half, half);
    }
    for (const t of strip.triangles) indices.push(start + t);
  }
  if (sorted.length) geometry.addGroup(groupStart, indices.length - groupStart, surfaceOf(sorted[sorted.length - 1]));
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('trailEdge', new THREE.Float32BufferAttribute(edges, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

type Painter = (ctx: CanvasRenderingContext2D, size: number) => void;

/** A seeded random number generator, so the surfaces are painted the same every time. */
export function seeded(seed: number): () => number {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

/** Soft blotches over the whole tile, drawn again a tile over each way so it repeats without a seam. */
export function mottle(ctx: CanvasRenderingContext2D, size: number, rand: () => number, count: number, light: string, dark: string): void {
  for (let k = 0; k < count; k++) {
    ctx.fillStyle = rand() < 0.5 ? light : dark;
    const x = rand() * size, y = rand() * size, r = (0.04 + rand() * 0.1) * size;
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, r * 1.4, r, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Little stones or grains of a few colours, `radius` (as a share of the tile) give or take half, seamless. */
export function stones(ctx: CanvasRenderingContext2D, size: number, rand: () => number, count: number, colours: readonly string[], radius: number): void {
  for (let k = 0; k < count; k++) {
    ctx.fillStyle = colours[Math.floor(rand() * colours.length)];
    const x = rand() * size, y = rand() * size, r = size * radius * (0.5 + rand());
    const turn = rand() * Math.PI;
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, r * 1.3, r, turn, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** A park path's asphalt: paler and more weathered than the streets', with a scatter of grit. */
export const paintTrailAsphalt: Painter = (ctx, size) => {
  const rand = seeded(41);
  ctx.fillStyle = '#8a8784';
  ctx.fillRect(0, 0, size, size);
  mottle(ctx, size, rand, 40, 'rgba(255,252,248,0.05)', 'rgba(30,30,32,0.05)');
  stones(ctx, size, rand, 500, ['rgba(225,222,216,0.3)', 'rgba(50,50,52,0.22)'], 0.003);
};

/** A concrete walk: pale slabs with a soft mottle and a joint across every `TILE` metres. */
export const paintTrailConcrete: Painter = (ctx, size) => {
  const rand = seeded(43);
  ctx.fillStyle = '#d9d3c6';
  ctx.fillRect(0, 0, size, size);
  mottle(ctx, size, rand, 50, 'rgba(255,250,240,0.06)', 'rgba(120,110,95,0.04)');
  stones(ctx, size, rand, 260, ['rgba(150,140,125,0.35)', 'rgba(255,252,245,0.5)'], 0.003);
  ctx.fillStyle = '#a99f8e';
  ctx.fillRect(0, 0, size, Math.max(2, Math.round(size / 100)));
};

/** Gravel: a speckle of small stones in warm greys and tans, packed over a sandy bed. */
export const paintTrailGravel: Painter = (ctx, size) => {
  const rand = seeded(47);
  ctx.fillStyle = '#bcae94';
  ctx.fillRect(0, 0, size, size);
  mottle(ctx, size, rand, 30, 'rgba(255,248,230,0.08)', 'rgba(90,78,60,0.08)');
  stones(ctx, size, rand, 1600, ['#d8cdb6', '#a09380', '#8c8272', '#c9ba9e', '#e6ddca'], 0.006);
};

/** A dirt path: warm brown earth, darker and lighter patches, and a few pebbles. */
export const paintTrailDirt: Painter = (ctx, size) => {
  const rand = seeded(53);
  ctx.fillStyle = '#a28c70';
  ctx.fillRect(0, 0, size, size);
  mottle(ctx, size, rand, 60, 'rgba(225,200,160,0.12)', 'rgba(80,60,40,0.10)');
  stones(ctx, size, rand, 160, ['#c2ab8c', '#7d6650', '#b8a690'], 0.006);
};

export const TRAIL_PAINTERS: Record<TrailSurface, Painter> = {
  asphalt: paintTrailAsphalt,
  concrete: paintTrailConcrete,
  gravel: paintTrailGravel,
  dirt: paintTrailDirt,
};

/** Gravel and dirt trails have a ragged edge the grass grows over, and are worn paler down the middle. */
export const LOOSE: Record<TrailSurface, boolean> = { asphalt: false, concrete: false, gravel: true, dirt: true };

/**
 * The shader's edges. Paved trails get a crisp, slightly darker rim; gravel and dirt ones a ragged
 * edge (bits of it left out, so the grass shows through) and a paler, worn line down the middle.
 */
export function trailEdges(material: THREE.MeshLambertMaterial, loose: boolean): void {
  patchShader(material, 'trail-edges', (shader) => {
    shader.uniforms.uTrailLoose = { value: loose ? 1 : 0 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 trailEdge;\nvarying vec2 vTrailEdge;\nvarying vec2 vTrailWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTrailEdge = trailEdge;\nvTrailWorld = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTrailLoose;
varying vec2 vTrailEdge;
varying vec2 vTrailWorld;
float trailHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float trailNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(trailHash(i), trailHash(i + vec2(1.0, 0.0)), u.x), mix(trailHash(i + vec2(0.0, 1.0)), trailHash(i + vec2(1.0, 1.0)), u.x), u.y);
}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
{
  float edge = vTrailEdge.y - abs(vTrailEdge.x);
  if (uTrailLoose > 0.5) {
    float ragged = (trailNoise(vTrailWorld * 1.7) * 0.7 + trailNoise(vTrailWorld * 6.0) * 0.3) * 0.36;
    if (edge < ragged) discard;
    float worn = 1.0 - smoothstep(0.0, 0.75, abs(vTrailEdge.x) / vTrailEdge.y);
    diffuseColor.rgb *= 1.0 + 0.08 * worn;
  } else {
    diffuseColor.rgb *= mix(0.84, 1.0, smoothstep(0.04, 0.1, edge));
  }
}`,
      );
  });
}

/** A surface's material: its painted texture, its edges, the storybook brush strokes, and snow settling on it in winter. */
function trailMaterial(surface: TrailSurface, maxAnisotropy: number): THREE.MeshLambertMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  TRAIL_PAINTERS[surface](canvas.getContext('2d')!, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  const material = new THREE.MeshLambertMaterial({ map: texture, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  paintedFinish(material);
  trailEdges(material, LOOSE[surface]);
  patchShader(material, 'trail-snow', (shader) => {
    shader.uniforms.uTrailSnow = SNOW_UNIFORM;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTrailSnow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), uTrailSnow * 0.7);');
  });
  return material;
}

/** The trails, ready to add to the scene: one surface, with a material for each of `TRAIL_SURFACES`. */
export function buildTrails(map: Pick<MapData, 'roads'>, terrain: Terrain, maxAnisotropy = 1): THREE.Mesh {
  return trailMesh(trailGeometry(trailsOf(map), terrain), maxAnisotropy);
}

/** The same, from their shape. */
export function trailMesh(geometry: THREE.BufferGeometry, maxAnisotropy: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, TRAIL_SURFACES.map((surface) => trailMaterial(surface, maxAnisotropy)));
  mesh.name = 'trails';
  return mesh;
}
