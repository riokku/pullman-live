import type * as THREE from 'three';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';

/**
 * A smooth noise without sin(), shared by the snowy sidewalks and streets. `prefix` keeps the
 * names apart when two shaders' chunks meet in one material.
 */
export function winterNoise(prefix: string): string {
  return `
float ${prefix}Hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float ${prefix}Noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(${prefix}Hash(i), ${prefix}Hash(i + vec2(1.0, 0.0)), f.x),
             mix(${prefix}Hash(i + vec2(0.0, 1.0)), ${prefix}Hash(i + vec2(1.0, 1.0)), f.x), f.y);
}`;
}

/** Fresh snow, the same white as on the ground. */
export const SNOW_WHITE = 'vec3(0.93, 0.95, 0.99)';
/** Snow trodden or driven flat: a little greyer and bluer. */
export const PACKED_SNOW = 'vec3(0.8, 0.84, 0.92)';

/**
 * Snow on a shovelled surface (sidewalks, front walks, driveways, parking lots and bulb-outs),
 * decision 0135. It isn't one flat white: there are cleared stretches where the paving shows,
 * dark and damp, patches of trodden snow, and fresh snow left lying where nobody has been.
 * `amount` is how much of it is snow-covered (0 to 1): sidewalks get shovelled, lots get ploughed.
 */
export function shovelledSnow(material: THREE.Material, amount: number): void {
  patchShader(material, 'shovelled-snow', (shader) => {
    shader.uniforms.uPaveSnow = SNOW_UNIFORM;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPaveWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPaveWorld = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uPaveSnow;
varying vec2 vPaveWorld;
${winterNoise('pave')}
float pavingCover(vec2 p) {
  return paveNoise(p * 0.18) * 0.55 + paveNoise(p * 0.7 + 9.0) * 0.3 + paveNoise(p * 2.6 + 4.0) * 0.15;
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if (uPaveSnow > 0.5) {
  vec2 p = vPaveWorld;
  float near = 1.0 - smoothstep(0.05, 0.6, length(fwidth(p)));
  // Where it's been cleared, trodden, or left: broad patches, broken up close by.
  float lie = pavingCover(p);
  float covered = smoothstep(${(1 - amount).toFixed(2)} - 0.12, ${(1 - amount).toFixed(2)} + 0.12, lie);
  float fresh = smoothstep(0.62, 0.8, lie);
  vec3 damp = diffuseColor.rgb * vec3(0.72, 0.75, 0.82);
  vec3 snow = mix(${PACKED_SNOW}, ${SNOW_WHITE}, fresh);
  // Close up, crumbs of snow and grit on the cleared paving, and boot and tyre marks in the snow.
  float crumbs = step(0.93, paveHash(floor(p / 0.06))) * (1.0 - smoothstep(0.015, 0.05, length(fwidth(p))));
  damp = mix(damp, ${PACKED_SNOW}, crumbs * 0.7);
  snow *= 1.0 - 0.06 * smoothstep(0.55, 0.8, paveNoise(p * 4.0)) * near;
  diffuseColor.rgb = mix(damp, snow, covered);
}`);
  });
}
