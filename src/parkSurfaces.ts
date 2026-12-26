import * as THREE from 'three';
import type { FlatPoints } from './data';
import { DETAIL_TIME } from './details';
import { groundPatch } from './groundPatch';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';
import { WATER_LIGHT, WATER_LIGHT_GLSL } from './waterLight';

/** The parks' ground (see `parks.ts`): paving and soil laid on it, low walls along it, and basins of still water. */

/** How each surface is drawn: its colour, and its pattern (plain, scored slabs, bricks, loose bits, or river stones). */
const SURFACES = {
  concrete: ['#d6cfc2', 1],
  brick: ['#a56e60', 2],
  gravel: ['#84838a', 3],
  asphalt: ['#66656c', 0],
  // The same warm grey as an asphalt driveway (`driveways.ts`), for the lots between houses.
  driveAsphalt: ['#726c66', 0],
  chips: ['#a88f70', 3],
  bark: ['#79594a', 3],
  earth: ['#5d4433', 3],
  sand: ['#d9c096', 3],
  clay: ['#c8ae90', 3],
  stones: ['#a39d92', 4],
  infield: ['#ab947c', 3],
  chalk: ['#f3f0e8', 0],
  courtBlue: ['#5577a8', 0],
  courtSlate: ['#5f86a0', 0],
  turf: ['#6d8f45', 0],
  courtGreen: ['#8ba06c', 0],
  courtGrey: ['#c3beb2', 0],
  rubberTan: ['#c39b6c', 3],
  rubberBlue: ['#46628a', 3],
  rubberGreen: ['#52806a', 3],
  wetTan: ['#c4b28c', 0],
  wetRed: ['#b8685a', 0],
  wetGrey: ['#6a747c', 0],
} as const satisfies Record<string, readonly [string, number]>;

/** A flat shape on the ground. `turn` lines its slabs or bricks up with something (radians, from east towards south). */
export interface Paving { p: FlatPoints; s: keyof typeof SURFACES; turn?: number }

/** The paving floats this far above the ground: soil and paving under the walks, and what's laid over them. */
const UNDER_LIFT = 0.02, OVER_LIFT = 0.055;

const PATTERNS = `
varying vec3 vPaving; // the spot along and across the slabs (metres), and the pattern
float pavingLine(float at, float size, float width, float blur) {
  float d = abs(fract(at / size + 0.5) - 0.5) * size;
  return 1.0 - smoothstep(width * 0.5, width * 0.5 + blur, d);
}
vec3 pavingPattern(vec3 c) {
  vec2 p = vPaving.xy;
  float spread = length(fwidth(p)), near = 1.0 - smoothstep(0.05, 0.3, spread);
  if (vPaving.z > 3.5) {
    // River stones: the nearest of a jittered grid of middles, each stone its own grey.
    vec2 q = p * 2.6, cell = floor(q); float one = 9.0, two = 9.0, tone = 0.0;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 g = cell + vec2(float(i), float(j)), at = g + 0.5 + (vec2(storyHash(g), storyHash(g + 7.7)) - 0.5) * 0.7;
      float d = length(q - at);
      if (d < one) { two = one; one = d; tone = storyHash(g + 3.1); } else two = min(two, d);
    }
    float gap = 1.0 - smoothstep(0.04, 0.2, two - one);
    return c * mix(1.0, (0.78 + 0.5 * tone) * (1.12 - 0.3 * one) * (1.0 - 0.55 * gap), near);
  }
  if (vPaving.z > 2.5) {
    float bits = storyNoise(p * 13.0) * 0.55 + storyNoise(p * 29.0 + 4.0) * 0.45;
    float drift = storyNoise(p * 0.5 + 2.0);
    return c * mix(0.9, 1.1, drift) * (1.0 + (smoothstep(0.3, 0.7, bits) - 0.5) * 0.42 * (1.0 - smoothstep(0.02, 0.09, spread)));
  }
  if (vPaving.z > 1.5) {
    // Bricks half a metre by a quarter: storybook-sized, so they still read from a car.
    vec2 size = vec2(0.5, 0.25); float row = floor(p.y / size.y);
    vec2 q = vec2(p.x + mod(row, 2.0) * size.x * 0.5, p.y);
    float tone = storyHash(vec2(floor(q.x / size.x), row));
    float mortar = max(pavingLine(q.x, size.x, 0.03, 0.02 + spread), pavingLine(q.y, size.y, 0.03, 0.02 + spread));
    return mix(c, mix(c * (0.82 + 0.36 * tone), vec3(0.62, 0.53, 0.46), mortar * 0.6), near);
  }
  if (vPaving.z > 0.5) {
    float slab = storyHash(floor(p / 2.0));
    float joint = max(pavingLine(p.x, 2.0, 0.035, 0.02 + spread), pavingLine(p.y, 2.0, 0.035, 0.02 + spread));
    return c * (1.0 + (slab - 0.5) * 0.09) * (1.0 - joint * 0.2 * (1.0 - smoothstep(0.1, 0.6, spread)));
  }
  return c * (0.95 + 0.1 * storyNoise(p * 0.9));
}`;

/** Snow lying on whatever faces up, by the painted finish's own reading of where each point is. */
export function snowOnTops(material: THREE.Material, name: string, amount: number): void {
  patchShader(material, name, (shader) => {
    shader.uniforms.uParkSnow = SNOW_UNIFORM;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uParkSnow;')
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), uParkSnow * ${amount.toFixed(2)} * smoothstep(0.35, 0.8, normalize(cross(dFdx(vStoryWorld), dFdy(vStoryWorld))).y));`);
  });
}

function pavingMaterial(over: boolean): THREE.MeshLambertMaterial {
  // Drawn in the order it's listed without leaving its depth, so one shape can lie on another with no flicker.
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: over ? -1.6 : -0.5, polygonOffsetUnits: over ? -1.6 : -0.5 });
  // (A later change to the colour goes in ahead of an earlier one: painted, then the pattern, then snow.)
  snowOnTops(material, 'park-paving-snow', 0.92);
  patchShader(material, 'park-paving', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 paving;\nvarying vec3 vPaving;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaving = paving;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = pavingPattern(diffuseColor.rgb);')
      // After the painted finish's own helpers, which it uses.
      .replace('void main() {', `${PATTERNS}\nvoid main() {`);
  });
  paintedFinish(material);
  return material;
}

/** The paving as one mesh, cut along the ground's own folds. */
export function buildPaving(shapes: readonly Paving[], terrain: Terrain, over: boolean): THREE.Mesh {
  return pavingMesh(pavingGeometry(shapes, terrain, over), over);
}

/** Works out the paving's shape. */
export function pavingGeometry(shapes: readonly Paving[], terrain: Terrain, over: boolean): THREE.BufferGeometry {
  const positions: number[] = [], colours: number[] = [], spots: number[] = [], indices: number[] = [];
  for (const { p, s, turn = 0 } of shapes) {
    const [hex, pattern] = SURFACES[s], colour = new THREE.Color(hex), cos = Math.cos(turn), sin = Math.sin(turn);
    // Cut into triangles first: laid on the ground whole, a shape with inward corners can leave stray slivers.
    const ring: THREE.Vector2[] = [];
    for (let i = 0; i + 1 < p.length; i += 2) ring.push(new THREE.Vector2(p[i], p[i + 1]));
    if (ring.length > 1 && ring[0].equals(ring[ring.length - 1])) ring.pop();
    for (const piece of THREE.ShapeUtils.triangulateShape(ring, [])) {
      const patch = groundPatch(terrain, piece.flatMap((i) => [ring[i].x, ring[i].y])), start = positions.length / 3;
      patch.xs.forEach((x, v) => {
        const z = patch.zs[v];
        positions.push(x, patch.ys[v] + (over ? OVER_LIFT : UNDER_LIFT), z);
        colours.push(colour.r, colour.g, colour.b);
        spots.push(x * cos + z * sin, z * cos - x * sin, pattern);
      });
      for (const t of patch.triangles) indices.push(start + t);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setAttribute('paving', new THREE.Float32BufferAttribute(spots, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** Paving from its shape, ready to add to the scene. */
export function pavingMesh(geometry: THREE.BufferGeometry, over: boolean): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, pavingMaterial(over));
  mesh.name = over ? 'park-paving-over' : 'park-paving-under';
  // After the ground (and over the walks, for the upper layer). What stands on it is drawn later still (see `buildParks`):
  // from far off, the offset above would otherwise paint over anything this low.
  mesh.renderOrder = over ? 0.6 : 0.5;
  return mesh;
}

/** A low wall or raised edge along a line. With `level`, its top runs level (from the highest ground along it) instead of following the ground. */
export interface LowWall { p: FlatPoints; h: number; w: number; c?: string; level?: boolean; closed?: boolean }

const STONE = '#d2cbbd';

/** Points along a line, no further apart than `every`. */
function stepped(p: FlatPoints, every: number, close = false): [number, number][] {
  const q = close ? [...p, p[0], p[1]] : p, out: [number, number][] = [[q[0], q[1]]];
  for (let i = 0; i + 3 < q.length; i += 2) {
    const steps = Math.max(1, Math.ceil(Math.hypot(q[i + 2] - q[i], q[i + 3] - q[i + 1]) / every));
    for (let s = 1; s <= steps; s++) out.push([q[i] + ((q[i + 2] - q[i]) * s) / steps, q[i + 1] + ((q[i + 3] - q[i + 1]) * s) / steps]);
  }
  return out;
}

/** The way across a line at each of its points, mitred at the corners. */
function across(pts: readonly [number, number][], close: boolean): [number, number][] {
  const n = pts.length;
  return pts.map((p, i) => {
    const a = i > 0 ? pts[i - 1] : close ? pts[n - 2] : p, b = i < n - 1 ? pts[i + 1] : close ? pts[1] : p;
    const way = (f: readonly number[], t: readonly number[]) => { const l = Math.hypot(t[0] - f[0], t[1] - f[1]); return l ? [-(t[1] - f[1]) / l, (t[0] - f[0]) / l] : null; };
    const one = way(a, p) ?? way(p, b)!, two = way(p, b) ?? one;
    const x = one[0] + two[0], z = one[1] + two[1], l = Math.hypot(x, z) || 1, stretch = 1 / Math.max(0.6, (x * one[0] + z * one[1]) / l);
    return [(x / l) * stretch, (z / l) * stretch];
  });
}

/** Sweeps a cross-section (across, up) along a line. `foot` gives the height each section stands at. */
function sweep(into: number[], pts: readonly [number, number][], section: readonly (readonly [number, number])[], foot: (x: number, z: number) => number, close = false): void {
  const sides = across(pts, close);
  const rings = pts.map(([x, z], i) => section.map(([a, y]) => [x + sides[i][0] * a, foot(x, z) + y, z + sides[i][1] * a]));
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k + 1 < section.length; k++) {
    const [a, b, c, d] = [rings[i][k], rings[i + 1][k], rings[i + 1][k + 1], rings[i][k + 1]];
    into.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  if (close) return;
  for (const [ring, turn] of [[rings[0], 1], [rings[rings.length - 1], -1]] as const) {
    for (let k = 1; k + 1 < ring.length; k++) into.push(...ring[0], ...(turn > 0 ? [...ring[k], ...ring[k + 1]] : [...ring[k + 1], ...ring[k]]));
  }
}

function stoneMesh(parts: { positions: number[]; colour: THREE.Color }[], name: string): THREE.Mesh {
  const positions = parts.flatMap((p) => p.positions);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(parts.flatMap(({ positions: at, colour }) => Array.from({ length: at.length / 3 }, () => [colour.r, colour.g, colour.b]).flat()), 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  snowOnTops(material, 'park-wall-snow', 0.92);
  paintedFinish(material);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
}

/** A wall's cross-section: a plain body under a cap that stands out a little, with its edges knocked off. */
function wallSection(h: number, w: number): [number, number][] {
  const half = w / 2;
  if (h < 0.3) return [[-half, -0.3], [-half, h - 0.03], [-half + 0.03, h], [half - 0.03, h], [half, h - 0.03], [half, -0.3]];
  const cap = half + 0.05, under = h - 0.12;
  return [[-half, -0.4], [-half, under], [-cap, under], [-cap, h - 0.03], [-cap + 0.04, h], [cap - 0.04, h], [cap, h - 0.03], [cap, under], [half, under], [half, -0.4]];
}

export function wallGeometry(walls: readonly LowWall[], groundAt: (x: number, z: number) => number): THREE.Mesh {
  return stoneMesh(walls.map((wall) => {
    const positions: number[] = [], pts = stepped(wall.p, 1.5, wall.closed);
    const top = Math.max(...pts.map(([x, z]) => groundAt(x, z)));
    sweep(positions, pts, wallSection(wall.h, wall.w), wall.level ? () => top : groundAt, wall.closed);
    return { positions, colour: new THREE.Color(wall.c ?? STONE) };
  }), 'park-walls');
}

/** A formal pool: still, dark water inside a raised concrete wall, whose top is `h` above the highest ground round it. */
export interface Basin { p: FlatPoints; h: number }

/** How wide the wall's top is, and how far the water lies below it (metres). */
const RIM = 0.45, WATER_BELOW = 0.16;
const basinTop = (b: Basin, groundAt: (x: number, z: number) => number) => Math.max(...stepped(b.p, 1, true).map(([x, z]) => groundAt(x, z))) + b.h;

export function basinGeometry(basins: readonly Basin[], groundAt: (x: number, z: number) => number): THREE.Mesh {
  return stoneMesh(basins.map((b) => {
    const positions: number[] = [];
    // The wall stands astride the outline, going down well past the ground on the low side.
    sweep(positions, stepped(b.p, 1.5, true), wallSection(b.h, RIM).map(([a, y]) => [a, y === -0.4 ? -1.2 : y - b.h]), () => basinTop(b, groundAt), true);
    return { positions, colour: new THREE.Color('#c9c4b8') };
  }), 'park-basins');
}

/** The basins' water: dark and glassy, so it mostly shows the sky; ice under the snow in winter. */
export function basinWater(basins: readonly Basin[], groundAt: (x: number, z: number) => number): THREE.Mesh {
  const positions: number[] = [];
  for (const b of basins) {
    const y = basinTop(b, groundAt) - WATER_BELOW, ring: THREE.Vector2[] = [];
    for (let i = 0; i + 1 < b.p.length; i += 2) ring.push(new THREE.Vector2(b.p[i], b.p[i + 1]));
    // Wound to face up, whichever way round the outline runs.
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(ring, [])) {
      const up = (ring[j].x - ring[i].x) * (ring[k].y - ring[i].y) - (ring[j].y - ring[i].y) * (ring[k].x - ring[i].x) < 0;
      for (const v of up ? [ring[i], ring[j], ring[k]] : [ring[i], ring[k], ring[j]]) positions.push(v.x, y, v.y);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const material = new THREE.MeshLambertMaterial({ color: '#2f4f55' });
  patchShader(material, 'park-basin', (shader) => {
    Object.assign(shader.uniforms, { uBasinTime: DETAIL_TIME, uBasinSnow: SNOW_UNIFORM }, WATER_LIGHT);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBasin;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvBasin = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uBasinTime;\nuniform float uBasinSnow;\nvarying vec3 vBasin;\n${WATER_LIGHT_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float basinFar = smoothstep(0.06, 0.3, length(fwidth(vBasin.xz)));
vec4 basinSheen = waterSheen(normalize(vBasin - cameraPosition), waterRipple(vBasin.xz, vec2(uBasinTime * 0.03, uBasinTime * 0.02), 0.05, basinFar), 1.6, 0.0);
diffuseColor.rgb = mix(diffuseColor.rgb * basinSheen.a, vec3(0.86, 0.9, 0.94), uBasinSnow);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += basinSheen.rgb * (1.0 - uBasinSnow);');
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'park-basin-water';
  return mesh;
}

export { stepped, sweep };
