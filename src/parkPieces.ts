import * as THREE from 'three';
import type { Part } from './drive/streetKit';
import { box } from './vehicleKit';

/** The posts, bars, slides and decks the parks' structures are put together from (see `parkThings.ts` and `parkStructures.ts`). */

export const WHITE = '#f1ece0', CREAM = '#efe3c6', IRON = '#34363b', STEEL = '#a7adb2';

export const post = (part: Part, x: number, z: number, y0: number, y1: number, thick: number, c: string, round = true) => part.add(
  round ? new THREE.CylinderGeometry(thick / 2, thick / 2, y1 - y0, 8).translate(x, (y0 + y1) / 2, z) : box(thick, y1 - y0, thick, x, y0, z), c);

/** A shade darker, for every other rib or course of a roof. */
export const darker = (c: string) => new THREE.Color(c).multiplyScalar(0.92).getStyle();

/** A straight bar between two points. */
export function bar(part: Part, a: readonly number[], b: readonly number[], thick: number, c: string, round = true): void {
  const from = new THREE.Vector3(...(a as [number, number, number])), to = new THREE.Vector3(...(b as [number, number, number])), way = to.clone().sub(from);
  const shape = round ? new THREE.CylinderGeometry(thick / 2, thick / 2, way.length(), 7) : new THREE.BoxGeometry(thick, way.length(), thick);
  part.add(shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2), c);
}

/** A slide from a deck `h` high, running out to +z from (x, z). */
export function slide(part: Part, x: number, z: number, h: number, c: string): void {
  const run = h * 1.75, length = Math.hypot(run, h - 0.25), tilt = Math.atan2(h - 0.25, run);
  const piece = (w: number, t: number, dx: number, dy: number) => part.add(new THREE.BoxGeometry(w, t, length).translate(dx, dy, length / 2).rotateX(tilt).translate(x, h, z), c);
  piece(0.62, 0.05, 0, 0);
  for (const dx of [-0.31, 0.31]) piece(0.06, 0.26, dx, 0.11);
  part.add(box(0.62, 0.06, 0.55, x, 0.22, z + run + 0.2), c);
  part.add(box(0.1, 0.22, 0.1, x, 0, z + run + 0.3), c);
}

/** One of a play fort's towers: posts, a deck, and a pyramid roof (or none). */
export function playTower(part: Part, x: number, z: number, deck: number, posts: string, roof: string | null): void {
  const half = 0.75, top = deck + 1.95;
  for (const a of [-half, half]) for (const b of [-half, half]) post(part, x + a, z + b, 0, roof ? top : deck + 1, 0.13, posts, false);
  part.add(box(1.6, 0.1, 1.6, x, deck - 0.1, z), '#8d7a63');
  if (roof) part.add(new THREE.ConeGeometry(1.42, 0.95, 4).rotateY(Math.PI / 4).translate(x, top + 0.45, z), roof);
}
