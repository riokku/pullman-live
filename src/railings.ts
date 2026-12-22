import * as THREE from 'three';
import type { RGB, V3 } from './houseKit';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';

/**
 * The railings along the apartment buildings' walkways, stairs and balconies (decision 0184).
 *
 * Each stretch is one flat panel, and the graphics card cuts the gaps between its posts and
 * uprights out of it: modelled one by one there would be hundreds of thousands. The handrail along
 * the top is solid, and part of the building (houseKit.ts). The panels have a mesh of their own,
 * because a material that cuts holes is slower, and the town's walls shouldn't pay for that.
 */

/** A stretch of railing standing on a deck or along a flight of stairs: its foot from one end to the other. */
export interface Railing { from: V3; to: V3; colour: RGB }

/** How high a railing stands above its deck (metres). */
export const RAIL_HEIGHT = 0.95;
/** One upright to the next, and about how far apart the thicker posts are (metres). */
const UPRIGHT_EVERY = 0.17;
const POST_EVERY = 1.9;
/** The railings are drawn in squares of the town this big, so those out of view are skipped (metres). */
const BLOCK = 250;

export function buildRailings(railings: readonly Railing[]): THREE.Group {
  const blocks = new Map<string, Railing[]>();
  for (const railing of railings) {
    const key = `${Math.floor(railing.from[0] / BLOCK)},${Math.floor(railing.from[2] / BLOCK)}`;
    const block = blocks.get(key);
    if (block) block.push(railing);
    else blocks.set(key, [railing]);
  }
  const group = new THREE.Group(), material = railingMaterial();
  group.name = 'railings';
  for (const block of blocks.values()) {
    const mesh = new THREE.Mesh(panels(block), material);
    mesh.raycast = () => {}; // taps land on the building
    group.add(mesh);
  }
  return group;
}

function panels(railings: readonly Railing[]): THREE.BufferGeometry {
  const positions: number[] = [], normals: number[] = [], colours: number[] = [], places: number[] = [], order: number[] = [];
  for (const { from, to, colour } of railings) {
    const dx = to[0] - from[0], dz = to[2] - from[2], length = Math.hypot(dx, dz), first = positions.length / 3;
    if (length < 0.05) continue;
    for (const [end, along] of [[from, 0], [to, length]] as const) for (const up of [0, RAIL_HEIGHT]) {
      positions.push(end[0], end[1] + up, end[2]);
      normals.push(-dz / length, 0, dx / length);
      colours.push(...colour);
      places.push(along, up, length);
    }
    order.push(first, first + 2, first + 3, first, first + 3, first + 1);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  shape.setAttribute('aRail', new THREE.Float32BufferAttribute(places, 3));
  shape.setIndex(order);
  return shape;
}

function railingMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  paintedFinish(material);
  patchShader(material, 'railings', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aRail;\nvarying vec3 vRail;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRail = aRail;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRail;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  // How much of an upright's spacing one pixel covers. Far off the gaps close up, and the panel
  // darkens to what the uprights and the shade between them come to, so it never shimmers.
  float across = vRail.x / ${UPRIGHT_EVERY.toFixed(2)};
  float far = smoothstep(0.16, 0.5, fwidth(across));
  float upright = step(abs(fract(across) - 0.5), mix(0.15, 0.5, far));
  // A post at each end, and evenly between.
  float posts = vRail.z / max(1.0, floor(vRail.z / ${POST_EVERY.toFixed(1)} + 0.5));
  float toPost = abs(fract(vRail.x / posts + 0.5) - 0.5) * posts;
  float solid = max(step(toPost, 0.06), step(abs(vRail.y - 0.12), 0.035));
  if (max(upright, solid) < 0.5) discard;
  diffuseColor.rgb *= mix(1.0, 0.72, far * (1.0 - solid)) * mix(0.86, 1.0, vRail.y);
}`);
  });
  return material;
}
