import * as THREE from 'three';
import type { FlatPoints, MapRoad } from './data';
import { groundPatch, type GroundPatch } from './groundPatch';
import { insideRing } from './parkingLots';
import { SpatialGrid } from './lines';
import { densify } from './ribbons';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';
import { shovelledSnow } from './winterPaving';

/**
 * The paving of WSU's malls, plazas and walks, traced by eye over aerial photos: which parts are
 * brick, pavers, stone slabs or plain concrete, in their true shapes. Before, each was a narrow
 * concrete strip with grass up to the walls. Each paving's joints are drawn by the shader, so
 * they're crisp close up and fade out far off, and it all takes one material for each layer.
 * See docs/decisions/0219-campus-walks.md.
 */

/**
 * What a walk is laid with:
 * - `paver`: small mauve-grey concrete pavers in staggered rows (the west half of Terrell Mall)
 * - `hex`: grey six-sided pavers with a speckled face (round the Compton Union Building)
 * - `slab`: long pale stone slabs (the strip down the middle of the mall)
 * - `concrete`: plain concrete with score lines
 * - `band`: darker small pavers, laid as bands across concrete
 * - `brick`: red brick
 * - `sett`: small tan blocks in rings round a point (`at`)
 * - `asphalt`: a smooth grey walk
 * - `gravel`: pale fine gravel
 * - `soil`: the bare soil a tree stands in
 * - `cobble`: small cool-grey pavers (Library Road Mall's south half)
 */
export const PAVINGS = ['paver', 'hex', 'slab', 'concrete', 'band', 'brick', 'sett', 'asphalt', 'gravel', 'soil', 'cobble'] as const;
export type Paving = (typeof PAVINGS)[number];

/** A paved piece of ground: its outline (x, z pairs) and what it's laid with. */
export interface CampusWalk {
  p: FlatPoints;
  m: Paving;
  /** Drawn over the pieces with a lower number, for a strip or band laid across a wider plaza. */
  over?: 1 | 2;
  /** The way its rows run: degrees clockwise from east, seen from above. */
  turn?: number;
  /** For `sett`, the middle of its rings. */
  at?: [number, number];
  /** Laid dead level at this height instead of following the ground: the landing at the top of a flight of steps. */
  level?: number;
}

/** How far the lowest layer floats over the ground, and each one over the last (metres): over the trails, under everything standing on it. */
const LIFT = 0.05;
const LAYER = 0.008;
export const LAYERS = 3;

/** One level triangle at height `y`, facing up. */
function levelPatch(corners: readonly THREE.Vector2[], y: number): GroundPatch {
  const [a, b, c] = corners, up = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y) >= 0;
  return { xs: corners.map((p) => p.x), ys: corners.map(() => y), zs: corners.map((p) => p.y), triangles: up ? [0, 1, 2] : [0, 2, 1] };
}

/** One layer of the paving as a mesh's shape. `paving` holds which kind each point is; `uv` its place along and across the rows, in metres. */
export function pavingGeometry(walks: readonly CampusWalk[], layer: number, terrain: Terrain): THREE.BufferGeometry | null {
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], kinds: number[] = [], index: number[] = [];
  for (const walk of walks) {
    if ((walk.over ?? 0) !== layer) continue;
    const [ox, oz] = walk.at ?? [walk.p[0], walk.p[1]];
    const turn = ((walk.turn ?? 0) * Math.PI) / 180, cos = Math.cos(turn), sin = Math.sin(turn);
    const outline: THREE.Vector2[] = [];
    for (let i = 0; i < walk.p.length; i += 2) outline.push(new THREE.Vector2(walk.p[i], walk.p[i + 1]));
    // Cut into triangles first: an outline with inward corners can leave stray slivers when laid whole.
    for (const corners of THREE.ShapeUtils.triangulateShape(outline, [])) {
      const flat = walk.level;
      const patch = flat === undefined ? groundPatch(terrain, corners.flatMap((i) => [outline[i].x, outline[i].y])) : levelPatch(corners.map((i) => outline[i]), flat - LIFT);
      const start = positions.length / 3;
      for (let i = 0; i < patch.xs.length; i++) {
        const x = patch.xs[i], z = patch.zs[i], e = 0.5;
        positions.push(x, patch.ys[i] + LIFT + layer * LAYER, z);
        const nx = flat === undefined ? terrain.heightAt(x - e, z) - terrain.heightAt(x + e, z) : 0, nz = flat === undefined ? terrain.heightAt(x, z - e) - terrain.heightAt(x, z + e) : 0;
        const long = Math.hypot(nx, 2 * e, nz);
        normals.push(nx / long, (2 * e) / long, nz / long);
        uvs.push((x - ox) * cos + (z - oz) * sin, (z - oz) * cos - (x - ox) * sin);
        kinds.push(PAVINGS.indexOf(walk.m));
      }
      for (const t of patch.triangles) index.push(start + t);
    }
  }
  if (!index.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('paving', new THREE.Float32BufferAttribute(kinds, 1));
  geometry.setIndex(index);
  return geometry;
}

/** The pavings' own colours, in `PAVINGS` order, from photos taken on the mall. */
const COLOURS: Record<Paving, string> = {
  paver: '#a99a93', hex: '#aeaba6', slab: '#d3cdc0', concrete: '#d6cfc1', band: '#918b86',
  brick: '#8f5c4e', sett: '#c2b9a8', asphalt: '#96938f', gravel: '#cdbf9f', soil: '#7a5b48', cobble: '#8f9193',
};

/**
 * Draws each paving's joints and gives every paver its own shade. A joint is `line(...)`: dark in
 * its middle, fading out where a pixel covers more than a paver or so, so nothing shimmers.
 */
function pavingPattern(material: THREE.Material): void {
  const colours = PAVINGS.map((kind) => { const c = new THREE.Color(COLOURS[kind]); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; });
  patchShader(material, 'campus-paving', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float paving;\nvarying float vPaving;\nvarying vec2 vPavingAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaving = paving;\nvPavingAt = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `// (Here, after the brush strokes' own functions, which it uses.)
varying float vPaving;
varying vec2 vPavingAt;
// How much of a joint \`wide\` metres across shows \`away\` metres from its middle, with \`px\` metres to a pixel.
float pavingJoint(float away, float wide, float px) {
  return (1.0 - smoothstep(wide * 0.5, wide * 0.5 + px, away)) * min(1.0, wide / px);
}
// Blocks \`size\` metres in staggered rows: the joints between them (x) and a number of its own for each block (y).
vec2 pavingBlocks(vec2 p, vec2 size, float stagger, float wide, float px) {
  float row = floor(p.y / size.y);
  float along = p.x / size.x + stagger * row;
  vec2 f = vec2(fract(along), fract(p.y / size.y));
  vec2 away = min(f, 1.0 - f) * size;
  return vec2(max(pavingJoint(away.x, wide, px), pavingJoint(away.y, wide, px)), storyHash(vec2(floor(along), row) + 3.7));
}
// The same for six-sided pavers \`size\` metres across.
vec2 pavingHexes(vec2 p, float size, float wide, float px) {
  vec2 s = vec2(1.0, 1.7320508), q = p / size;
  vec4 c = floor(vec4(q, q - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
  vec4 h = vec4(q - c.xy * s, q - (c.zw + 0.5) * s);
  bool first = dot(h.xy, h.xy) < dot(h.zw, h.zw);
  vec2 at = first ? h.xy : h.zw, cell = first ? c.xy : c.zw + 0.5;
  at = abs(at);
  float away = (0.5 - max(at.x, dot(at, s * 0.5))) * size;
  return vec2(pavingJoint(away, wide, px), storyHash(cell * 2.0 + 11.0));
}
void main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  int kind = int(vPaving + 0.5);
  vec2 p = vPavingAt;
  float px = max(length(fwidth(vStoryWorld.xz)) * 0.7, 1e-4);
  vec3 base = ${colours.map((c, i) => (i < colours.length - 1 ? `kind == ${i} ? ${c}` : c)).join(' : ')};
  vec2 b = vec2(0.0, 0.5);
  float dark = 0.36, vary = 0.2, block = 0.3;
  if (kind == 0) { b = pavingBlocks(p, vec2(0.34, 0.17), 0.5, 0.018, px); block = 0.17; }
  else if (kind == 1) { b = pavingHexes(p, 0.36, 0.022, px); block = 0.36; dark = 0.42; vary = 0.13; }
  else if (kind == 2) { b = pavingBlocks(p, vec2(1.9, 0.95), 0.37, 0.022, px); block = 0.95; dark = 0.3; vary = 0.08; }
  else if (kind == 3) { b = pavingBlocks(p, vec2(1.8, 1.8), 0.0, 0.025, px); block = 1.8; dark = 0.24; vary = 0.05; }
  else if (kind == 4 || kind == 10) { b = pavingBlocks(p, vec2(0.34, 0.17), 0.5, 0.018, px); block = 0.17; vary = 0.18; }
  else if (kind == 5) { b = pavingBlocks(p, vec2(0.3, 0.15), 0.5, 0.018, px); block = 0.15; dark = 0.3; vary = 0.3; }
  else if (kind == 6) {
    float r = length(p), ring = floor(r / 0.26);
    b = pavingBlocks(vec2(atan(p.y, p.x) * (ring + 0.5) * 0.26, r), vec2(0.42, 0.26), 0.37, 0.02, px); block = 0.26; vary = 0.18;
  }
  // Each block its own shade, evening out where the blocks are too small to tell apart.
  float seen = 1.0 - smoothstep(block * 0.4, block * 1.3, px);
  float shade = 1.0 + (b.y - 0.5) * vary * seen;
  // Broad worn and weathered patches, so a big plaza isn't one flat colour.
  float worn = storyNoise(vStoryWorld.xz * 0.16) * 0.65 + storyNoise(vStoryWorld.xz * 0.55 + 5.0) * 0.35;
  shade *= 0.93 + 0.14 * worn;
  // The speckle of small stones in the pavers' faces.
  float grain = 1.0 - smoothstep(0.006, 0.025, px);
  if (grain > 0.0 && kind != 2) shade *= 1.0 + (storyNoise(vStoryWorld.xz * 55.0) - 0.5) * (kind == 1 || (kind >= 7 && kind < 10) ? 0.3 : 0.14) * grain;
  diffuseColor.rgb = base * shade * (1.0 - b.x * dark);
}`);
  });
}

/** Every campus walk, a mesh for each layer. */
export function buildCampusPaving(walks: readonly CampusWalk[], terrain: Terrain): THREE.Group {
  const group = new THREE.Group();
  group.name = 'campus-paving';
  for (let layer = 0; layer < LAYERS; layer++) {
    const geometry = pavingGeometry(walks, layer, terrain);
    if (!geometry) continue;
    // Nudged towards the camera, each layer more than the last: from far off, the lift alone can't tell them apart.
    const material = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 - layer * 4 });
    // (A later change to the colour goes in ahead of an earlier one: the pattern first, then the brush strokes, then the snow.)
    shovelledSnow(material, 0.4);
    paintedFinish(material);
    pavingPattern(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `campus-paving-${layer}`;
    group.add(mesh);
  }
  return group;
}

/** A test for whether a point is on the campus paving. */
export function onCampusPaving(walks: readonly CampusWalk[]): (x: number, z: number) => boolean {
  const grid = new SpatialGrid<FlatPoints>(20);
  for (const { p } of walks) {
    const xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2 === 1);
    grid.add(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), p);
  }
  return (x, z) => grid.at(x, z).some((ring) => insideRing(x, z, ring));
}

/** Stretches of path left shorter than this off the paving aren't worth drawing (metres). */
const SHORTEST = 1.5;

/** The map's paths with the stretches over the campus paving taken out: the paving itself is drawn there. Only for drawing: the ways to walk stay whole. */
export function pathsOffPaving(roads: readonly MapRoad[], paved: (x: number, z: number) => boolean): MapRoad[] {
  return roads.flatMap((road) => {
    if (road.k !== 'path' || road.b) return [road];
    const line = densify(road.p, 0.5), runs: FlatPoints[] = [];
    let run: FlatPoints = [], touched = false;
    for (let i = 0; i < line.length; i += 2) {
      if (!paved(line[i], line[i + 1])) { run.push(line[i], line[i + 1]); continue; }
      // Just onto the paving, so no grass shows between.
      if (run.length > 2) runs.push([...run, line[i], line[i + 1]]);
      touched = true;
      run = [line[i], line[i + 1]];
    }
    if (!touched) return [road];
    if (run.length > 2) runs.push(run);
    // A flight of steps half on the paving would lose its foot: it's drawn whole, or not at all.
    if (road.st) return runs.reduce((n, r) => n + r.length, 0) > line.length / 2 ? [road] : [];
    return runs.filter((r) => r.length >= 4 && (r.length / 2 - 1) * 0.5 >= SHORTEST).map((p) => ({ ...road, p }));
  });
}
