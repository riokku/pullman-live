import * as THREE from 'three';
import { patchShader } from './shaderPatch';

/**
 * Bare trees in winter (decision 0022). Pullman's maples, poplars and cottonwoods drop their
 * leaves from November to March, so in winter their crowns are drawn as a see-through tangle
 * of grey-brown branches instead of solid leaves: the crown's faces keep only thin branch
 * lines that rise and spread from the middle, and further away, where the lines would be smaller than a pixel, a sparse
 * stipple that reads as the purple-grey haze bare trees make from a distance. The evergreens
 * stay as they are. Bare crowns cast no shadow; their trunks still do.
 */
const BARE = { value: 0 };

/** Turns bare winter crowns on (1) or off (0). */
export function setBare(bare: boolean): void {
  BARE.value = bare ? 1 : 0;
}

/** How much of a bare crown is still drawn when seen from far away (0 to 1). */
const FAR_COVERAGE = 0.32;

/** Lets the leafy crowns drawn with `material` go bare in winter. */
export function bareInWinter(material: THREE.Material): void {
  patchShader(material, 'bare-trees', (shader) => {
    shader.uniforms.uBare = BARE;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTwig;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTwig = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uBare;\nvarying vec3 vTwig;')
      .replace('#include <color_fragment>', `#include <color_fragment>
if (uBare > 0.5) {
  // Two fans of wavy sheets round the crown's upright middle: where they cross a face they draw
  // branches that rise and spread outward, like a bare maple's.
  vec3 p = vTwig;
  float r = length(p.xz);
  float around = atan(p.z, p.x);
  float a = abs(sin(around * 7.0 + sin(p.y * 0.9 + r * 0.7) * 1.1 + r * 0.45));
  float b = abs(sin(around * 12.0 - r * 0.8 + sin(p.y * 1.6 - r) * 1.3));
  float twig = min(a, b * 1.15);
  float line = 1.0 - smoothstep(0.04, 0.24, twig);
  // Too small to see as lines: a sparse, even stipple instead.
  float far = smoothstep(0.3, 0.75, fwidth(twig));
  float coverage = mix(line, ${FAR_COVERAGE}, far);
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (dither >= coverage) discard;
  diffuseColor.rgb *= mix(0.78, 1.0, far);
}`);
  });
}

const bareDepth = new THREE.MeshDepthMaterial();
patchShader(bareDepth, 'bare-trees-depth', (shader) => {
  shader.uniforms.uBare = BARE;
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uBare;')
    .replace('void main() {', 'void main() {\n  if (uBare > 0.5) discard;');
});

/** Shadows for leafy crowns: as usual, and none while they are bare. */
export function bareShadows(crowns: THREE.InstancedMesh): void {
  crowns.customDepthMaterial = bareDepth;
}
