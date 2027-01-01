import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintedLight } from '../vehicleKit';
import type { Pile } from './truckLoad';

/**
 * A student's furniture for move-in day (see `errands.ts`), in the storybook's warm colours: a fat
 * teal sofa across the back of the truck, and on it two boxes, a beanbag and a houseplant. Each
 * thing's foot is at 0, and it faces the way +z goes.
 */

export function painted(shape: THREE.BufferGeometry, colour: string, tall: number): THREE.BufferGeometry {
  const g = shape.index ? shape.toNonIndexed() : shape;
  const at = g.getAttribute('position'), colours = new Float32Array(at.count * 3);
  const base = new THREE.Color(colour), light = new THREE.Color();
  for (let i = 0; i < at.count; i++) base.clone().multiply(paintedLight(at.getY(i), tall, light)).toArray(colours, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return g;
}

/** A soft-edged block with its middle at (x, y, z). */
export const block = (w: number, h: number, l: number, x: number, y: number, z: number, soft = 0.08) =>
  new RoundedBoxGeometry(w, h, l, 2, Math.min(soft, h / 2, l / 2, w / 2) * 0.98).translate(x, y, z);

const SOFA_TALL = 0.95;
function sofa(): THREE.BufferGeometry {
  const cloth = '#3f8f8c', cushion = '#56a9a2', paint = (g: THREE.BufferGeometry, c: string) => painted(g, c, SOFA_TALL);
  return mergeGeometries([
    paint(block(2.3, 0.3, 0.95, 0, 0.24, 0), cloth),
    paint(block(2.3, 0.82, 0.28, 0, 0.53, -0.36, 0.12), cloth),
    ...[-1, 1].flatMap((side) => [
      paint(block(0.3, 0.58, 0.98, side * 1.04, 0.36, 0, 0.13), cloth),
      paint(block(0.86, 0.17, 0.66, side * 0.44, 0.44, 0.13), cushion),
      paint(block(0.84, 0.4, 0.2, side * 0.44, 0.7, -0.17, 0.09), cushion),
      ...[-0.36, 0.36].map((z) => paint(new THREE.CylinderGeometry(0.05, 0.035, 0.1, 8).translate(side * 1, 0.05, z), '#5a3a22')),
    ]),
    // One cushion that doesn't match.
    paint(block(0.4, 0.38, 0.13, 0, 0, 0, 0.06).rotateZ(0.3).translate(-0.72, 0.72, 0.02), '#e2a33b'),
  ])!;
}

function cardboardBox(w: number, h: number, l: number, colour: string): THREE.BufferGeometry {
  return mergeGeometries([
    painted(block(w, h, l, 0, h / 2, 0, 0.02), colour, h),
    // Tape over the top and down each end, and a label.
    painted(block(0.1, h + 0.012, l + 0.012, 0, h / 2, 0, 0.01), '#ecd9ac', h),
    painted(block(w * 0.32, h * 0.3, 0.02, w * 0.28, h * 0.6, l / 2 + 0.004, 0.005), '#fbf3df', h),
  ])!;
}

function beanbag(): THREE.BufferGeometry {
  const shape = new THREE.SphereGeometry(0.46, 20, 14), at = shape.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const up = at.getY(i) / 0.46;
    // Slumped: flat underneath, and drawn up to a knot on top.
    const wide = 1.12 - 0.35 * Math.max(0, up);
    at.setXYZ(i, at.getX(i) * wide, Math.max(-0.5, up) * 0.36 + 0.18, at.getZ(i) * wide);
  }
  shape.computeVertexNormals();
  return mergeGeometries([painted(shape, '#c8503c', 0.55), painted(new THREE.SphereGeometry(0.07, 10, 8).translate(0, 0.55, 0), '#a63c2d', 0.6)])!;
}

function houseplant(): THREE.BufferGeometry {
  const parts = [
    painted(new THREE.CylinderGeometry(0.2, 0.14, 0.3, 16).translate(0, 0.15, 0), '#c9683f', 0.4),
    painted(new THREE.CylinderGeometry(0.225, 0.225, 0.07, 16).translate(0, 0.3, 0), '#d97c50', 0.4),
    painted(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 16).translate(0, 0.335, 0), '#4a3323', 0.4),
  ];
  for (let i = 0; i < 11; i++) {
    const ring = i < 7 ? 0 : 1, round = (i / (ring ? 4 : 7)) * Math.PI * 2 + ring * 0.4;
    // A fat pointed leaf, arching out of the pot.
    const leaf = new THREE.SphereGeometry(1, 8, 8).scale(0.09, 0.3, 0.025).translate(0, 0.28, 0).rotateX(ring ? 0.3 : 0.85).rotateY(round).translate(0, 0.32, 0);
    parts.push(painted(leaf, i % 2 ? '#5d9a45' : '#4a853c', 0.9));
  }
  return mergeGeometries(parts)!;
}

/** Bottom first, in the order of `FURNITURE` in `errands.ts`. The sofa rides up on the sides of the bed, facing backwards. */
export function furniturePile(): Pile {
  return {
    foot: 1.2,
    pieces: [
      { shape: sofa(), tall: 0.52, radius: 0.5, turned: Math.PI },
      { shape: cardboardBox(0.8, 0.52, 0.6, '#c99a5b'), tall: 0.52, radius: 0.32, turned: Math.PI + 0.12 },
      { shape: cardboardBox(0.56, 0.4, 0.46, '#d8ad6c'), tall: 0.4, radius: 0.26, turned: Math.PI - 0.3 },
      { shape: beanbag(), tall: 0.5, radius: 0.36, turned: 0.5 },
      { shape: houseplant(), tall: 0.8, radius: 0.24, turned: 0 },
    ],
  };
}
