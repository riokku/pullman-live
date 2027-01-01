import * as THREE from 'three';
import { patchShader } from './shaderPatch';
import type { Season } from './seasons';
import { WILD_CELL, type WildGround } from './wildGround';

/**
 * Painted grass (decision 0059): the lawns, parks, verges and open grass were one flat green. Now
 * the grass is painted the way the buildings and trees are (decision 0010), in four layers:
 *
 * - broad patches, tens of metres across, a little lighter and yellower or darker and bluer;
 * - a smaller mottle inside them, as if dabbed on with a sponge;
 * - short brush strokes, each patch of them laid one of three ways;
 * - small clumps of darker clover, and in spring and summer a few tiny pale flowers.
 *
 * Only the green ground is painted, the same test the seasons use, so the sidewalks, parking lots,
 * trails and fields stay as they are. The strokes, clover and flowers fade out where a pixel covers
 * more than about a metre, so the far hills stay calm; the broad patches stay, so they don't go flat.
 * The seasons' colours go over the top, so the painted grass greens, goes golden and greys with them.
 */

/** How many of the tiny flowers show: the season sets it (none in fall and winter). */
export const FLOWERS: Record<Season, number> = { spring: 1, summer: 0.5, fall: 0, winter: 0 };

/**
 * How dormant the grass is (decision 0134): in winter it goes straw-tan and olive in broad drifts,
 * with green holding on in patches, as Pullman's lawns and verges do from December to February.
 */
export const DORMANT: Record<Season, number> = { spring: 0, summer: 0, fall: 0, winter: 1 };

/**
 * The wild grass on the open slopes (decision 0293): two grasses in drifts, and how many
 * wildflowers show in it. Green with new growth in spring, cured gold by midsummer, as the Palouse's are.
 */
export const WILD: Record<Season, { grass: [string, string]; blooms: number }> = {
  spring: { grass: ['#93b455', '#b3bd68'], blooms: 1 },
  summer: { grass: ['#cbb869', '#9fae5d'], blooms: 0.45 },
  fall: { grass: ['#cfab66', '#b08f55'], blooms: 0.15 },
  winter: { grass: ['#b9a273', '#99895a'], blooms: 0 },
};

/** Where the wild grass is, for the ground's shader: a picture of `wild` and the ground it covers. */
function wildPicture(wild: WildGround): { map: THREE.DataTexture; box: THREE.Vector4 } {
  const map = new THREE.DataTexture(wild.cells, wild.cols, wild.rows, THREE.RedFormat);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.unpackAlignment = 1;
  map.needsUpdate = true;
  return { map, box: new THREE.Vector4(wild.minX, wild.minZ, wild.cols * WILD_CELL, wild.rows * WILD_CELL) };
}

/**
 * Paints the grass on the ground's material, tall and wild where `wild` says. Returns a setter for how many flowers show, how
 * dormant the grass is (each 0 to 1) and the wild grass's season.
 */
export function paintGrass(material: THREE.Material, wild?: WildGround): (flowers: number, dormant?: number, season?: Season) => void {
  const picture = wild && wildPicture(wild);
  const uniforms = { uGrassFlowers: { value: 1 }, uGrassDormant: { value: 0 },
    uWildMap: { value: picture?.map ?? null }, uWildBox: { value: picture?.box ?? new THREE.Vector4(0, 0, 1, 1) },
    uWildTall: { value: new THREE.Color() }, uWildShort: { value: new THREE.Color() }, uWildBlooms: { value: 0 } };
  patchShader(material, 'painted-grass', (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrassWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGrassWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vGrassWorld;
uniform float uGrassFlowers;
uniform float uGrassDormant;
uniform sampler2D uWildMap;
uniform vec4 uWildBox;
uniform vec3 uWildTall;
uniform vec3 uWildShort;
uniform float uWildBlooms;
// How wild the grass is here, for the snow that goes on top (seasons.ts).
#define WILD_GRASS
float wildShown = 0.0;
// A hash without sin(), so it stays steady on phones far from the centre of town.
float grassHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float grassNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(grassHash(i), grassHash(i + vec2(1.0, 0.0)), f.x),
             mix(grassHash(i + vec2(0.0, 1.0)), grassHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// A round dab in about one cell in \`odds\` of a \`size\` m grid: 1 inside it, 0 outside, with a crisp
// edge (one pixel wide). Its radius is \`reach\` of the cell, give or take a third.
float grassDab(vec2 p, float size, float odds, float reach, float seed) {
  vec2 cell = floor(p / size);
  if (grassHash(cell + seed) > 1.0 / odds) return 0.0;
  vec2 middle = (cell + 0.3 + 0.4 * vec2(grassHash(cell + seed + 11.0), grassHash(cell + seed + 23.0))) * size;
  float radius = size * reach * (0.7 + 0.6 * grassHash(cell + seed + 37.0));
  float d = length(p - middle);
  float edge = fwidth(d);
  return 1.0 - smoothstep(radius - edge, radius + edge, d);
}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  vec3 c = diffuseColor.rgb;
  // Only the grass is painted: how green is this bit of ground?
  float grass = clamp((c.g - max(c.r, c.b)) * 7.0, 0.0, 1.0);
  if (grass > 0.0) {
    vec2 p = vGrassWorld.xz;
    // How much of the fine detail to draw: none where a pixel covers more than about a metre.
    float near = 1.0 - smoothstep(0.25, 1.1, length(fwidth(p)));
    vec3 g = c;
    // Broad patches: lighter and yellower here, darker and bluer there.
    float broad = grassNoise(p * 0.03) * 0.65 + grassNoise(p * 0.07 + 13.7) * 0.35;
    g *= mix(vec3(0.86, 0.92, 0.97), vec3(1.09, 1.07, 0.9), broad);
    // A sponge-dabbed mottle inside them.
    float mottle = grassNoise(p * 0.32 + 5.1);
    g *= 1.0 + (mottle - 0.5) * 0.18 * (1.0 - smoothstep(1.0, 3.0, length(fwidth(p))));
    // Brush strokes, each patch of them laid one of three ways, blending softly between patches:
    // broad ones, and fine ones close up. (Each way is a fixed turn: turning the strokes by an
    // amount that drifts across the map swept them into long arcs round the middle of town.)
    float closeUp = 1.0 - smoothstep(0.03, 0.15, length(fwidth(p)));
    float way = grassNoise(p * 0.05 + 41.0);
    vec3 ways = vec3(1.0 - smoothstep(0.3, 0.42, way), 0.0, smoothstep(0.58, 0.7, way));
    ways.y = 1.0 - ways.x - ways.z;
    float stroke = 0.0, fine = 0.0;
    for (int k = 0; k < 3; k++) {
      float share = ways[k];
      if (share <= 0.0) continue;
      float turn = 0.35 + float(k) * 1.1;
      vec2 along = vec2(cos(turn), sin(turn));
      vec2 q = vec2(dot(p, along) * 0.9, dot(p, vec2(-along.y, along.x)) * 3.2);
      stroke += share * (grassNoise(q + float(k) * 17.0) * 0.6 + grassNoise(q * 2.3 + 7.3) * 0.4);
      if (closeUp > 0.0) fine += share * grassNoise(q * 5.0 + 3.3);
      else fine += share * 0.5;
    }
    g *= 1.0 + (stroke - 0.5) * 0.26 * near;
    g *= 1.0 + (fine - 0.5) * 0.2 * closeUp;
    // Clover: little clusters of darker, bluer leaves in patches of the lawn.
    float cloverPatch = smoothstep(0.66, 0.74, grassNoise(p * 0.4 + 9.0));
    g = mix(g, g * vec3(0.94, 0.97, 0.96), cloverPatch * near);
    float clover = (grassDab(p, 0.4, 2.0, 0.18, 3.0) + grassDab(p + 0.2, 0.4, 2.0, 0.18, 5.0)) * cloverPatch * near;
    g = mix(g, g * vec3(0.8, 0.88, 0.86), min(clover, 1.0) * 0.7);
    // Tiny flowers in drifts, white daisies and yellow buttercups.
    float drift = smoothstep(0.62, 0.7, grassNoise(p * 0.18 + 27.0));
    float flower = grassDab(p, 0.45, 3.0, 0.12, 17.0) * drift * closeUp * uGrassFlowers;
    vec3 petal = grassHash(floor(p / 0.45) + 61.0) < 0.65 ? vec3(0.98, 0.97, 0.92) : vec3(0.99, 0.86, 0.3);
    g = mix(g, petal, flower);
    // Dormant grass: straw and olive in broad drifts, green holding on in patches and hollows,
    // and close up, pale straw strokes through it all. It keeps the painted light and shade.
    if (uGrassDormant > 0.0) {
      float lum = dot(g, vec3(0.299, 0.587, 0.114)) * 1.55;
      vec3 straw = vec3(0.92, 0.77, 0.47) * lum;
      vec3 olive = vec3(0.68, 0.7, 0.44) * lum;
      vec3 green = g * vec3(0.92, 0.96, 0.84);
      float dry = grassNoise(p * 0.045 + 71.0) * 0.7 + grassNoise(p * 0.21 + 3.0) * 0.3;
      vec3 dormant = mix(green, olive, smoothstep(0.3, 0.45, dry));
      dormant = mix(dormant, straw, smoothstep(0.55, 0.72, dry));
      dormant = mix(dormant, straw * 1.06, smoothstep(0.55, 0.8, stroke) * near * 0.45);
      g = mix(g, dormant, uGrassDormant);
    }
 ${wild ? WILD_GRASS : ''}
    diffuseColor.rgb = mix(c, g, grass);
  }
}`);
  });
  return (flowers, dormant = 0, season = 'summer') => {
    const { grass, blooms } = WILD[season];
    uniforms.uWildTall.value.set(grass[0]);
    uniforms.uWildShort.value.set(grass[1]);
    uniforms.uWildBlooms.value = flowers > 0 ? blooms : 0;
    uniforms.uGrassFlowers.value = flowers;
    uniforms.uGrassDormant.value = dormant;
  };
}

/**
 * Wild grass over the lawn's paint: two grasses in drifts, standing in clumps with shade between
 * them, combed by the wind, with wildflowers in spring and early summer. Its edge is ragged, and it
 * keeps the painted light and shade of the grass under it.
 */
const WILD_GRASS = `
    float wildHere = texture2D(uWildMap, (p - uWildBox.xy) / uWildBox.zw).r;
    wildHere = smoothstep(0.35, 0.6, wildHere + (grassNoise(p * 0.14 + 19.0) - 0.5) * 2.4 * wildHere * (1.0 - wildHere));
    wildShown = wildHere;
    if (wildHere > 0.0) {
      float span = length(fwidth(p));
      float light = clamp(dot(g, vec3(0.3, 0.59, 0.11)) / max(dot(c, vec3(0.3, 0.59, 0.11)), 0.02), 0.6, 1.4);
      float kind = grassNoise(p * 0.02 + 31.0) * 0.6 + grassNoise(p * 0.075 + 8.0) * 0.4;
      vec3 w = mix(uWildTall, uWildShort, smoothstep(0.38, 0.6, kind)) * light;
      // Clumps about a metre across, with shade between them.
      float clump = grassNoise(p * 1.1 + 2.0) * 0.6 + grassNoise(p * 2.3 + 6.0) * 0.4;
      float seen = 1.0 - smoothstep(0.5, 1.8, span);
      w *= 1.0 + ((clump - 0.5) * 0.45 - 0.16 * smoothstep(0.38, 0.22, clump)) * seen;
      // Long swathes where the south-west wind has laid it over.
      float combed = grassNoise(vec2(dot(p, vec2(0.71, -0.71)) * 0.045, dot(p, vec2(0.71, 0.71)) * 0.2));
      w *= 1.0 + (combed - 0.5) * 0.3 * (1.0 - smoothstep(2.0, 7.0, span));
      // Wildflowers in drifts: purple lupine here, yellow balsamroot there.
      float drift = smoothstep(0.56, 0.7, grassNoise(p * 0.035 + 90.0)) * uWildBlooms;
      if (drift > 0.0) {
        vec3 petal = grassNoise(p * 0.016 + 55.0) > 0.5 ? vec3(0.2, 0.13, 0.56) : vec3(0.86, 0.55, 0.03);
        float dabs = max(grassDab(p, 1.0, 1.7, 0.2, 71.0), grassDab(p + 0.5, 1.0, 1.7, 0.16, 83.0));
        // Far off, a drift is a haze of its colour.
        w = mix(w, petal, drift * mix(dabs * 0.9, 0.16, smoothstep(0.35, 1.0, span)));
      }
      g = mix(g, w, wildHere);
    }`;
