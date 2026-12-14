import * as THREE from 'three';
import { Part } from './drive/streetKit';
import { paintedFinish } from './storybook';
import type { LampPlace } from './lampPosts';

/**
 * Downtown's litter bins. A photo of the rebuilt Main Street shows a tall black bin of upright
 * slats standing at the curb right beside a lamp post. So every other lamp post has one beside it,
 * on whichever side keeps clear of the street trees, benches and bike racks. See
 * docs/decisions/0044-litter-bins.md.
 */

/** How far along the curb from the lamp post's middle a bin stands (metres). */
export const BIN_FROM_LAMP = 0.75;
/** A bin's size: this wide across and this tall. */
export const BIN_RADIUS = 0.28;
export const BIN_HEIGHT = 0.95;
/** Keep at least this far from a street tree, bench or bike rack (metres). */
export const CLEAR_OF_THINGS = 1.2;

/** Where a bin stands, and which way it turns: `heading` turns its opening (on its +z side) towards the street. */
export interface BinPlace {
  x: number;
  z: number;
  heading: number;
}

/** A bin beside every other lamp post, on the side clear of the other street things (left out if neither is). */
export function binPlaces(lamps: readonly LampPlace[], things: readonly { x: number; z: number }[]): BinPlace[] {
  const bins: BinPlace[] = [];
  lamps.forEach((lamp, i) => {
    if (i % 2 === 1) return;
    const ux = Math.cos(lamp.heading), uz = -Math.sin(lamp.heading);
    for (const side of [1, -1]) {
      const x = lamp.x + ux * BIN_FROM_LAMP * side, z = lamp.z + uz * BIN_FROM_LAMP * side;
      if (things.every((t) => Math.hypot(t.x - x, t.z - z) >= CLEAR_OF_THINGS)) {
        bins.push({ x, z, heading: lamp.heading });
        break;
      }
    }
  });
  return bins;
}

const BLACK = '#25272c';
const INSIDE = '#121315';
const SLATS = 14;

/** A bin: a ring of black upright slats between a foot band and a top band, under a domed lid with an opening at the front. */
export function binShape(): THREE.BufferGeometry {
  const part = new Part();
  const r = BIN_RADIUS;
  // The dark liner that shows between the slats, the foot band and the top band.
  part.add(new THREE.CylinderGeometry(r - 0.03, r - 0.03, 0.78, 14).translate(0, 0.45, 0), INSIDE);
  part.add(new THREE.CylinderGeometry(r + 0.01, r + 0.02, 0.08, 16).translate(0, 0.04, 0), BLACK);
  part.add(new THREE.CylinderGeometry(r + 0.02, r + 0.02, 0.07, 16).translate(0, 0.78, 0), BLACK);
  for (let k = 0; k < SLATS; k++) {
    const a = (k / SLATS) * Math.PI * 2;
    part.add(new THREE.BoxGeometry(0.075, 0.7, 0.025).rotateY(a).translate(Math.sin(a) * r, 0.43, Math.cos(a) * r), BLACK);
  }
  // The domed lid, with a dark opening facing the street.
  part.add(new THREE.SphereGeometry(r + 0.02, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1).translate(0, 0.815, 0), BLACK);
  part.add(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 10).rotateX(Math.PI / 2).scale(1.5, 1, 1).translate(0, 0.86, r - 0.02), INSIDE);
  return part.finish(BIN_HEIGHT);
}

/** Every bin, as one instanced mesh standing on the sidewalk. */
export function buildLitterBins(places: readonly BinPlace[], groundAt: (x: number, z: number) => number): THREE.InstancedMesh {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(material);
  const mesh = new THREE.InstancedMesh(binShape(), material, places.length);
  places.forEach(({ x, z, heading }, i) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(
    new THREE.Vector3(x, groundAt(x, z) + 0.015, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading),
    new THREE.Vector3(1, 1, 1),
  )));
  mesh.name = 'litter-bins';
  return mesh;
}
