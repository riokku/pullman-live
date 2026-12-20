import type * as THREE from 'three';
import { patchShader } from './shaderPatch';
import type { Season } from './seasons';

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
 * Paints the grass on the ground's material. Returns a setter for how many flowers show and how
 * dormant the grass is (each 0 to 1).
 */
export function paintGrass(material: THREE.Material): (flowers: number, dormant?: number) => void {
  const uniforms = { uGrassFlowers: { value: 1 }, uGrassDormant: { value: 0 } };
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
    diffuseColor.rgb = mix(c, g, grass);
  }
}`);
  });
  return (flowers, dormant = 0) => {
    uniforms.uGrassFlowers.value = flowers;
    uniforms.uGrassDormant.value = dormant;
  };
}
