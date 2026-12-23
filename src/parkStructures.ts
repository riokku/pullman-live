import * as THREE from 'three';
import type { FlatPoints } from './data';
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

/** A run of railing `len` long (along x) and `h` high: posts, two rails and thin bars. */
export function railing({ len = 2, h = 1.1, c = '#26282b' }: Thing): Part {
  const part = new Part(), half = len / 2, bars = Math.round(len / 0.16);
  for (const x of [-half, half]) post(part, x, 0, -0.3, h + 0.05, 0.07, c, false);
  for (const y of [0.1, h - 0.06]) part.add(box(len, 0.05, 0.05, 0, y, 0), c);
  for (let k = 1; k < bars; k++) bar(part, [-half + k * 0.16, 0.1, 0], [-half + k * 0.16, h - 0.03, 0], 0.02, c, false);
  return part;
}

/** Railings along a line, in runs short enough to follow the ground. */
export function railingsAlong(p: FlatPoints, look: Pick<Thing, 'h' | 'c'> = {}): Thing[] {
  const out: Thing[] = [];
  for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], length = Math.hypot(dx, dz), runs = Math.ceil(length / 3);
    for (let k = 0; k < runs; k++) out.push({ kind: 'railing', x: p[i] + (dx * (k + 0.5)) / runs, z: p[i + 1] + (dz * (k + 0.5)) / runs, heading: Math.atan2(-dz, dx), len: length / runs, ...look });
  }
  return out;
}

/** A sloping walkway from (x0, z0) up or down to (x1, z1), with a rail and bars each side. */
function ramp(part: Part, [x0, y0, z0]: number[], [x1, y1, z1]: number[], wide: number, floor: string, rail: string): void {
  const length = Math.hypot(x1 - x0, y1 - y0, z1 - z0), flat = Math.hypot(x1 - x0, z1 - z0), nx = (-(z1 - z0) / flat) * (wide / 2), nz = ((x1 - x0) / flat) * (wide / 2);
  part.add(new THREE.BoxGeometry(length, 0.1, wide).rotateZ(Math.asin((y1 - y0) / length)).rotateY(Math.atan2(-(z1 - z0), x1 - x0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), floor);
  for (const s of [-1, 1]) {
    const at = (t: number, up: number) => [x0 + (x1 - x0) * t + nx * s, y0 + (y1 - y0) * t + up, z0 + (z1 - z0) * t + nz * s];
    for (const up of [0.2, 0.9]) bar(part, at(0, up), at(1, up), 0.06, rail);
    const posts = Math.max(1, Math.round(flat / 1.6)), bars = Math.round(flat / 0.3);
    for (let k = 0; k <= posts; k++) { const [x, y, z] = at(k / posts, 0); post(part, x, z, 0, y + 1, 0.1, '#5a3d2c'); }
    for (let k = 1; k < bars; k++) bar(part, at(k / bars, 0.2), at(k / bars, 0.9), 0.025, rail, false);
  }
}

/** A wall panel facing +z, `wide` across, with an arched doorway or a square window cut in it. */
function cabinPanel(part: Part, x: number, y: number, z: number, wide: number, door: boolean, c: string, trim: string): void {
  const h = 1.25, s = new THREE.Shape([[-wide / 2, 0], [wide / 2, 0], [wide / 2, h], [-wide / 2, h]].map(([a, b]) => new THREE.Vector2(a, b))), hole = new THREE.Path();
  if (door) hole.moveTo(-0.32, 0.06).lineTo(0.32, 0.06).lineTo(0.32, 0.72).absarc(0, 0.72, 0.32, 0, Math.PI).lineTo(-0.32, 0.06);
  else hole.moveTo(-0.24, 0.5).lineTo(0.24, 0.5).lineTo(0.24, 0.98).lineTo(-0.24, 0.98).lineTo(-0.24, 0.5);
  s.holes.push(hole);
  part.add(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false, curveSegments: 5 }).translate(x, y, z), c);
  if (!door) { part.add(box(0.05, 0.48, 0.05, x, y + 0.5, z + 0.05), trim); part.add(box(0.48, 0.05, 0.05, x, y + 0.72, z + 0.05), trim); }
  for (const dy of [0, h - 0.08]) part.add(box(wide, 0.08, 0.14, x, y + dy, z + 0.04), trim);
}

/** Mary's Park's forest play set: little log cabins on brown posts topped with green fir trees, stone steps in front (+z), a green tube slide at the left, and a long railed ramp from the right. */
export function forestFort({ c = '#dcb983', c2 = '#5a3d2c', c3 = '#2f7d58' }: Thing): Part {
  const part = new Part(), deck = 1.15, green = '#2f6b52';
  const tree = (x: number, z: number, top: number) => {
    post(part, x, z, 0, top, 0.14, c2);
    for (const [k, r] of [[0, 0.55], [1, 0.43], [2, 0.3]]) part.add(new THREE.ConeGeometry(r, 0.72, 6).rotateY(k * 0.5 + x).translate(x, top + 0.1 + k * 0.42, z), k % 2 ? green : darker(green));
  };
  const cabins: [number, number][] = [[-2.6, 0], [-0.4, 0.3], [1.9, -0.4]];
  for (const [k, [x, z]] of cabins.entries()) {
    part.add(box(2, 0.1, 1.9, x, deck - 0.1, z), '#6d625a');
    for (const dx of [-0.95, 0.95]) for (const dz of [-0.9, 0.9]) {
      const tall = 3.1 + (((k * 5 + (dx > 0 ? 2 : 0) + (dz > 0 ? 1 : 0)) * 7) % 5) * 0.3;
      if (dz < 0 || dx * (k - 1) >= 0) tree(x + dx, z + dz, tall); else post(part, x + dx, z + dz, 0, deck + 1.3, 0.14, c2);
    }
    cabinPanel(part, x, deck, z + 0.86, 1.75, k === 1, c, c2);
    cabinPanel(part, x, deck, z - 0.94, 1.75, k === 2, c, c2);
    if (k !== 1) for (const side of [-1, 1]) part.add(new THREE.BoxGeometry(2.2, 0.08, 1.15).rotateX(side * 0.5).translate(x, deck + 1.85, z + side * 0.5), side > 0 ? '#7a4e36' : '#6b432e');
  }
  // A cabin to play in at ground level, and the stone steps.
  cabinPanel(part, 1.6, 0, 1.6, 1.5, false, c, c2);
  for (let k = 0; k < 5; k++) part.add(new THREE.DodecahedronGeometry(0.42, 0).scale(1.7, 0.55, 0.8).rotateY(k * 1.3).translate(-0.4, 0.1 + k * 0.23, 2.7 - k * 0.32), k % 2 ? '#c9cac8' : '#dcdcd8');
  // The tube slide, winding down from the left cabin.
  const winding = new THREE.CatmullRomCurve3([[-3.6, 1.6, 0], [-4.4, 1.45, 0.2], [-4.9, 1.15, 1], [-4.4, 0.85, 1.8], [-3.6, 0.6, 2], [-3.1, 0.4, 2.7]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  part.add(new THREE.TubeGeometry(winding, 18, 0.4, 8), c3);
  // The ramp: out from the right cabin, then back towards the front.
  part.add(box(1.7, 0.1, 1.6, 7.3, 0.62, 0.3), '#6d625a');
  ramp(part, [2.9, deck - 0.05, -0.4], [6.5, 0.68, -0.4], 1.3, '#6d625a', c3);
  ramp(part, [7.3, 0.66, 1.1], [7, 0.05, 5.2], 1.3, '#6d625a', c3);
  // A tunnel to crawl through beside it.
  part.add(new THREE.CylinderGeometry(0.5, 0.5, 1.7, 12, 1, true).rotateZ(Math.PI / 2).translate(4.9, 0.6, 1.4), '#c98d68');
  return part;
}

/** Mary's Park's play train, engine at the right (+x), seen from its +z side: blue engine and cab, coal car, green carriage and red caboose, joined by a railed deck behind with a ramp down. */
export function trainFort(): Part {
  const part = new Part(), black = '#26282b', blue = '#2456b0', yellow = '#ecc23a', orange = '#dd6a2c', red = '#c0303a', green = '#2c6b52', deck = 0.95;
  const wheel = (x: number, r: number, c: string) => {
    part.add(new THREE.CylinderGeometry(r, r, 0.09, 14).rotateX(Math.PI / 2).translate(x, r, 0.92), c);
    part.add(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 0.13, 8).rotateX(Math.PI / 2).translate(x, r, 0.92), '#8f979d');
  };
  /** One car's side: a panel with arched windows in frames of `trim`, over wheels. */
  const car = (x: number, wide: number, high: number, c: string, trim: string, windows: number) => {
    part.add(box(wide, high, 0.1, x, 0.42, 0.8), c);
    part.add(box(wide + 0.06, 0.2, 0.16, x, 0.52, 0.8), '#e8e6dd');
    for (let k = 0; k < windows; k++) {
      const wx = x - wide / 2 + ((k + 0.5) * wide) / windows, y = 0.42 + high - 0.72;
      part.add(box(0.36, 0.42, 0.14, wx, y, 0.8), trim);
      part.add(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10).rotateX(Math.PI / 2).translate(wx, y + 0.42, 0.8), trim);
      part.add(box(0.22, 0.34, 0.16, wx, y + 0.06, 0.8), '#3a3f44');
    }
    for (const dx of [-wide * 0.3, wide * 0.3]) wheel(x + dx, 0.27, '#5d656b');
  };
  const roofed = (x: number, wide: number, top: number, c: string, edge: string) => {
    for (const dx of [-wide / 2, wide / 2]) for (const z of [-0.8, 0.8]) post(part, x + dx, z, 0, top, 0.12, black);
    part.add(box(wide + 0.5, 0.14, 2.1, x, top, 0), edge);
    part.add(box(wide + 0.3, 0.12, 1.8, x, top + 0.14, 0), c);
  };
  // The engine: boiler, smoke stack, dome, lamp and cow-catcher.
  part.add(new THREE.CylinderGeometry(0.5, 0.5, 2, 14).rotateZ(Math.PI / 2).translate(5.1, 1.05, 0.3), blue);
  for (const x of [4.4, 5.2]) part.add(new THREE.CylinderGeometry(0.53, 0.53, 0.09, 14).rotateZ(Math.PI / 2).translate(x, 1.05, 0.3), yellow);
  part.add(new THREE.CylinderGeometry(0.44, 0.44, 0.12, 14).rotateZ(Math.PI / 2).translate(6.14, 1.05, 0.3), black);
  part.add(new THREE.CylinderGeometry(0.24, 0.13, 0.55, 10).translate(5.7, 1.75, 0.3), blue);
  part.add(new THREE.SphereGeometry(0.24, 10, 6).translate(4.8, 1.55, 0.3), yellow);
  part.add(box(2.4, 0.3, 1.2, 5.1, 0.3, 0.3), blue);
  part.add(new THREE.CylinderGeometry(0.2, 0.62, 0.5, 4).rotateY(Math.PI / 4).translate(6.35, 0.28, 0.3), '#e8e6dd');
  for (const x of [4.3, 5, 5.7]) wheel(x, 0.3, '#5d656b');
  car(2.9, 1.8, 1.7, blue, yellow, 2);
  roofed(2.9, 1.7, 2.7, yellow, orange);
  wheel(2.9, 0.52, red);
  car(0.9, 1.3, 1.15, '#8b9298', red, 0);
  part.add(box(1.4, 0.16, 0.16, 0.9, 1.5, 0.8), red);
  car(-2.2, 2.3, 1.8, green, orange, 2);
  roofed(-2.2, 2.2, 3, '#33473f', orange);
  car(-5.1, 2, 1.8, red, orange, 2);
  roofed(-5.1, 1.9, 2.9, red, '#3f4fa3');
  part.add(box(1.1, 0.42, 1.1, -5.1, 3.1, 0), '#8a3f8f');
  part.add(box(1.5, 0.12, 1.5, -5.1, 3.52, 0), red);
  // The deck behind them all, its railing and the ramp.
  part.add(box(9.8, 0.1, 1.5, -1.2, deck - 0.1, 0), '#77716a');
  for (const [x0, x1, z] of [[-6.1, -1.2, -0.75], [0.6, 3.7, -0.75], [-1, 0.2, 0.75]]) {
    for (const y of [deck + 0.15, deck + 0.95]) bar(part, [x0, y, z], [x1, y, z], 0.06, black);
    for (let x = x0; x <= x1 + 0.01; x += 0.25) bar(part, [x, deck, z], [x, deck + 0.95, z], 0.025, black, false);
  }
  ramp(part, [-0.3, deck - 0.05, -0.8], [-0.3, 0.45, -4.6], 1.4, '#77716a', black);
  ramp(part, [-0.9, 0.42, -5.3], [-5.4, 0.05, -5.3], 1.4, '#77716a', black);
  part.add(box(1.5, 0.1, 1.5, -0.3, 0.38, -5.3), '#77716a');
  return part;
}

/** A double row of swings under two long yellow sails slung between red posts, `len` along x. */
export function sailSwings({ len = 11, c = '#c8322f', c2 = '#efbf35' }: Thing): Part {
  const part = new Part(), half = len / 2, h = 2.9, bays = 3, wide = 1.7;
  for (const z of [-wide, wide]) {
    for (let k = 0; k <= bays; k++) post(part, -half + (k * len) / bays, z, -0.3, h + 0.12, 0.13, c);
    bar(part, [-half, h, z], [half, h, z], 0.1, c);
    // The sail, sagging between its posts.
    const sail = new THREE.PlaneGeometry(len, 0.95, 18, 2).rotateX(-Math.PI / 2), p = sail.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setY(i, h + 0.12 - Math.abs(Math.sin(((p.getX(i) + half) / len) * bays * Math.PI)) * 0.3 - Math.abs(p.getZ(i)) * 0.35);
    part.add(sail.translate(0, 0, z), c2);
  }
  for (const x of [-half, half]) bar(part, [x, h, -wide], [x, h, wide], 0.1, c);
  for (let k = 0; k < bays; k++) for (const z of [-wide, wide]) {
    const x = -half + ((k + 0.5) * len) / bays, high = k !== 1;
    for (const s of [-0.28, 0.28]) bar(part, [x + s, h, z], [x + s, 0.55, z], 0.03, '#5b5f63');
    // The wide seats with backs, for children who need holding in, and a plain one between them.
    part.add(box(0.6, high ? 0.12 : 0.05, high ? 0.5 : 0.2, x, 0.5, z), high ? c : IRON);
    if (high) part.add(new THREE.BoxGeometry(0.56, 0.75, 0.1).rotateX(-0.25).translate(x, 0.92, z - 0.32), c);
  }
  return part;
}

/** Five tall chimes of steel pipe standing in a curve, and a set of bars to play on striped legs. */
export function chimes(): Part {
  const part = new Part();
  for (const [k, h] of [1.7, 2, 2.5, 2.2, 1.6].entries()) {
    const a = -0.9 + k * 0.45, x = Math.sin(a) * 2.2 - 0.6, z = -Math.cos(a) * 1.6 + 0.6;
    post(part, x, z, -0.2, 0.45, 0.16, IRON);
    post(part, x, z, 0.45, h, 0.13, '#b9bfc4');
  }
  for (const x of [1.3, 2.3]) for (const z of [0.7, 1.3]) {
    post(part, x, z, -0.2, 0.35, 0.13, '#c44a44', false);
    post(part, x, z, 0.35, 0.95, 0.12, '#b9bfc4', false);
  }
  for (let k = 0; k < 7; k++) part.add(box(0.14, 0.05, 0.95 - k * 0.07, 1.26 + k * 0.18, 0.95, 1), '#aab1b7');
  return part;
}

/** The posts and sloping beams that hold Harrison Tot Lot's shade sail: four corners `len` apart, meeting at a peak. */
const SAIL = { low: 2.4, peak: 4.3 };
export function shadeFrame({ len = 6.6, c = '#d9d8d2' }: Thing): Part {
  const part = new Part(), half = len / 2;
  for (const x of [-half, half]) for (const z of [-half, half]) {
    post(part, x, z, -0.3, SAIL.low, 0.16, c);
    bar(part, [x, SAIL.low, z], [0, SAIL.peak, 0], 0.12, c);
  }
  return part;
}

/** The sail itself: red and yellow panels, their lower edges drawn up between the corners. */
export function shadeSail({ len = 6.6, c = '#d63a30', c2 = '#f0c02e' }: Thing): Part {
  const part = new Part(), half = len / 2, y = SAIL.low + 0.12, peak = SAIL.peak + 0.12;
  const corners: [number, number][] = [[-half, -half], [half, -half], [half, half], [-half, half]];
  corners.forEach(([ax, az], k) => {
    const [bx, bz] = corners[(k + 1) % 4], mx = (ax + bx) * 0.4, mz = (az + bz) * 0.4, my = y + 0.35;
    for (const [p, q, colour] of [[[ax, y, az], [mx, my, mz], c], [[mx, my, mz], [bx, y, bz], c2]] as const) {
      const panel = new THREE.BufferGeometry();
      panel.setAttribute('position', new THREE.Float32BufferAttribute([0, peak, 0, ...q, ...p], 3));
      part.add(panel, colour);
    }
  });
  return part;
}

/** Overhead bars to swing along, `len` along x, with a ladder at each end. */
export function monkeyBars({ len = 3.2, c = '#3f6fc0' }: Thing): Part {
  const part = new Part(), half = len / 2, h = 2.1;
  for (const z of [-0.45, 0.45]) {
    for (const x of [-half, half]) post(part, x, z, 0, h, 0.1, '#6f767d');
    bar(part, [-half, h, z], [half, h, z], 0.09, c);
  }
  for (let k = 0; k <= 8; k++) bar(part, [-half + (k * len) / 8, h, -0.45], [-half + (k * len) / 8, h, 0.45], 0.05, c);
  for (const x of [-half, half]) for (const y of [0.4, 0.8, 1.2]) bar(part, [x, y, -0.45], [x, y, 0.45], 0.05, c);
  return part;
}

/** Woodcraft Park's bench that swings from a frame of dark pipe. */
export function swingSeat({ c = '#6b4a34' }: Thing): Part {
  const part = new Part(), h = 1.95;
  for (const x of [-1.05, 1.05]) for (const z of [-0.6, 0.6]) bar(part, [x, -0.2, z], [x, h, 0], 0.07, IRON);
  bar(part, [-1.1, h, 0], [1.1, h, 0], 0.08, IRON);
  for (const x of [-0.72, 0.72]) for (const z of [-0.22, 0.25]) bar(part, [x, h, 0], [x, 0.5, z], 0.025, IRON);
  for (let k = 0; k < 4; k++) {
    part.add(box(1.5, 0.04, 0.1, 0, 0.46, -0.18 + k * 0.13), c);
    part.add(box(1.5, 0.1, 0.04, 0, 0.56 + k * 0.13, -0.26 - k * 0.025), c);
  }
  return part;
}

/** An open shelter on posts, `len` along x and `wide` deep: a hipped roof, or a gabled one where `text` says so; a table under it. */
export function postShelter({ len = 5, wide = 5, h = 2.4, rise = 1.3, c = '#4f8a72', c2 = '#ece9e0', c3 = '#8a7158', text }: Thing): Part {
  const part = new Part(), x1 = len / 2 + 0.45, z1 = wide / 2 + 0.45, top = h + 0.2 + rise, gabled = text?.[0] === 'gabled', ridge = gabled ? x1 : Math.max(0.35, x1 - z1);
  for (const x of len > 6.5 ? [-len / 2 + 0.3, 0, len / 2 - 0.3] : [-len / 2 + 0.3, len / 2 - 0.3]) for (const z of [-1, 1]) post(part, x, z * (wide / 2 - 0.3), -0.4, h, 0.2, c2, false);
  for (const z of [-1, 1]) part.add(box(len, 0.24, 0.14, 0, h - 0.06, z * (wide / 2 - 0.3)), c2);
  for (const x of [-1, 1]) part.add(box(0.14, 0.24, wide - 0.4, x * (len / 2 - 0.3), h - 0.06, 0), c2);
  const face = (points: number[], colour: string) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); part.add(g, colour); };
  const y = h + 0.2, ribs = Math.round((x1 * 2) / 0.6);
  for (const s of [-1, 1]) {
    // Each long slope in ribbed strips: where the hip cuts them, their tops follow it down.
    for (let k = 0; k < ribs; k++) {
      const a = -x1 + (k * 2 * x1) / ribs, b = a + (2 * x1) / ribs, up = (x: number) => (Math.abs(x) <= ridge ? 1 : (x1 - Math.abs(x)) / (x1 - ridge));
      const [ta, tb] = [up(a), up(b)], q = [[a, y, s * z1], [b, y, s * z1], [b, y + rise * tb, s * z1 * (1 - tb)], [a, y + rise * ta, s * z1 * (1 - ta)]];
      face((s > 0 ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[2], q[1], q[0], q[3], q[2], q[0]]).flat(), k % 2 ? c : darker(c));
    }
    face(s > 0 ? [x1, y, z1, x1, y, -z1, ridge, top, 0] : [-x1, y, -z1, -x1, y, z1, -ridge, top, 0], gabled ? c2 : darker(c));
    part.add(box(2 * x1, 0.18, 0.08, 0, y - 0.16, s * z1), c2);
    part.add(box(0.08, 0.18, 2 * z1, s * x1, y - 0.16, 0), c2);
  }
  for (const x of len > 6.5 ? [-1.8, 1.8] : [0]) pavilionTable(part, x, 0, c3);
  return part;
}

const SKATE = '#d6d1c5';

/** A skate park's quarter pipe, `len` along x: a deck `h` up at the back with rails round it, curving down to the floor in front (+z). */
export function skateRamp({ len = 9, h = 1.2, c = SKATE }: Thing): Part {
  const part = new Part(), run = 2.2, deck = 1.7, side = new THREE.Shape();
  side.moveTo(-deck, -0.4).lineTo(-deck, h).lineTo(0, h);
  for (let k = 1; k <= 8; k++) { const a = (k / 8) * (Math.PI / 2); side.lineTo(run * Math.sin(a) * 0.98, h * (1 - Math.sin(a) ** 1.3) + 0.02); }
  side.lineTo(run, -0.4);
  // The outline is drawn front to back; extruded, it runs along x.
  part.add(new THREE.ExtrudeGeometry(side, { depth: len, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(len / 2, 0, 0), c);
  part.add(new THREE.CylinderGeometry(0.035, 0.035, len, 6).rotateZ(Math.PI / 2).translate(0, h + 0.02, 0), '#8f979d');
  const rail = (a: number[], b: number[]) => {
    for (const up of [0.5, 1]) bar(part, [a[0], h + up, a[1]], [b[0], h + up, b[1]], 0.05, IRON);
    const posts = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.6));
    for (let k = 0; k <= posts; k++) { const x = a[0] + ((b[0] - a[0]) * k) / posts, z = a[1] + ((b[1] - a[1]) * k) / posts; bar(part, [x, h, z], [x, h + 1, z], 0.05, IRON); }
  };
  rail([-len / 2 + 0.08, -deck + 0.08], [len / 2 - 0.08, -deck + 0.08]);
  for (const x of [-1, 1]) rail([x * (len / 2 - 0.08), -deck + 0.08], [x * (len / 2 - 0.08), -0.1]);
  return part;
}

/** A block to skate over, `len` along x: a slope up each end to a flat top, with a steel-edged ledge and a rail on it. */
export function skateBox({ len = 7, wide = 3, h = 0.6, c = SKATE }: Thing): Part {
  const part = new Part(), half = len / 2, flat = half * 0.4, side = new THREE.Shape();
  side.moveTo(-half, -0.3).lineTo(-half, 0.02).lineTo(-flat, h).lineTo(flat, h).lineTo(half, 0.02).lineTo(half, -0.3);
  part.add(new THREE.ExtrudeGeometry(side, { depth: wide, bevelEnabled: false }).translate(0, 0, -wide / 2), c);
  part.add(box(len * 0.55, h + 0.32, 0.45, 0, 0, wide / 2 - 0.2), darker(c));
  part.add(box(len * 0.55, 0.05, 0.06, 0, h + 0.29, wide / 2 + 0.02), '#8f979d');
  for (const x of [-flat, flat]) post(part, x, -wide / 4, h, h + 0.42, 0.06, '#6f767d');
  bar(part, [-flat - 0.4, h + 0.42, -wide / 4], [flat + 0.4, h + 0.42, -wide / 4], 0.06, '#6f767d');
  return part;
}

/** Petry Natural Area's marker: a pillar of squared stone with a plaque and a pointed cap, on a boulder, beside its cedar bench. */
export function stoneMarker(): Part {
  const part = new Part(), stone = ['#8f8a80', '#a39d92', '#7f7b73'];
  part.add(new THREE.DodecahedronGeometry(0.62, 0).scale(1.15, 0.6, 0.85).translate(0, 0.2, 0), '#857f76');
  for (let k = 0; k < 5; k++) part.add(box(0.44 - (k % 2) * 0.03, 0.21, 0.42 - ((k + 1) % 2) * 0.03, 0, 0.45 + k * 0.21, 0), stone[k % 3]);
  part.add(box(0.26, 0.17, 0.03, 0, 1.24, 0.21), '#e4e0d6');
  part.add(new THREE.ConeGeometry(0.36, 0.2, 4).rotateY(Math.PI / 4).translate(0, 1.6, 0), '#b5afa3');
  for (let k = 0; k < 4; k++) {
    part.add(box(1.8, 0.05, 0.11, 1.75, 0.44, -0.05 + k * 0.13), '#a4553a');
    if (k < 3) part.add(box(1.8, 0.12, 0.05, 1.75, 0.56 + k * 0.15, -0.14 - k * 0.03), '#a4553a');
  }
  for (const x of [1.05, 2.45]) part.add(box(0.08, 0.5, 0.45, x, -0.06, 0.12), IRON);
  return part;
}

/** A black eight-cornered picnic table with four short seats, on one red post. */
export function cornerTable(): Part {
  const part = new Part(), black = '#2b2d31';
  post(part, 0, 0, -0.2, 0.7, 0.2, '#8f3a2c');
  part.add(new THREE.CylinderGeometry(0.72, 0.72, 0.07, 8).rotateY(Math.PI / 8).translate(0, 0.74, 0), black);
  for (let k = 0; k < 4; k++) {
    part.add(box(0.95, 0.06, 0.28, 0, 0.45, 1).rotateY((k * Math.PI) / 2), black);
    const a = (k * Math.PI) / 2;
    bar(part, [0, 0.35, 0], [Math.sin(a), 0.43, Math.cos(a)], 0.07, black);
  }
  return part;
}
