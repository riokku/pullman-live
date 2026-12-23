import type * as THREE from 'three';
import { patchShader } from './shaderPatch';

/**
 * The storybook look (decision 0010): a painted finish over the town's flat colours.
 *
 * Every surface gets soft brush strokes (long along a wall or a roof, short across it),
 * broad patches of warmer and cooler colour, a little more colour overall, and sunlit
 * tops a touch warmer, the way an illustrator paints them. The strokes fade out where a
 * pixel covers more than about a metre, so the far town stays calm instead of shimmering.
 *
 * Used on the buildings, trees, walls, bridges, bus stops and everything wandering the
 * streets. The ground, roads and water have their own painted textures and are left alone (the grass
 * is painted in `paintedGrass.ts`).
 */
export function paintedFinish(material: THREE.Material): void {
  patchShader(material, 'storybook', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStoryWorld;')
      .replace('#include <project_vertex>', `#include <project_vertex>
vec4 storyWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
storyWorld = instanceMatrix * storyWorld;
#endif
vStoryWorld = (modelMatrix * storyWorld).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vStoryWorld;
// A hash without sin(), so it stays steady on phones far from the centre of town.
float storyHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float storyNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(storyHash(i), storyHash(i + vec2(1.0, 0.0)), f.x),
             mix(storyHash(i + vec2(0.0, 1.0)), storyHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 p = vStoryWorld;
  vec3 n = normalize(cross(dFdx(p), dFdy(p)));
  // Strokes run along a roof's slope or across a wall, like a brush would.
  // On a wall they're painted from its two sides, by how far it faces each. (Measuring along the
  // wall itself won't do: n is a little rough from pixel to pixel, and hundreds of metres from the
  // middle of town that roughness spreads the strokes into rings and ripples.)
  float stroke = 0.0;
  if (abs(n.y) > 0.6) {
    vec2 strokes = p.xz * vec2(0.8, 0.3);
    stroke = storyNoise(strokes) * 0.6 + storyNoise(strokes * 2.7 + 7.1) * 0.4;
  } else {
    vec2 east = p.xy * vec2(0.3, 1.3), south = p.zy * vec2(0.3, 1.3) + 19.0;
    float facing = smoothstep(0.2, 0.8, n.x * n.x / max(n.x * n.x + n.z * n.z, 1e-6));
    stroke = mix(storyNoise(east) * 0.6 + storyNoise(east * 2.7 + 7.1) * 0.4, storyNoise(south) * 0.6 + storyNoise(south * 2.7 + 7.1) * 0.4, facing);
  }
  float storyNear = 1.0 - smoothstep(0.2, 1.2, length(fwidth(p)));
  float storyPatch = storyNoise(p.xz * 0.035 + p.y * 0.02);
  vec3 c = diffuseColor.rgb;
  c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.2);
  c *= 1.0 + (stroke - 0.5) * 0.36 * storyNear;
  c *= mix(vec3(0.95, 0.97, 1.03), vec3(1.04, 1.01, 0.95), storyPatch);
  if (n.y > 0.5) c *= vec3(1.05, 1.02, 0.95);
  diffuseColor.rgb = c;
}`);
  });
}
