import * as THREE from 'three';
import type { RGB, V3 } from './houseKit';
import { patchShader } from './shaderPatch';
import { canCoverSoftly, coverSoftly } from './softCover';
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
  coverSoftly(material, canCoverSoftly());
  paintedFinish(material);
  patchShader(material, 'railings', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aRail;\nvarying vec3 vRail;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRail = aRail;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRail;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float across = vRail.x / ${UPRIGHT_EVERY.toFixed(2)};
  // How much of an upright's spacing one pixel covers.
  float pixel = max(fwidth(across), 1e-4), offCentre = abs(fract(across) - 0.5);
  // A post at each end, and evenly between.
  float posts = vRail.z / max(1.0, floor(vRail.z / ${POST_EVERY.toFixed(1)} + 0.5));
  float toPost = abs(fract(vRail.x / posts + 0.5) - 0.5) * posts;
  float rail = abs(vRail.y - 0.12);
#ifdef OPAQUE
  // Far off the gaps close up, and the panel darkens to what the uprights and the shade between
  // them come to, so it never shimmers.
  float far = smoothstep(0.16, 0.5, pixel);
  float solid = max(step(toPost, 0.06), step(rail, 0.035));
  if (max(step(offCentre, mix(0.15, 0.5, far)), solid) < 0.5) discard;
  diffuseColor.rgb *= mix(1.0, 0.72, far * (1.0 - solid));
#else
  // How much of the pixel the uprights, posts and bottom rail cover: from afar, an even veil.
  float upright = mix(clamp((0.15 - offCentre) / pixel + 0.5, 0.0, 1.0), 0.3, smoothstep(0.5, 1.0, pixel));
  float post = clamp((0.06 - toPost) / max(fwidth(vRail.x), 1e-4) + 0.5, 0.0, 1.0);
  float foot = clamp((0.035 - rail) / max(fwidth(vRail.y), 1e-4) + 0.5, 0.0, 1.0);
  float cover = max(upright, max(post * min(1.0, 0.12 / max(fwidth(vRail.x), 1e-4)), foot * min(1.0, 0.07 / max(fwidth(vRail.y), 1e-4))));
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  diffuseColor.a = cover + (dither - 0.5) * 0.25 * step(0.01, cover) * step(cover, 0.99);
  if (diffuseColor.a < 0.05) discard;
#endif
  diffuseColor.rgb *= mix(0.86, 1.0, vRail.y);
}`);
  });
  return material;
}
