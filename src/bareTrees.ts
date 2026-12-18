import * as THREE from 'three';
import { patchShader } from './shaderPatch';

/**
 * Bare trees in winter (decisions 0022 and 0129). Pullman's maples, poplars and cottonwoods drop
 * their leaves from November to March. In winter each leafy tree's crown is swapped for bare
 * branches built in code (`bareBranches.ts`): the trunk carrying on up into limbs, branches and
 * twigs. Far off, the leafy crown's outline stays as a faint stipple round fewer, chunkier
 * branches: the purple-grey haze bare woods make from a distance. The evergreens stay as they
 * are. Bare crowns cast no shadow far off; close up, the branches do.
 *
 * The leafy bushes still use the older look: thin branch lines drawn across the bush.
 */
const BARE = { value: 0 };

/** How much of a bare crown is still drawn when seen from far away (0 to 1). */
const FAR_COVERAGE = 0.32;

/** A crown that changes shape in winter: its leafy shape, and its bare branches. */
interface Swap {
  mesh: THREE.InstancedMesh;
  leafy: THREE.BufferGeometry;
  bare: THREE.BufferGeometry;
}
const swaps: Swap[] = [];

/** Turns bare winter crowns on (1) or off (0). */
export function setBare(bare: boolean): void {
  BARE.value = bare ? 1 : 0;
  for (const swap of swaps) swap.mesh.geometry = bare ? swap.bare : swap.leafy;
}

/** Whether the crowns are bare now. */
export function isBare(): boolean {
  return BARE.value === 1;
}

/**
 * Gives a leafy crown mesh its bare branches for winter: its geometry now is the leafy shape,
 * and it shows `bare` whenever the trees are bare. Giving the same mesh new shapes later
 * replaces (and frees) the old ones.
 */
export function bareBranchesFor(mesh: THREE.InstancedMesh, bare: THREE.BufferGeometry): void {
  forgetBare(mesh);
  swaps.push({ mesh, leafy: mesh.geometry, bare });
  if (isBare()) mesh.geometry = bare;
}

/** Stops swapping a mesh's crown, frees both its shapes, and leaves it with none of its own. */
export function forgetBare(mesh: THREE.InstancedMesh): void {
  const i = swaps.findIndex((s) => s.mesh === mesh);
  if (i < 0) return;
  const [swap] = swaps.splice(i, 1);
  swap.leafy.dispose();
  swap.bare.dispose();
}

/**
 * Bare branches far off are hidden in the haze until this far from the camera (m), and the
 * haze is at its fullest from this far on.
 */
const HAZE_FROM = 250;
const HAZE_FULL = 750;

/**
 * Lets crowns drawn with `material` go bare in winter with `bareBranchesFor`: the branches
 * are drawn solid, and the outline marked as haze (`bareHaze` 1) as a sparse stipple that
 * fades in with distance.
 */
export function bareCrowns(material: THREE.Material): void {
  patchShader(material, 'bare-crowns', (shader) => {
    shader.uniforms.uBare = BARE;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float bareHaze;\nvarying float vBareHaze;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBareHaze = bareHaze;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uBare;\nvarying float vBareHaze;')
      .replace('#include <color_fragment>', `#include <color_fragment>
if (uBare > 0.5 && vBareHaze > 0.5) {
  float coverage = ${FAR_COVERAGE} * smoothstep(${HAZE_FROM}.0, ${HAZE_FULL}.0, length(vViewPosition));
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (dither >= coverage) discard;
  diffuseColor.rgb *= 0.95;
}`);
  });
}


/** Lets the leafy bushes drawn with `material` go bare in winter: thin branch lines across each bush. */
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
