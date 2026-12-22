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
 * The leafy bushes go bare the same way, with a clump of stems (decision 0130).
 */
const BARE = { value: 0 };
/** Whether it's snowing on the bare trees (1) or not (0). */
const BARE_SNOW = { value: 0 };

/** How much of a bare crown is still drawn when seen from far away (0 to 1). */
const FAR_COVERAGE = 0.32;

/** A crown that changes shape in winter: its leafy shape, and its bare branches. */
interface Swap {
  mesh: THREE.InstancedMesh;
  leafy: THREE.BufferGeometry;
  bare: THREE.BufferGeometry;
}
const swaps: Swap[] = [];

/** The materials of crowns that go bare, and whether the screen can blend their haze softly (see `softHaze`). */
const crownMaterials: THREE.Material[] = [];
let blends = false;

/**
 * Whether the picture is drawn with several samples to a pixel (as nearly all screens do, to smooth
 * edges). The haze then covers only some of each pixel's samples, a soft tint (decision 0189);
 * without them it stays a stipple of whole pixels.
 */
export function softHaze(samples: number): void {
  blends = samples >= 4;
  for (const material of crownMaterials) blendHaze(material);
}

/** Lets a crown's alpha pick how many samples it covers, only while it's bare: leaves are solid, and quicker drawn so. */
function blendHaze(material: THREE.Material): void {
  const soft = blends && isBare();
  if (material.alphaToCoverage === soft) return;
  material.alphaToCoverage = soft;
  // The covered samples take the crown's colour, and the picture stays opaque itself.
  material.blending = soft ? THREE.CustomBlending : THREE.NormalBlending;
  material.blendSrc = THREE.OneFactor;
  material.blendDst = THREE.ZeroFactor;
  material.blendSrcAlpha = THREE.ZeroFactor;
  material.blendDstAlpha = THREE.OneFactor;
  material.needsUpdate = true;
}

/** Turns bare winter crowns on or off, and snow lying along their branches. */
export function setBare(bare: boolean, snow = false): void {
  BARE.value = bare ? 1 : 0;
  BARE_SNOW.value = snow ? 1 : 0;
  for (const swap of swaps) swap.mesh.geometry = bare ? swap.bare : swap.leafy;
  for (const material of crownMaterials) blendHaze(material);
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
 * are drawn solid, and the outline marked as haze (`bareHaze` 1) as a faint tint that
 * fades in with distance (a sparse stipple where the screen can't blend it). When it snows, snow lies along the tops of the branches and greys
 * the haze.
 *
 * A tree's crown is stretched to its measured spread, its trunk only to its height (`trees.ts`),
 * so the branches' thickness (marked by `bareGirth`, see `bareBranches.ts`) is sized here the
 * way the trunk's is: branches and trunk stay in proportion, and meet as one piece.
 */
export function bareCrowns(material: THREE.Material, haze: { from: number; full: number } = { from: HAZE_FROM, full: HAZE_FULL }): void {
  crownMaterials.push(material);
  blendHaze(material);
  patchShader(material, `bare-crowns-${haze.from}-${haze.full}`, (shader) => {
    shader.uniforms.uBare = BARE;
    shader.uniforms.uBareSnow = BARE_SNOW;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float bareHaze;\nattribute vec3 bareGirth;\nvarying float vBareHaze;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vBareHaze = bareHaze;
#ifdef USE_INSTANCING
{
  // As stout as the trunk: trunks are as wide as the tree is tall (at least half the model's).
  float spread = max(length(instanceMatrix[0].xyz), 1e-3);
  float stout = max(0.5, length(instanceMatrix[1].xyz));
  transformed.xz += bareGirth.xz * (stout / spread - 1.0);
}
#endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uBare;\nuniform float uBareSnow;\nvarying float vBareHaze;')
      .replace('#include <color_fragment>', `#include <color_fragment>
if (uBare > 0.5 && vBareHaze > 0.5) {
  float coverage = ${FAR_COVERAGE} * smoothstep(${haze.from.toFixed(1)}, ${haze.full.toFixed(1)}, length(vViewPosition));
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
#ifdef OPAQUE
  if (dither >= coverage) discard;
#else
  // The dither only smooths the steps between one sample covered and the next.
  diffuseColor.a = coverage + (dither - 0.5) * 0.25;
  if (diffuseColor.a < 0.05) discard;
#endif
  diffuseColor.rgb *= 0.95;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96, 0.97, 0.98), 0.45 * uBareSnow);
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (uBare > 0.5 && uBareSnow > 0.5 && vBareHaze < 0.5) {
  // Snow settles on what faces the sky.
  float up = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), smoothstep(0.1, 0.55, up));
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
