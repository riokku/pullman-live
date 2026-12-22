import * as THREE from 'three';
import { patchShader } from './shaderPatch';
import { SNOW_UNIFORM } from './seasons';

/**
 * Snow on the evergreens (decision 0133). While it snows, snow settles on the tops of a spruce's
 * or pine's tiers of boughs: thick toward the trunk, thinning out to the drooping tips, so each
 * tier gets a white cap with a green rim, and the undersides stay dark green. Before this the
 * whole tree just paled.
 *
 * A crown drawn with `material` needs its boughs marked with `markBoughs`.
 */
export function snowyBoughs(material: THREE.Material): void {
  patchShader(material, 'snowy-boughs', (shader) => {
    shader.uniforms.uBoughSnow = SNOW_UNIFORM;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float boughOut;\nvarying float vBoughOut;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBoughOut = boughOut;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uBoughSnow;\nvarying float vBoughOut;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (uBoughSnow > 0.5) {
  float up = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
  float lying = smoothstep(${FACING.from.toFixed(2)}, ${FACING.full.toFixed(2)}, up) * (1.0 - smoothstep(${TIPS.from.toFixed(2)}, ${TIPS.bare.toFixed(2)}, vBoughOut));
  diffuseColor.rgb = mix(diffuseColor.rgb, ${BOUGH_SNOW}, ${SNOW_COVER.toFixed(2)} * lying);
}`);
  });
}

/**
 * Snow on the bushes: a ragged cap on top of each, thinning out down its sides to green (decision 0194).
 * For a material that already has the painted finish, whose place on the map and noise it uses.
 */
export function snowyBushes(material: THREE.Material): void {
  patchShader(material, 'snowy-bushes', (shader) => {
    shader.uniforms.uBushSnow = SNOW_UNIFORM;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float uBushSnow;\nvoid main() {')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (uBushSnow > 0.5) {
  float up = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
  float ragged = storyNoise(vStoryWorld.xz * 5.0 + vStoryWorld.y * 3.0) - 0.5;
  diffuseColor.rgb = mix(diffuseColor.rgb, ${BOUGH_SNOW}, ${SNOW_COVER.toFixed(2)} * smoothstep(0.2, 0.6, up + ragged * 0.7));
}`);
  });
}

/**
 * Marks how far out along its tier each corner of an evergreen crown sits (`boughOut`): 0 at the
 * trunk, 1 at the tier's outermost tips. A tier is the crown at about that height.
 */
export function markBoughs(crown: THREE.BufferGeometry): THREE.BufferGeometry {
  if (crown.getAttribute('boughOut')) return crown;
  const p = crown.getAttribute('position');
  const band = (y: number) => Math.floor(y / BAND);
  const widest = new Map<number, number>();
  for (let i = 0; i < p.count; i++) {
    const b = band(p.getY(i)), r = Math.hypot(p.getX(i), p.getZ(i));
    widest.set(b, Math.max(widest.get(b) ?? 0, r));
  }
  const out = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const b = band(p.getY(i));
    // The tier's reach: the widest the crown gets at about this height (tips droop a little).
    const reach = Math.max(widest.get(b - 1) ?? 0, widest.get(b) ?? 0, widest.get(b + 1) ?? 0, 1e-3);
    out[i] = Math.min(1, Math.hypot(p.getX(i), p.getZ(i)) / reach);
  }
  crown.setAttribute('boughOut', new THREE.Float32BufferAttribute(out, 1));
  return crown;
}

/** How tall a slice of crown is taken as one tier, when finding how far its tips reach (model units). */
const BAND = 0.6;
/** The snow's colour: a touch blue, like the snow on the ground. */
const BOUGH_SNOW = 'vec3(0.93, 0.95, 0.99)';
/** Faces turned this far toward the sky (the cosine of their tilt) start to hold snow, and hold all they will from `full`. */
const FACING = { from: 0.08, full: 0.3 };
/** How far out along a tier the snow starts to thin, and where it's gone, leaving green tips. */
const TIPS = { from: 0.45, bare: 0.85 };
/** How white the snowiest parts go (a little green shows through). */
const SNOW_COVER = 0.92;
