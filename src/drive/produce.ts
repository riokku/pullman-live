import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seededRandom } from '../random';
import { block, painted } from './furniture';
import type { Pile } from './truckLoad';

/**
 * The farm's load for the market (see `errands.ts`): a stack of wooden crates, each heaped with
 * something different, and the eggs on top. Bigger than life, so you can count them from behind.
 * Each one's foot is at 0.
 */

const WIDE = 1.15, LONG = 0.82, HIGH = 0.3;
const WOOD = ['#c99a5b', '#d8ad6c'];

/** A slatted crate, with its name's colour on a label at the back. */
function crate(label: string, high = HIGH): THREE.BufferGeometry[] {
  const parts = [painted(block(WIDE - 0.06, 0.05, LONG - 0.06, 0, 0.045, 0, 0.01), '#8a6237', high)];
  for (let i = 0; i < 3; i++) {
    const y = 0.06 + (i * (high - 0.1)) / 2, wood = WOOD[i % 2];
    for (const side of [-1, 1]) {
      parts.push(painted(block(WIDE, 0.075, 0.035, 0, y, side * (LONG / 2 - 0.02), 0.012), wood, high));
      parts.push(painted(block(0.035, 0.075, LONG, side * (WIDE / 2 - 0.02), y, 0, 0.012), wood, high));
    }
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push(painted(block(0.07, high, 0.07, x * (WIDE / 2 - 0.055), high / 2, z * (LONG / 2 - 0.055), 0.012), '#b28348', high));
  parts.push(painted(block(0.42, 0.17, 0.02, 0, high * 0.52, -LONG / 2 - 0.005, 0.006), label, high));
  return parts;
}

/** Heaps `shape` up in a crate, `across` by `along`, in these colours, higher in the middle. */
function heap(shape: () => THREE.BufferGeometry, across: number, along: number, colours: readonly string[], seed: number, lying = false): THREE.BufferGeometry[] {
  const random = seededRandom(seed), parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < along; j++) {
      const u = (i + 0.5) / across - 0.5, v = (j + 0.5) / along - 0.5, up = HIGH - 0.03 + 0.1 * (1 - 2 * Math.max(Math.abs(u), Math.abs(v)));
      const one = shape().rotateY(lying ? (random() - 0.5) * 0.5 : random() * Math.PI * 2);
      parts.push(painted(one.translate(u * (WIDE - 0.16), up + random() * 0.03, v * (LONG - 0.14)), colours[Math.floor(random() * colours.length)], HIGH + 0.2));
    }
  }
  return parts;
}

const ball = (r: number, flat = 1) => () => new THREE.SphereGeometry(r, 8, 6).scale(1, flat, 1);

function honey(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 3; j++) {
      const x = (i - 2) * 0.205, z = (j - 1) * 0.22;
      parts.push(painted(new THREE.CylinderGeometry(0.085, 0.085, 0.2, 10).translate(x, HIGH, z), '#e8961e', HIGH + 0.2));
      parts.push(painted(new THREE.CylinderGeometry(0.088, 0.088, 0.045, 10).translate(x, HIGH + 0.12, z), '#f6ecd2', HIGH + 0.2));
    }
  }
  return parts;
}

function flowers(): THREE.BufferGeometry[] {
  const random = seededRandom(46), parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 20; i++) {
    const x = ((i % 5) - 2) * 0.2 + (random() - 0.5) * 0.08, z = (Math.floor(i / 5) - 1.5) * 0.17 + (random() - 0.5) * 0.06, tall = 0.13 + random() * 0.09, colour = ['#e0567a', '#f2c33d', '#f4efe2', '#9a6cc0', '#e8743a'][(i * 2 + Math.floor(i / 5)) % 5];
    parts.push(painted(new THREE.CylinderGeometry(0.014, 0.014, tall, 5).translate(x, HIGH - 0.06 + tall / 2, z), '#4a853c', 0.7));
    parts.push(painted(new THREE.SphereGeometry(0.085, 8, 5).scale(1, 0.55, 1).translate(x, HIGH - 0.05 + tall, z), colour, 0.7));
    parts.push(painted(new THREE.SphereGeometry(0.035, 6, 4).translate(x, HIGH - 0.01 + tall, z), '#f6d873', 0.7));
  }
  return parts;
}

/** Cartons of eggs, some brown and some white. */
function eggs(): THREE.BufferGeometry[] {
  const parts = [painted(block(0.95, 0.12, 0.66, 0, 0.06, 0, 0.03), '#9fb4bd', 0.3)];
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 4; j++) parts.push(painted(new THREE.SphereGeometry(0.07, 8, 7).scale(1, 1.3, 1).translate((i - 2.5) * 0.15, 0.15, (j - 1.5) * 0.155), (i * 3 + j) % 5 < 2 ? '#d9a577' : '#fbf3e4', 0.3));
  }
  return parts;
}

const whole = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts)!;

/** Bottom first, in the order of `PRODUCE` in `errands.ts`. */
export function producePile(): Pile {
  const zucchini = () => new THREE.CapsuleGeometry(0.062, 0.3, 3, 8).rotateX(Math.PI / 2);
  const shapes = [
    [...crate('#b0814a'), ...heap(ball(0.11, 0.8), 7, 5, ['#c99e62', '#b98b52', '#d6b077'], 41)],
    [...crate('#3f7a4c'), ...heap(zucchini, 7, 2, ['#3f7d3c', '#5a9648', '#2f6a35'], 42, true)],
    [...crate('#c0473c'), ...heap(ball(0.1, 0.85), 7, 5, ['#d8402f', '#e2573a', '#c8352b'], 43)],
    [...crate('#d04a6a'), ...heap(() => new THREE.ConeGeometry(0.07, 0.13, 7).rotateX(Math.PI), 9, 6, ['#d92f3f', '#c9253a', '#e64750'], 44)],
    [...crate('#d99a2b'), ...honey()],
    [...crate('#9a6cc0'), ...flowers()],
    eggs(),
  ];
  return { foot: 0.88, pieces: shapes.map((parts, i) => ({ shape: whole(parts), tall: i === 5 ? 0.52 : HIGH + 0.06, radius: 0.34, turned: Math.sin(i * 2.3) * 0.13 })) };
}
