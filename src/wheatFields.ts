import * as THREE from 'three';
import type { FlatPoints, MapArea, MapData } from './data';
import { groundPatch } from './groundPatch';
import { seededRandom } from './random';
import { fieldColour, type Season } from './seasons';
import { patchShader } from './shaderPatch';
import { fieldRectangle } from './sportsFields';
import type { Terrain } from './terrain';

/**
 * The wheat fields of the Palouse (decision 0063). The mapped crop fields were one flat tan in the
 * ground's picture, and the countryside past the edge of the map one flat colour. Now both are
 * painted like wheat: each field a little riper or greener than the next, some lying fallow as
 * brown soil, with broad patches, strips where the seed drill and combine passed (following the
 * contours on the hillsides, as on the real Palouse, and straight across the flat), and brush
 * strokes of stalks close up. A few are canola, a sheet of yellow flowers in spring (decision 0319). They take the season's colour: green in spring, gold in summer,
 * pale stubble in fall, and in winter a patchwork of stubble, bare soil and the green rows of winter
 * wheat (decision 0299). Under snow, stubble and shoots show through where the wind has thinned it.
 */

/** How far above the ground the fields float (metres): under the sports fields, parking lots and trails. */
const LIFT = 0.02;
/** Where mapped fields overlap, each smaller one lies this much above the bigger ones (metres), so they don't flicker. */
const STACK_STEP = 0.0004;
/** How much higher the ground is from one contour strip to the next on a hillside (metres). */
export const CONTOUR_STEP = 1.8;
/** How wide the strips are across flat ground (metres): one pass of a seed drill or combine. */
export const PASS_WIDTH = 12;
/** How far apart a fallow field's tilled furrows are on the flat (metres)... */
const FURROW_WIDTH = 0.9;
/** ...and how much higher each one is than the last, round a hillside (metres). */
const FURROW_RISE = 0.09;
/** How far apart the points are that tell how steep the ground is under each corner (metres). */
const SLOPE_REACH = 6;

/** The share of the fields lying fallow (brown soil) in each season. */
export const FALLOW: Record<Season, number> = { spring: 0.25, summer: 0.2, fall: 0.45, winter: 0.55 };

/** In winter, tilled fields whose number in `fallowFrom` is above this have been sown, and the wheat is up; those below are still bare. */
export const BARE_IN_WINTER = 0.14;

/** The share of the fields that are canola, in yellow flower in spring (decision 0319), of those that aren't fallow. */
export const CANOLA = 0.16;

/** The share lying fallow now, shared by the fields and the countryside (none under snow, where every field looks the same). */
export const WHEAT_FALLOW = { value: FALLOW.summer };
/** 1 when the winter wheat is up (snow or not), and 1 when there's snow on the fields: shared the same way. */
export const WHEAT_SHOOTS = { value: 0 }, WHEAT_SNOW = { value: 0 };
/** 1 while the canola is in flower. */
export const CANOLA_BLOOM = { value: 0 };

/** Follows the season: how many fields lie fallow. */
export function setWheatSeason(season: Season, snow: boolean): void {
  WHEAT_FALLOW.value = snow ? 0 : FALLOW[season];
  WHEAT_SHOOTS.value = season === 'winter' ? 1 : 0;
  WHEAT_SNOW.value = snow ? 1 : 0;
  CANOLA_BLOOM.value = season === 'spring' && !snow ? 1 : 0;
}

/** Whether a mapped area is a crop field (not a farmyard or orchard). */
export function isCropField(area: MapArea): boolean {
  return area.k === 'farm' && !area.f && area.p.length >= 8;
}

/** The crop fields, each with the number that says how it's painted and when it lies fallow. */
export function cropFields(map: Pick<MapData, 'areas'>): { area: MapArea; seed: number }[] {
  const random = seededRandom(70);
  return map.areas.filter(isCropField).map((area) => ({ area, seed: Math.floor(random() * 1000) }));
}

/** When a field lies fallow: in every season whose share in `FALLOW` is at least this. The same sum as `wheatHash(vec2(seed, 3.1))` in the shader. */
export function fallowFrom(seed: number): number { return fieldHash(seed, 3.1); }

/** Whether a field is canola: yellow in spring. The same sum as in the shader. */
export function isCanola(seed: number): boolean { return fallowFrom(seed) > FALLOW.spring && fieldHash(seed, 6.3) < CANOLA; }

function fieldHash(seed: number, salt: number): number {
  const fract = (n: number) => n - Math.floor(n);
  const a = fract(seed * 0.1031), b = fract(salt * 0.1031), d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33);
  return fract((a + d + (b + d)) * (a + d));
}

/** The area inside an outline (square metres). */
export function ringArea(ring: FlatPoints): number {
  let twice = 0;
  for (let i = 0; i + 3 < ring.length; i += 2) twice += ring[i] * ring[i + 3] - ring[i + 2] * ring[i + 1];
  return Math.abs(twice) / 2;
}

/** How steep the ground is at a point: the rise per metre, from heights a few metres either side, so it changes smoothly. */
export function steepness(terrain: Pick<Terrain, 'heightAt'>, x: number, z: number): number {
  const r = SLOPE_REACH;
  const gx = (terrain.heightAt(x + r, z) - terrain.heightAt(x - r, z)) / (2 * r);
  const gz = (terrain.heightAt(x, z + r) - terrain.heightAt(x, z - r)) / (2 * r);
  return Math.hypot(gx, gz);
}

/**
 * All the crop fields as one surface on the ground. Each corner carries `wheatField`: the field's
 * own number (a whole number below 1000, which sets its tone and whether it lies fallow), the way its passes run
 * (its long side) and how steep the ground is there.
 */
export function wheatFieldGeometry(map: Pick<MapData, 'areas'>, terrain: Terrain): THREE.BufferGeometry {
  const positions: number[] = [], info: number[] = [], indices: number[] = [];
  const numbered = cropFields(map), seeds = new Map(numbered.map(({ area, seed }) => [area, seed]));
  const fields = numbered.map(({ area }) => area);
  // Biggest first, so where two overlap the smaller one lies on top.
  fields.sort((a, b) => ringArea(b.p) - ringArea(a.p));
  for (const [rank, area] of fields.entries()) {
    const seed = seeds.get(area)!;
    const lift = LIFT + rank * STACK_STEP;
    const { dx, dz } = fieldRectangle(area.p);
    const patch = groundPatch(terrain, area.p);
    const start = positions.length / 3;
    for (let v = 0; v < patch.xs.length; v++) {
      positions.push(patch.xs[v], patch.ys[v] + lift, patch.zs[v]);
      info.push(seed, dx, dz, steepness(terrain, patch.xs[v], patch.zs[v]));
    }
    for (const t of patch.triangles) indices.push(start + t);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('wheatField', new THREE.Float32BufferAttribute(info, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** The shader code that paints wheat over a colour: `wheatPaint(colour, where, height, field number, way the passes run, steepness)`. */
export function wheatShaderCode(): string {
  return `
uniform float uWheatFallow;
uniform float uWheatShoots;
uniform float uWheatSnow;
uniform float uCanola;
float wheatHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float wheatNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wheatHash(i), wheatHash(i + vec2(1.0, 0.0)), f.x),
             mix(wheatHash(i + vec2(0.0, 1.0)), wheatHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// Strips that take turns lighter and darker, one per whole step of s, crisp but never finer than a pixel:
// where they'd shimmer they fade to an even middle.
float wheatStrip(float s) {
  float aa = fwidth(s);
  float strip = smoothstep(0.25 - aa, 0.25 + aa, abs(fract(s) - 0.5));
  return mix(strip, 0.5, smoothstep(0.15, 0.4, aa));
}
// A fallow field's bare soil, painted: darker damp hollows and paler sun-dried crowns, tilled
// furrows along the passes (round the hill on a slope), each ridge lit on one side and shaded on
// the other, and close up, clods.
vec3 fallowSoil(vec3 c, vec2 p, float h, vec2 way, float steep, float pixel) {
  // Tilled loess is a richer, darker brown than the stubble round it.
  c *= vec3(0.86, 0.8, 0.76);
  float damp = wheatNoise(p * 0.02 + 11.0) * 0.65 + wheatNoise(p * 0.07 + 2.9) * 0.35;
  c *= mix(vec3(1.1, 1.07, 1.02), vec3(0.78, 0.78, 0.83), smoothstep(0.35, 0.75, damp));
  // The furrows: about ${FURROW_WIDTH.toFixed(1)} m apart on the flat, a little wavy, like a hand-drawn line.
  float across = dot(p, way) / ${FURROW_WIDTH.toFixed(1)};
  float round = h / ${FURROW_RISE.toFixed(2)};
  float s = mix(across, round, smoothstep(0.015, 0.05, steep)) + (wheatNoise(p * 0.04 + 4.0) - 0.5) * 1.5 + (wheatNoise(p * 0.6) - 0.5) * 0.12;
  float aa = fwidth(s);
  float t = fract(s);
  float lit = smoothstep(0.05, 0.25, t) * (1.0 - smoothstep(0.35, 0.5, t));
  float groove = smoothstep(0.6, 0.8, t) * (1.0 - smoothstep(0.9, 1.0, t));
  float furrows = 1.0 - smoothstep(0.12, 0.35, aa);
  c *= 1.0 + (lit * 0.14 - groove * 0.2) * furrows;
  // Clods: dabs a little darker or lighter, and smaller crumbs closer still.
  float near = 1.0 - smoothstep(0.08, 0.5, pixel);
  float clod = wheatNoise(p * 3.1 + 8.0);
  c *= 1.0 + (smoothstep(0.66, 0.72, clod) * 0.16 * lit - smoothstep(0.3, 0.24, clod) * 0.14) * near;
  float closeUp = 1.0 - smoothstep(0.02, 0.1, pixel);
  c *= 1.0 + (wheatNoise(p * 9.0 + 1.7) - 0.5) * 0.2 * closeUp;
  return c;
}
// Winter wheat: short green rows in the brown soil, a drill's width apart, thicker in some places and
// thin in others, and an even green from afar.
vec3 wheatShoots(vec3 soil, vec2 p, float rows, float seed, float pixel) {
  float aa = fwidth(rows);
  float row = smoothstep(0.34, 0.16, abs(fract(rows) - 0.5));
  // Each row is a line of tufts, not a ribbon.
  float tuft = smoothstep(0.25, 0.6, wheatNoise(p * 4.5 + 3.0));
  row *= mix(0.72, tuft, 1.0 - smoothstep(0.1, 0.4, pixel));
  float grown = wheatNoise(p * 0.018 + seed) * 0.6 + wheatNoise(p * 0.06 + 4.4) * 0.4;
  float cover = mix(row, 0.5, max(smoothstep(0.2, 0.5, aa), smoothstep(0.3, 0.7, pixel))) * mix(0.62, 1.2, smoothstep(0.25, 0.7, grown));
  vec3 green = mix(vec3(0.36, 0.54, 0.15), vec3(0.5, 0.66, 0.22), wheatNoise(p * 0.5 + 21.0));
  return mix(soil, green * mix(0.92, 1.1, wheatHash(vec2(seed, 5.5))), min(cover, 1.0) * 0.92);
}
// Snow on a field: the wind leaves it thin on the crowns, where rows of stubble or green shoots show through.
vec3 fieldSnow(vec3 snow, vec2 p, float rows, float sown, float pixel) {
  float thin = wheatNoise(p * 0.013 + 3.0) * 0.55 + wheatNoise(p * 0.05 + 9.0) * 0.3 + wheatNoise(p * 0.21) * 0.15;
  thin = smoothstep(0.46, 0.68, thin);
  float aa = fwidth(rows);
  float row = smoothstep(0.3, 0.14, abs(fract(rows) - 0.5)) * mix(0.6, smoothstep(0.3, 0.62, wheatNoise(p * 3.7)), 1.0 - smoothstep(0.1, 0.4, pixel));
  float showing = mix(row, 0.16, max(smoothstep(0.15, 0.4, aa), smoothstep(0.3, 0.7, pixel))) * thin;
  return mix(min(snow * vec3(1.1, 1.11, 1.13), vec3(0.97, 0.98, 1.0)), mix(vec3(0.72, 0.58, 0.36), vec3(0.4, 0.46, 0.22), sown), showing * 0.75);
}
// Canola in flower: a bright yellow sheet, greener where it's thin and along the drill's passes, and
// close up, heads of yellow over the green leaves.
vec3 canolaPaint(vec3 c, vec2 p, float seed, float strip, float pixel) {
  float thick = wheatNoise(p * 0.02 + seed) * 0.55 + wheatNoise(p * 0.08 + 6.1) * 0.45;
  // Dabs of blossom a hand or two across, each clump its own yellow, over clumps of plants.
  float dabs = wheatNoise(p * 7.0 + 2.0) * 0.55 + wheatNoise(p * 15.0) * 0.45;
  float clump = wheatNoise(p * 1.3 + 31.0);
  float heads = mix(0.5, 1.0, smoothstep(0.3, 0.5, dabs)) * mix(0.8, 1.08, smoothstep(0.2, 0.6, clump));
  float cover = mix(heads, 0.86, smoothstep(0.05, 0.25, pixel)) * mix(0.74, 1.06, smoothstep(0.25, 0.6, thick)) * mix(0.9, 1.0, strip);
  float lit = mix(wheatNoise(p * 0.9 + 14.0), smoothstep(0.35, 0.7, dabs), 0.5 * (1.0 - smoothstep(0.05, 0.25, pixel)));
  vec3 yellow = mix(vec3(0.86, 0.69, 0.05), vec3(1.0, 0.87, 0.14), lit);
  return mix(c * vec3(0.78, 0.9, 0.6), yellow, min(cover, 1.0));
}
vec3 wheatPaint(vec3 c, vec2 p, float h, float seed, vec2 way, float steep) {
  float pixel = length(fwidth(p));
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  // Some fields lie fallow: bare brown soil, as bright as the season (painted in fallowSoil, below).
  float turn = wheatHash(vec2(seed, 3.1));
  // (None under snow: a field whose number is exactly 0 stayed brown on a white hill.)
  float fallow = step(turn, uWheatFallow) * (1.0 - uWheatSnow);
  float sown = step(${BARE_IN_WINTER.toFixed(2)}, turn) * step(turn, ${FALLOW.winter.toFixed(2)}) * uWheatShoots;
  c = mix(c, vec3(0.6, 0.47, 0.33) * (lum / 0.72), fallow);
  // Each field a little riper or greener than the next.
  c *= mix(vec3(0.94, 0.97, 0.98), vec3(1.06, 1.02, 0.94), wheatHash(vec2(seed, 9.7)));
  // Broad patches where it grew taller or thinner.
  float broad = wheatNoise(p * 0.015) * 0.6 + wheatNoise(p * 0.04 + 5.3) * 0.4;
  c *= mix(vec3(0.93, 0.94, 0.96), vec3(1.06, 1.04, 0.95), broad);
  // The passes of the drill and combine: around the hill along the contours, or straight across the flat.
  float contour = wheatStrip(h / ${CONTOUR_STEP.toFixed(2)} + (wheatNoise(p * 0.01) - 0.5) * 0.3);
  float straight = wheatStrip(dot(p, way) / ${PASS_WIDTH.toFixed(1)});
  float strip = mix(straight, contour, smoothstep(0.015, 0.05, steep));
  c *= 1.0 + (strip - 0.5) * 0.08;
  float canola = step(wheatHash(vec2(seed, 6.3)), ${CANOLA.toFixed(2)}) * (1.0 - fallow) * uCanola;
  // Worked out for every field (not only fallow ones) so the furrows' fwidth is never inside a branch.
  vec3 soil = fallowSoil(c, p, h, way, steep, pixel);
  // Close up, brush strokes of stalks along the passes, and finer ones closer still.
  vec2 q = vec2(dot(p, way) * 0.7, dot(p, vec2(-way.y, way.x)) * 3.5);
  float near = 1.0 - smoothstep(0.25, 1.1, pixel);
  float stroke = wheatNoise(q) * 0.6 + wheatNoise(q * 2.1 + 3.7) * 0.4;
  c *= 1.0 + (stroke - 0.5) * 0.22 * near;
  float closeUp = 1.0 - smoothstep(0.03, 0.15, pixel);
  c *= 1.0 + (wheatNoise(q * 5.0 + 1.3) - 0.5) * 0.24 * closeUp;
  c = mix(c, canolaPaint(c, p, seed, strip, pixel), canola);
  // Rows of shoots or stubble, along the furrows.
  float rows = mix(dot(p, way) / ${FURROW_WIDTH.toFixed(1)}, h / ${FURROW_RISE.toFixed(2)}, smoothstep(0.015, 0.05, steep)) + (wheatNoise(p * 0.04 + 4.0) - 0.5) * 1.5;
  vec3 shoots = wheatShoots(soil, p, rows, seed, pixel);
  vec3 snowy = fieldSnow(c, p, rows, sown, pixel);
  return mix(mix(c, mix(soil, shoots, sown), fallow), snowy, uWheatSnow);
}
`;
}

/** Paints wheat over the fields' material (`fields`) or, past the edge of the map, the countryside's (`countryside`). */
export function paintWheat(material: THREE.Material, where: 'fields' | 'countryside'): void {
  patchShader(material, `wheat-${where}`, (shader) => {
    shader.uniforms.uWheatFallow = WHEAT_FALLOW;
    shader.uniforms.uWheatShoots = WHEAT_SHOOTS;
    shader.uniforms.uWheatSnow = WHEAT_SNOW;
    shader.uniforms.uCanola = CANOLA_BLOOM;
    const fields = where === 'fields';
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWheatWorld;\n${fields ? 'attribute vec4 wheatField;\nvarying vec4 vWheatField;' : 'varying float vWheatSteep;'}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvWheatWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;${fields ? '\nvWheatField = wheatField;' : '\nvWheatSteep = length(objectNormal.xz) / max(abs(objectNormal.y), 0.2);'}`);
    // Past the edge of the map there are no mapped fields, so it's cut into fields about 300 m
    // across (their edges wavy, not a grid), each with its own number and passes running its own way
    // on the flat, and round the rolling hills along their contours.
    const field = fields
      ? // Rounded: a number passed from the corners can arrive a hair off, and the hash would scatter it pixel by pixel.
        'float seed = floor(vWheatField.x + 0.5); vec2 way = vWheatField.yz; float steep = vWheatField.w;'
      : `vec2 wavy = vWheatWorld.xz + (vec2(wheatNoise(vWheatWorld.xz * 0.004), wheatNoise(vWheatWorld.zx * 0.004 + 7.0)) - 0.5) * 240.0;
  float seed = floor(wheatHash(floor(wavy / 300.0)) * 1000.0);
  float turn = wheatHash(floor(wavy / 300.0) + 17.0) * 3.1416;
  vec2 way = vec2(cos(turn), sin(turn));
  float steep = vWheatSteep;`;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWheatWorld;\n${fields ? 'varying vec4 vWheatField;' : 'varying float vWheatSteep;'}\n${wheatShaderCode()}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  ${field}
  diffuseColor.rgb = wheatPaint(diffuseColor.rgb, vWheatWorld.xz, vWheatWorld.y, seed, way, steep);
}`);
  });
}

/** The wheat fields' material. Its colour follows the season like the countryside's (see `buildWheatFields`). */
export function wheatFieldMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ color: fieldColour('summer', false), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  // No storybook finish (it warms and deepens colours): the fields match the countryside, which has none.
  paintWheat(material, 'fields');
  return material;
}

/** The wheat fields, ready to add to the scene. `watch` is the seasons' watch: the fields' colour follows it. */
export function buildWheatFields(map: Pick<MapData, 'areas'>, terrain: Terrain, watch: (watcher: (season: Season, snow: boolean) => void) => void): THREE.Mesh {
  return wheatFieldMesh(wheatFieldGeometry(map, terrain), watch);
}

/** The same, from their shape. */
export function wheatFieldMesh(geometry: THREE.BufferGeometry, watch: (watcher: (season: Season, snow: boolean) => void) => void): THREE.Mesh {
  const material = wheatFieldMaterial();
  watch((season, snow) => material.color.set(fieldColour(season, snow)));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'wheat-fields';
  return mesh;
}
