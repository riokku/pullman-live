import * as THREE from 'three';
import { Part } from './drive/streetKit';
import { bar, darker, IRON, playTower, post, slide } from './parkPieces';
import type { Thing } from './parkThings';
import { box } from './vehicleKit';

/** More of the parks' structures (see `parkThings.ts`, which lists them all): the shelters and play sets of the smaller parks. */

/** A picnic table with its seats, middle at (x, z), long way along x. */
function pavilionTable(part: Part, x: number, z: number, c: string): void {
  part.add(box(1.9, 0.07, 0.75, x, 0.74, z), c);
  for (const s of [-1, 1]) {
    part.add(box(1.9, 0.06, 0.28, x, 0.45, z + s * 0.68), c);
    bar(part, [x + s * 0.6, 0, z - 0.62], [x + s * 0.6, 0.74, z + 0.3], 0.06, IRON);
    bar(part, [x + s * 0.6, 0, z + 0.62], [x + s * 0.6, 0.74, z - 0.3], 0.06, IRON);
  }
}

/** Terre View Park's picnic shelter: a green roof shaped like a slice of a ring, falling from its narrow high front (+z) to a wide low back, on thick timber posts, with a little raised vent near the top. */
export function fanShelter({ c = '#3f7a62', c2 = '#b8895c' }: Thing): Part {
  const part = new Part(), middle = 10.8, inner = 5.6, outer = 15.6, half = 0.46, slices = 14;
  const height = (r: number) => 4.9 - ((r - inner) / (outer - inner)) * 2.3;
  const at = (r: number, a: number, down = 0): [number, number, number] => [Math.sin(a) * r, height(r) - down, middle - Math.cos(a) * r];
  const face = (corners: [number, number, number][], colour: string) => {
    const [p, q, r, s] = corners, shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute([p, q, r, p, r, s].flat(), 3));
    part.add(shape, colour);
  };
  for (let k = 0; k < slices; k++) {
    const a = -half + (k * 2 * half) / slices, b = a + (2 * half) / slices;
    face([at(outer, b), at(outer, a), at(inner, a), at(inner, b)], k % 2 ? c : darker(c));
    face([at(outer, a, 0.2), at(outer, b, 0.2), at(inner, b, 0.2), at(inner, a, 0.2)], '#a98a63');
    for (const r of [inner, outer]) face([at(r, a), at(r, b), at(r, b, 0.42), at(r, a, 0.42)], darker(c));
  }
  for (const a of [-half, half]) face([at(inner, a), at(outer, a), at(outer, a, 0.42), at(inner, a, 0.42)], darker(c));
  // Four posts across the high front, and five close together along the low back.
  for (const [r, spots] of [[6.7, [-0.36, 0.36]], [9.6, [-0.4, 0.4]], [14.6, [-0.42, -0.21, 0, 0.21, 0.42]]] as const) for (const a of spots) {
    const [x, y, z] = at(r, a, 0.15);
    post(part, x, z, -0.5, y, 0.42, c2, false);
    part.add(box(0.5, 0.45, 0.5, x, -0.25, z), '#b9b2a6');
  }
  for (const a of [-0.38, 0.38]) bar(part, at(6.7, a, 0.35), at(14.6, a, 0.35), 0.24, c2, false);
  // The vent.
  const [, top, back] = at(8, 0);
  part.add(box(1.7, 0.75, 1.5, 0, top - 0.25, back), c2);
  part.add(new THREE.BoxGeometry(2.3, 0.12, 2.2).rotateX(-0.22).translate(0, top + 0.6, back), c);
  for (const [x, z] of [[-1.4, 1.4], [1.5, 0.6], [-2.6, -2], [2.4, -2.1]]) pavilionTable(part, x, z, '#d8cba8');
  return part;
}

/** A play set in a row: three decks joined up, barred panels along the back, a hatch to crawl through, two slides out of the front (+z) and one off the end, and a bent ladder. */
export function deckFort({ c = '#dccb9d', c2 = '#2f5a48', c3 = '#a5303a' }: Thing): Part {
  const part = new Part();
  for (const [x, deck] of [[-1.6, 1.5], [0, 1.2], [1.6, 1.2]]) {
    playTower(part, x, 0, deck, c2, null);
    for (const dx of [-0.75, 0.75]) post(part, x + dx, -0.75, deck, deck + 1.35, 0.13, c2, false);
    // Panels of upright bars.
    for (const y of [deck + 0.08, deck + 0.95]) part.add(box(1.4, 0.1, 0.07, x, y, -0.75), c);
    for (let k = 0; k < 7; k++) part.add(box(0.07, 0.85, 0.05, x - 0.6 + k * 0.2, deck + 0.1, -0.75), c);
  }
  slide(part, -1.6, 0.75, 1.5, c);
  slide(part, 1.6, 0.75, 1.2, c);
  // The third slide, off the left end: a run of its own turned a quarter.
  const side = new Part();
  slide(side, 0, 0.75, 1.5, c);
  part.add(side.finish(3).rotateY(-Math.PI / 2).translate(-1.6, 0, 0), c);
  // The hatch: a tall panel with a round hole, between the slides.
  const hatch = new THREE.Shape([[-0.7, 0], [0.7, 0], [0.7, 1.1], [-0.7, 1.1]].map(([x, y]) => new THREE.Vector2(x, y)));
  hatch.holes.push(new THREE.Path().absarc(0, 0.55, 0.36, 0, Math.PI * 2));
  part.add(new THREE.ExtrudeGeometry(hatch, { depth: 0.09, bevelEnabled: false, curveSegments: 8 }).translate(0, 0.1, 0.72), c);
  for (const z of [-0.35, 0.35]) { bar(part, [3.1, 0, z], [2.9, 1.5, z], 0.07, c3); bar(part, [2.9, 1.5, z], [2.35, 2.2, z], 0.07, c3); }
  for (let k = 1; k < 6; k++) bar(part, [3.1 - k * 0.033, k * 0.25, -0.35], [3.1 - k * 0.033, k * 0.25, 0.35], 0.05, c3);
  return part;
}
