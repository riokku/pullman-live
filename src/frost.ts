import type * as THREE from 'three';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';
import type { Weather } from './weather';
import { winterNoise } from './winterPaving';

/**
 * Frost (decision 0301): when it's freezing in Pullman, the grass, the fields and the roofs go white
 * with it, thicker in some places than others, until it warms up or snow covers it.
 */

/** How much frost there is now (0 to 1), shared by everything it settles on. */
export const FROST = { value: 0 };

/** It begins at freezing, and is as thick as it gets at this (°C). */
const THICKEST = -5;

/** How much frost the weather brings: none if it's above freezing or raining, or if nobody knows how cold it is. */
export function frostFor({ temperatureC, precipitation }: Pick<Weather, 'temperatureC' | 'precipitation'>): number {
  if (temperatureC === null || precipitation === 'rain') return 0;
  return Math.min(1, Math.max(0, temperatureC / THICKEST));
}

/** Lets frost settle on a material: `thick` (0 to 1) at the most, and only on what faces up if `tops`. */
export function frostOn(material: THREE.Material, thick: number, tops = false): void {
  patchShader(material, `frost-${thick}-${tops}`, (shader) => {
    Object.assign(shader.uniforms, { uFrost: FROST, uFrostSnow: SNOW_UNIFORM });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFrostWorld;')
      .replace('#include <project_vertex>', `#include <project_vertex>
vec4 frostAt = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
frostAt = instanceMatrix * frostAt;
#endif
vFrostWorld = (modelMatrix * frostAt).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uFrost;\nuniform float uFrostSnow;\nvarying vec3 vFrostWorld;\n${winterNoise('frost')}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (uFrost > 0.0 && uFrostSnow < 0.5) {
  vec2 p = vFrostWorld.xz;
  float seen = length(fwidth(p));
  ${tops ? 'float lies = step(0.5, normalize(cross(dFdx(vFrostWorld), dFdy(vFrostWorld))).y);' : 'const float lies = 1.0;'}
  // Thick in the cold hollows and thin elsewhere, and close up, a grain like sugar.
  float where = frostNoise(p * 0.03 + 13.0) * 0.6 + frostNoise(p * 0.13 + 2.0) * 0.4;
  float cover = mix(0.45, 1.0, smoothstep(0.3, 0.65, where));
  cover *= mix(1.0, 0.7 + 0.6 * frostNoise(p * 7.0), 1.0 - smoothstep(0.1, 0.5, seen));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.87, 0.92, 0.98), min(cover, 1.0) * ${thick.toFixed(2)} * uFrost * lies);
  // It glitters right by the camera.
  vec2 cell = floor(p / 0.25);
  float glint = step(0.93, frostHash(cell)) * (1.0 - smoothstep(0.03, 0.06, length(fract(p / 0.25) - 0.5))) * (1.0 - smoothstep(0.004, 0.02, seen));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.15), glint * uFrost * lies * 0.7);
}`);
  });
}
