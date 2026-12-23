import * as THREE from 'three';
import { Font, type FontData } from 'three/examples/jsm/loaders/FontLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FlatPoints } from './data';
import { benchShape } from './benches';
import { Part } from './drive/streetKit';
import fontData from './fonts/dejavu-sans-bold.json';
import { snowOnTops } from './parkSurfaces';
import { tableShape } from './picnicTablesAndFirePits';
import { riderShape } from './playgrounds';
import { paintedFinish } from './storybook';
import { box } from './vehicleKit';

/**
 * The structures that make each park itself (see `parks.ts`), built in code after photos taken on
 * the ground. Each stands on the origin with its front to +z (south, before it's turned).
 */

/** A thing in a park: where it stands, and the way its front faces (radians from south towards east). */
export interface Thing {
  kind: ThingKind;
  x: number;
  z: number;
  heading?: number;
  /** Colours, where the same thing comes in more than one: what's most of it, its trim, and a play set's slides. */
  c?: string;
  c2?: string;
  c3?: string;
  /** Its length (metres), where that varies. */
  len?: number;
  /** How deep a shed is. */
  wide?: number;
  /** A building's outline on the map, its walls' height and its roof's rise. */
  ring?: FlatPoints;
  h?: number;
  rise?: number;
  text?: string[];
  /** Only put out in summer, such as the pool's umbrellas. */
  summer?: true;
}

const WHITE = '#f1ece0', CREAM = '#efe3c6', IRON = '#34363b', STEEL = '#a7adb2';

const post = (part: Part, x: number, z: number, y0: number, y1: number, thick: number, c: string, round = true) => part.add(
  round ? new THREE.CylinderGeometry(thick / 2, thick / 2, y1 - y0, 8).translate(x, (y0 + y1) / 2, z) : box(thick, y1 - y0, thick, x, y0, z), c);

/** A shade darker, for every other rib or course of a roof. */
const darker = (c: string) => new THREE.Color(c).multiplyScalar(0.92).getStyle();

/** A straight bar between two points. */
function bar(part: Part, a: readonly number[], b: readonly number[], thick: number, c: string, round = true): void {
  const from = new THREE.Vector3(...(a as [number, number, number])), to = new THREE.Vector3(...(b as [number, number, number])), way = to.clone().sub(from);
  const shape = round ? new THREE.CylinderGeometry(thick / 2, thick / 2, way.length(), 7) : new THREE.BoxGeometry(thick, way.length(), thick);
  part.add(shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2), c);
}

/** An eight-sided drum with one face towards +z. */
const drum = (r0: number, r1: number, y0: number, y1: number) => new THREE.CylinderGeometry(r1, r0, y1 - y0, 8).rotateY(Math.PI / 8).translate(0, (y0 + y1) / 2, 0);
/** The corners of that drum, going round from the +z face's left. */
const corner8 = (r: number, k: number): [number, number] => [Math.sin(Math.PI / 8 + (k * Math.PI) / 4) * r, Math.cos(Math.PI / 8 + (k * Math.PI) / 4) * r];

/** Railings between an eight-sided building's posts, all round but the open front (+z) face. */
function railings8(part: Part, r: number, y: number, high: number, c: string): void {
  for (let k = 0; k < 7; k++) {
    const [ax, az] = corner8(r, k), [bx, bz] = corner8(r, k + 1);
    for (const at of [0.12, high]) bar(part, [ax, y + at, az], [bx, y + at, bz], 0.055, c, false);
    for (let i = 1; i < 12; i++) bar(part, [ax + ((bx - ax) * i) / 12, y + 0.12, az + ((bz - az) * i) / 12], [ax + ((bx - ax) * i) / 12, y + high, az + ((bz - az) * i) / 12], 0.028, c, false);
  }
}

/** Reaney Park's bandstand of 1915: a white brick plinth, a red-edged deck, rust-red posts, thin dark railings, and a low red roof with a cream vent on top. */
function bandstand(): Part {
  const part = new Part(), deck = 1.05, eaves = 3.75, rust = '#a03f2b', red = '#b24a35';
  part.add(drum(3.85, 3.85, -0.6, deck - 0.14), WHITE);
  part.add(drum(3.93, 3.93, -0.6, 0.16), '#d8d1c2');
  for (let k = 0; k < 7; k++) {
    const [ax, az] = corner8(3.62, k), [bx, bz] = corner8(3.62, k + 1), a = Math.atan2(ax + bx, az + bz);
    part.add(box(0.5, 0.26, 0.05, 0, 0.46, 3.57).rotateY(a), IRON);
  }
  part.add(drum(4.06, 4.06, deck - 0.14, deck), '#c2492f');
  part.add(drum(3.86, 3.86, deck, deck + 0.02), '#b9b1a4');
  for (let k = 0; k < 8; k++) {
    const [x, z] = corner8(3.72, k);
    post(part, x, z, deck, eaves, 0.17, rust, false);
    post(part, x, z, eaves - 0.28, eaves - 0.16, 0.27, CREAM, false);
  }
  railings8(part, 3.72, deck, 0.95, IRON);
  part.add(drum(3.86, 3.86, eaves - 0.16, eaves + 0.1), CREAM);
  part.add(drum(4.66, 4.66, eaves, eaves + 0.2), CREAM);
  // The roof in courses of shingles, each lapping the one below.
  const courses = 9, rise = 1.45;
  for (let k = 0; k < courses; k++) {
    const r0 = 4.78 - (k * 3.7) / courses, r1 = 4.78 - ((k + 1) * 3.7) / courses - 0.02, y = eaves + 0.2 + (k * rise) / courses;
    part.add(drum(r0, r1, y - 0.035, y + rise / courses), k % 2 ? red : '#a8432f');
  }
  const top = eaves + 0.2 + rise;
  part.add(drum(0.95, 0.95, top - 0.2, top + 0.42), CREAM);
  for (let k = 0; k < 8; k++) part.add(box(0.5, 0.26, 0.03, 0, top + 0.04, 0.88).rotateY((k * Math.PI) / 4), '#8f8571');
  part.add(drum(1.15, 1.15, top + 0.42, top + 0.54), CREAM);
  // Six steps up the front, with a rail on one side.
  const steps = 6;
  for (let k = 0; k < steps; k++) part.add(box(1.7, (deck * (steps - k)) / (steps + 0) - 0.02 + 0.3, 0.3, 0, -0.3, 3.72 + k * 0.29), k % 2 ? '#cfc8ba' : '#d8d1c4');
  const foot = 3.7 + steps * 0.29;
  for (const [z, y] of [[3.8, deck], [foot - 0.1, 0]]) post(part, 0.9, z, y, y + 0.95, 0.05, IRON);
  bar(part, [0.9, deck + 0.95, 3.8], [0.9, 0.95, foot - 0.1], 0.05, IRON);
  return part;
}

/** A bell-shaped roof: its courses flare out at the eaves and sweep up to a point. */
function bellRoof(part: Part, r: number, y: number, rise: number, colours: [string, string]): void {
  const at = (t: number): [number, number] => [r * (1 - t) ** 1.55 + 0.05, y + rise * t ** 0.95];
  for (let k = 0; k < 12; k++) {
    const [r0, y0] = at(k / 12), [r1, y1] = at((k + 1) / 12);
    part.add(drum(r0 + 0.02, r1, y0 - 0.02, y1), colours[k % 2]);
  }
}

/** Lawson Gardens' gazebo: red-brown posts and railings, a flared grey-shingle roof with a finial, open towards the pool. */
function gazebo(): Part {
  const part = new Part(), wood = '#8a4a34', deck = 0.22, eaves = 2.75;
  part.add(drum(3.5, 3.5, -0.5, deck), '#cfc8ba');
  for (let k = 0; k < 8; k++) {
    const [x, z] = corner8(3.15, k), [bx, bz] = corner8(3.15, k + 1);
    post(part, x, z, deck, eaves, 0.17, wood, false);
    // Curved brackets where each post meets the beam.
    for (const [tx, tz] of [[bx, bz], corner8(3.15, k - 1)]) bar(part, [x, eaves - 0.62, z], [x + (tx - x) * 0.24, eaves - 0.05, z + (tz - z) * 0.24], 0.07, wood, false);
  }
  railings8(part, 3.15, deck, 0.9, wood);
  part.add(drum(3.3, 3.3, eaves - 0.05, eaves + 0.2), wood);
  part.add(drum(4.0, 4.0, eaves + 0.2, eaves + 0.32), '#efe8da');
  bellRoof(part, 4.0, eaves + 0.32, 2.5, ['#77787c', '#83848a']);
  part.add(new THREE.SphereGeometry(0.16, 8, 6).translate(0, eaves + 2.95, 0), wood);
  part.add(new THREE.ConeGeometry(0.07, 0.6, 6).translate(0, eaves + 3.3, 0), wood);
  // Benches along the closed sides.
  for (const k of [1, 2, 3, 4, 5]) {
    const [ax, az] = corner8(2.8, k), [bx, bz] = corner8(2.8, k + 1);
    bar(part, [ax, deck + 0.45, az], [bx, deck + 0.45, bz], 0.3, '#a0603f', false);
  }
  return part;
}

const font = new Font(fontData as unknown as FontData);

/** A line of plain letters `cap` metres tall, middle at the origin, facing +z. */
function letters(text: string, cap: number, widest: number): THREE.BufferGeometry {
  const shape = new THREE.ShapeGeometry(font.generateShapes(text, 1), 2);
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox!, size = Math.min(cap / 0.729, widest / (max.x - min.x));
  return shape.translate(-(min.x + max.x) / 2, -0.365, 0).scale(size, size, 1);
}

/** A park's name board: arched top, painted border, on two posts. */
function parkSign({ text = [''], c = WHITE, c2 = '#2f6b45', len = 2.4 }: Thing): Part {
  const part = new Part(), half = len / 2, low = 0.55, high = low + 0.35 + text.length * 0.42;
  const board = (grow: number) => {
    const s = new THREE.Shape(), w = half + grow, b = low - grow, t = high + grow;
    s.moveTo(-w, b).lineTo(w, b).lineTo(w, t).quadraticCurveTo(0, t + 0.62, -w, t).lineTo(-w, b);
    return s;
  };
  part.add(new THREE.ExtrudeGeometry(board(0.08), { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.05), c2);
  part.add(new THREE.ExtrudeGeometry(board(0), { depth: 0.14, bevelEnabled: false }).translate(0, 0, -0.07), c);
  for (const x of [-half - 0.17, half + 0.17]) {
    post(part, x, 0, -0.4, high + 0.15, 0.17, '#6b4630', false);
    part.add(new THREE.ConeGeometry(0.14, 0.14, 4).rotateY(Math.PI / 4).translate(x, high + 0.22, 0), '#6b4630');
  }
  text.forEach((line, k) => {
    const y = high - 0.02 - k * 0.42;
    for (const turn of [0, Math.PI]) part.add(letters(line, k ? 0.2 : 0.27, len - 0.3).translate(0, y, 0.075).rotateY(turn), '#26382e');
  });
  return part;
}

/** A low building from its outline: plain walls with coloured panels, and a low roof rising from wide eaves to a small flat top (flat, with no `rise`). */
function lodge({ x, z, ring = [], h = 3, rise = 0, c = '#7a7d82', c2 = '#3f6fa8' }: Thing): Part {
  const part = new Part(), pts: [number, number][] = [];
  for (let i = 0; i + 1 < ring.length; i += 2) pts.push([ring[i] - x, ring[i + 1] - z]);
  const flat = (points: [number, number][], y0: number, y1: number) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([px, pz]) => new THREE.Vector2(px, -pz))), { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0);
  part.add(flat(pts, -0.8, h), WHITE);
  part.add(flat(pts.map(([a, b]) => out(a, b, 0.04)), -0.8, 0.35), '#c9c4ba');
  const middle = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);
  function out(a: number, b: number, by: number): [number, number] { const [mx, mz] = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]), l = Math.hypot(a - mx, b - mz) || 1; return [a + ((a - mx) / l) * by, b + ((b - mz) / l) * by]; }
  // Panels along the walls: doors reaching the ground, and high strips of window between them.
  pts.forEach(([ax, az], i) => {
    const [bx, bz] = pts[(i + 1) % pts.length], length = Math.hypot(bx - ax, bz - az), count = Math.floor(length / 2.6), turn = -Math.atan2(bz - az, bx - ax);
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count, door = (k + i) % 3 === 1;
      part.add(box(door ? 1.05 : 1.5, door ? 2.1 : 0.55, 0.12, 0, door ? 0.05 : h - 1, 0).rotateY(turn).translate(ax + (bx - ax) * t, 0, az + (bz - az) * t), door ? c2 : '#4d6272');
    }
  });
  const eave = pts.map(([a, b]) => out(a, b, rise ? 1 : 0.25));
  part.add(flat(eave, h, h + 0.24), rise ? c2 : '#e9e6dd');
  if (rise) {
    // Courses of shingles from the eaves in to the ridge.
    const courses = 8, inner = 0.25;
    for (let k = 0; k < courses; k++) {
      const s0 = 1 - ((1 - inner) * k) / courses, s1 = 1 - ((1 - inner) * (k + 1)) / courses, y0 = h + 0.24 + (rise * k) / courses, y1 = h + 0.24 + (rise * (k + 1)) / courses;
      const at = (i: number, s: number): [number, number] => { const [a, b] = eave[i % eave.length]; return [middle[0] + (a - middle[0]) * s, middle[1] + (b - middle[1]) * s]; };
      const positions: number[] = [];
      for (let i = 0; i < eave.length; i++) {
        const [a, b, d, e] = [at(i, s0), at(i + 1, s0), at(i + 1, s1), at(i, s1)];
        positions.push(a[0], y0, a[1], d[0], y1, d[1], b[0], y0, b[1], a[0], y0, a[1], e[0], y1, e[1], d[0], y1, d[1]);
      }
      const course = new THREE.BufferGeometry();
      course.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      part.add(course, k % 2 ? c : new THREE.Color(c).multiplyScalar(0.92).getStyle());
      if (k === courses - 1) part.add(flat(eave.map((_, i) => at(i, s1)), y1 - 0.05, y1 + 0.02), c);
    }
  }
  return part;
}

/** Four hoops of pipe one behind another, to run through while they spray. */
function sprayHoops(): Part {
  const part = new Part();
  ['#d63a34', '#f0c02e', '#7a4aa0', '#3f9e58'].forEach((c, k) => {
    const r = 1.05 + k * 0.12, z = (k - 1.5) * 1.15;
    part.add(new THREE.TorusGeometry(r, 0.055, 7, 20, Math.PI).translate(0, r * 0.75, z), c);
    for (const x of [-r, r]) post(part, x, z, 0, r * 0.75, 0.11, c);
  });
  return part;
}

/** A tall post holding buckets that fill and tip. */
function tippingBuckets(): Part {
  const part = new Part();
  post(part, 0, 0, 0, 4.1, 0.2, '#3f9e58');
  [['#f0c02e', 0, 3.5], ['#3f9e58', 2.1, 3], ['#f0c02e', 4.2, 2.6]].forEach(([c, a, y]) => {
    const angle = a as number, high = y as number, x = Math.sin(angle) * 0.85, z = Math.cos(angle) * 0.85;
    bar(part, [0, high + 0.35, 0], [x, high + 0.35, z], 0.08, '#3f9e58');
    part.add(new THREE.CylinderGeometry(0.34, 0.22, 0.55, 12).rotateX(0.35).translate(x, high, z), c as string);
  });
  return part;
}

/** A spray post: a bent pipe with a nozzle, a ball, a ring, a mushroom or a cannon at its end. */
function sprayPost({ c = '#d63a34', c2 = '#f0c02e', text = ['ball'], h = 2.4 }: Thing): Part {
  const part = new Part(), [top] = text;
  if (top === 'ring') {
    part.add(new THREE.TorusGeometry(1, 0.07, 7, 24).translate(0, 1.15, 0), c);
    return part;
  }
  post(part, 0, 0, 0, h, 0.13, c);
  if (top === 'mushroom') part.add(new THREE.SphereGeometry(1.05, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(0, h - 0.1, 0), c2);
  else if (top === 'cannon') part.add(new THREE.CylinderGeometry(0.1, 0.16, 0.95, 10).rotateX(1.2).translate(0, h, 0.2), c2);
  else if (top === 'bend') part.add(new THREE.TorusGeometry(0.45, 0.065, 7, 12, Math.PI).rotateY(Math.PI / 2).translate(0, h, 0.45), c);
  else part.add(new THREE.SphereGeometry(0.26, 12, 8).translate(0, h, 0), c2);
  return part;
}

/** A tall white lifeguard's chair with a ladder up its front. */
function guardChair(): Part {
  const part = new Part(), seat = 1.75;
  for (const x of [-0.4, 0.4]) for (const z of [-0.45, 0.5]) bar(part, [x * 1.25, 0, z * 1.2], [x, seat, z * 0.7], 0.07, WHITE);
  for (let k = 1; k < 5; k++) bar(part, [-0.45, k * 0.35, 0.56 - k * 0.04], [0.45, k * 0.35, 0.56 - k * 0.04], 0.05, STEEL);
  part.add(box(0.85, 0.08, 0.7, 0, seat, 0), WHITE);
  part.add(box(0.85, 0.75, 0.07, 0, seat + 0.08, -0.33), '#3a78b5');
  return part;
}

/** A springboard over the water: its long white plank runs to +z, on a stand with rails. */
function divingBoard({ h = 0.7 }: Thing): Part {
  const part = new Part();
  part.add(box(0.5, 0.07, 4.6, 0, h, 1), '#e8eef0');
  part.add(box(0.7, h, 0.3, 0, 0, 0), '#b9c0c4');
  part.add(box(0.7, h, 0.3, 0, 0, -1.15), '#b9c0c4');
  for (const x of [-0.33, 0.33]) {
    for (const z of [-1.15, 0]) post(part, x, z, h, h + 0.9, 0.045, STEEL);
    bar(part, [x, h + 0.9, -1.2], [x, h + 0.9, 0.05], 0.045, STEEL);
  }
  return part;
}

/** A string of little flags across a pool, `len` long, between two poles. */
function pennants({ len = 14, c = '#2f64a8', c2 = '#f7f5ee' }: Thing): Part {
  const part = new Part(), half = len / 2, high = 2.15, count = Math.round(len / 0.55);
  const sag = (x: number) => high - 0.22 * (1 - (x / half) ** 2);
  for (const x of [-half, half]) post(part, x, 0, 0, high, 0.06, STEEL);
  for (let k = 0; k < count; k++) {
    const x0 = -half + (k * len) / count, x1 = x0 + len / count, flag = new THREE.BufferGeometry();
    bar(part, [x0, sag(x0), 0], [x1, sag(x1), 0], 0.02, '#dcd8cc');
    const a = [x0 + 0.08, sag(x0), 0.01], b = [x1 - 0.08, sag(x1), 0.01], tip = [(x0 + x1) / 2, sag(x0) - 0.36, 0.01];
    flag.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...tip, ...b, ...a, ...b, ...tip], 3));
    part.add(flag, k % 2 ? c : c2);
  }
  return part;
}

/** A round table and seats under a wide umbrella. */
function umbrellaTable({ c = '#c8332f', c2 = '#2f64a8' }: Thing): Part {
  const part = new Part();
  post(part, 0, 0, 0, 2.6, 0.06, STEEL);
  part.add(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 16).translate(0, 0.74, 0), c2);
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2, x = Math.sin(a) * 1, z = Math.cos(a) * 1;
    part.add(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 10).translate(x, 0.45, z), c2);
    bar(part, [0, 0.12, 0], [x, 0.45, z], 0.05, STEEL);
  }
  part.add(new THREE.ConeGeometry(1.45, 0.6, 8).translate(0, 2.4, 0), c);
  part.add(new THREE.CylinderGeometry(1.45, 1.47, 0.16, 8, 1, true).translate(0, 2.03, 0), c);
  return part;
}

/** One horseshoe pit's stake, leaning a little, with a low board behind. */
function stake(): Part {
  const part = new Part();
  bar(part, [0, -0.2, 0], [0, 0.38, 0.05], 0.035, IRON);
  part.add(box(1.7, 0.4, 0.09, 0, -0.1, -0.9), '#7a5a3a');
  return part;
}

/** A slide from a deck `h` high, running out to +z from (x, z). */
function slide(part: Part, x: number, z: number, h: number, c: string): void {
  const run = h * 1.75, length = Math.hypot(run, h - 0.25), tilt = Math.atan2(h - 0.25, run);
  const piece = (w: number, t: number, dx: number, dy: number) => part.add(new THREE.BoxGeometry(w, t, length).translate(dx, dy, length / 2).rotateX(tilt).translate(x, h, z), c);
  piece(0.62, 0.05, 0, 0);
  for (const dx of [-0.31, 0.31]) piece(0.06, 0.26, dx, 0.11);
  part.add(box(0.62, 0.06, 0.55, x, 0.22, z + run + 0.2), c);
  part.add(box(0.1, 0.22, 0.1, x, 0, z + run + 0.3), c);
}

/** One of a play fort's towers: posts, a deck, and a pyramid roof (or none). */
function playTower(part: Part, x: number, z: number, deck: number, posts: string, roof: string | null): void {
  const half = 0.75, top = deck + 1.95;
  for (const a of [-half, half]) for (const b of [-half, half]) post(part, x + a, z + b, 0, roof ? top : deck + 1, 0.13, posts, false);
  part.add(box(1.6, 0.1, 1.6, x, deck - 0.1, z), '#8d7a63');
  if (roof) part.add(new THREE.ConeGeometry(1.42, 0.95, 4).rotateY(Math.PI / 4).translate(x, top + 0.45, z), roof);
}

/** A big play fort: four towers in an L with roofs, panels, a bridge, a net, a ladder and slides. */
function fort({ c = '#3f8a4c', c2 = '#c9a878', c3 = c }: Thing): Part {
  const part = new Part(), towers: [number, number, number, boolean][] = [[-2.6, 0, 1.5, true], [0.4, 0, 1.2, true], [2.0, 0, 1.2, false], [2.0, -2.4, 1.6, true]];
  for (const [x, z, deck, roofed] of towers) playTower(part, x, z, deck, c2, roofed ? c : null);
  for (const [x, z, w, d, y] of [[-3.35, 0, 0.07, 1.4, 1.5], [-2.6, -0.75, 1.4, 0.07, 1.5], [0.4, -0.75, 1.4, 0.07, 1.2], [2.75, -2.4, 0.07, 1.4, 1.6], [2, -3.15, 1.4, 0.07, 1.6]]) part.add(box(w, 0.72, d, x, y + 0.02, z), c2);
  // The bridge of planks between the first two towers, with rails.
  for (let k = 0; k < 6; k++) part.add(box(0.2, 0.06, 1.1, -1.72 + k * 0.27, 1.38 - Math.sin(((k + 0.5) / 6) * Math.PI) * 0.12 - k * 0.03, 0), '#8d7a63');
  for (const z of [-0.6, 0.6]) bar(part, [-1.85, 2.3, z], [-0.35, 2.05, z], 0.06, c);
  part.add(new THREE.BoxGeometry(1.1, 0.08, 1.05).rotateX(0.42).translate(2, 1.35, -1.2), '#8d7a63');
  slide(part, -2.6, 0.75, 1.5, c3);
  slide(part, 0.4, 0.75, 1.2, c3);
  // A climber of rungs up the outside.
  for (const z of [-0.4, 0.4]) bar(part, [3.7, 0, z], [2.75, 1.2, z], 0.07, c);
  for (let k = 1; k < 5; k++) bar(part, [3.7 - k * 0.19, k * 0.24, -0.4], [3.7 - k * 0.19, k * 0.24, 0.4], 0.05, c);
  return part;
}

/** A newer climber: decks between dark posts, tall arches of pipe over them, a slide, and a ladder of loops. */
function archClimber({ c = '#4aa35a', c2 = '#a9adb0' }: Thing): Part {
  const part = new Part(), dark = '#43484d';
  for (const [x, z, deck] of [[-1.3, 0, 1.2], [1.1, -0.4, 1.6]]) {
    playTower(part, x, z, deck, dark, null);
    for (const dz of [-0.75, 0.75]) part.add(new THREE.TorusGeometry(0.75, 0.06, 6, 14, Math.PI).translate(x, deck + 1.6, z + dz), c2);
    for (const dx of [-0.75, 0.75]) for (const dz of [-0.75, 0.75]) post(part, x + dx, z + dz, deck + 1, deck + 1.6, 0.12, c2);
    part.add(box(1.35, 0.7, 0.07, x, deck, z - 0.75), c);
  }
  part.add(new THREE.BoxGeometry(1.05, 0.08, 0.95).rotateZ(0.42).translate(-0.12, 1.35, -0.2), '#8d7a63');
  slide(part, 1.1, 0.35, 1.6, c);
  // Loops to climb at the low end.
  for (const x of [-3.1, -2.6, -2.15]) part.add(new THREE.TorusGeometry(0.62, 0.05, 6, 16, Math.PI).rotateY(Math.PI / 2).scale(1, 1.1 + (x + 3.1), 1).translate(x, 0, 0), c2);
  bar(part, [-3.1, 0.68, 0], [-2.05, 1.25, 0], 0.07, c2);
  return part;
}

/** A twisting post to hang on and spin round. */
function spinner({ c = '#4aa35a' }: Thing): Part {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 14).translate(0, 0.1, 0), '#43484d');
  for (let k = 0; k < 14; k++) {
    const at = (i: number) => [Math.sin(i * 0.55) * 0.28, 0.1 + i * 0.15, Math.cos(i * 0.55) * 0.28];
    bar(part, at(k), at(k + 1), 0.08, c);
  }
  return part;
}

/** A frame of swings, its beam `len` along x: pipe A-frames at each end (and midway in a long one) and two swings to a bay. */
function pipeSwings({ len = 6, c = '#a9c79a', h = 2.9 }: Thing): Part {
  const part = new Part(), half = len / 2, bays = Math.max(1, Math.round(len / 4.5));
  bar(part, [-half - 0.1, h, 0], [half + 0.1, h, 0], 0.12, c);
  for (let k = 0; k <= bays; k++) for (const z of [-1, 1]) bar(part, [-half + (k * len) / bays, 0, z * h * 0.36], [-half + (k * len) / bays, h, 0], 0.1, c);
  for (let k = 0; k < bays * 2; k++) {
    const x = -half + ((k + 0.5) * len) / (bays * 2) + (k % 2 ? -0.12 : 0.12) * (len / bays / 4);
    for (const s of [-0.24, 0.24]) bar(part, [x + s, h, 0], [x + s, 0.5, 0], 0.025, '#5b5f63');
    part.add(box(0.5, 0.05, 0.2, x, 0.46, 0), IRON);
  }
  return part;
}

/** A disc golf basket: a pole through a tray, chains hanging from a band above. */
function discBasket(): Part {
  const part = new Part();
  post(part, 0, 0, 0, 1.75, 0.06, STEEL);
  part.add(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 16, 1, true).translate(0, 1.42, 0), '#e8c22e');
  part.add(new THREE.CylinderGeometry(0.34, 0.34, 0.02, 16).translate(0, 1.48, 0), STEEL);
  part.add(new THREE.CylinderGeometry(0.34, 0.3, 0.03, 14).translate(0, 0.64, 0), STEEL);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    bar(part, [x * 0.3, 1.4, z * 0.3], [x * 0.07, 0.75, z * 0.07], 0.018, STEEL);
    bar(part, [x * 0.33, 0.64, z * 0.33], [x * 0.34, 0.84, z * 0.34], 0.018, STEEL);
  }
  part.add(new THREE.TorusGeometry(0.34, 0.015, 4, 16).rotateX(Math.PI / 2).translate(0, 0.84, 0), STEEL);
  return part;
}

/** A small open pavilion: a pyramid roof on four posts, a notice board under it. */
function pavilion({ len = 5, c = '#3a6ea5' }: Thing): Part {
  const part = new Part(), half = len / 2 - 0.5;
  part.add(box(len - 0.4, 0.3, len - 0.4, 0, -0.2, 0), '#cfc8ba');
  for (const x of [-half, half]) for (const z of [-half, half]) post(part, x, z, 0, 2.7, 0.2, '#7a5a3a', false);
  part.add(box(len - 0.6, 0.22, len - 0.6, 0, 2.6, 0), '#8a6a48');
  for (let k = 0; k < 7; k++) {
    const r0 = (len * 0.72 * (7 - k)) / 7, r1 = (len * 0.72 * (6 - k)) / 7, y = 2.8 + k * 0.24;
    part.add(new THREE.CylinderGeometry(r1, r0, 0.27, 4).rotateY(Math.PI / 4).translate(0, y + 0.12, 0), k % 2 ? c : new THREE.Color(c).multiplyScalar(0.9).getStyle());
  }
  part.add(box(2, 1.1, 0.12, 0, 0.9, -half), '#7a5a3a');
  part.add(box(1.8, 0.92, 0.16, 0, 0.99, -half), '#e9e2cf');
  return part;
}

/** A low stone wall with a place's name on its front. */
function wallSign({ text = [''], len = 4, c = '#a89e8e' }: Thing): Part {
  const part = new Part();
  part.add(box(len, 1.35, 0.5, 0, -0.35, 0), c);
  part.add(box(len + 0.2, 0.12, 0.64, 0, 1, 0), '#d6cfc0');
  for (const x of [-len / 2, len / 2]) {
    part.add(box(0.6, 1.65, 0.7, x, -0.35, 0), '#9a9080');
    part.add(box(0.72, 0.12, 0.82, x, 1.3, 0), '#d6cfc0');
  }
  part.add(box(len - 1.1, 0.62, 0.05, 0, 0.24, 0.25), '#efe8d8');
  text.forEach((line) => part.add(letters(line, 0.32, len - 1.4).translate(0, 0.55, 0.285), '#3a3f3a'));
  return part;
}

/** A notice case on two posts under a little roof. */
function kiosk({ c = '#3a6ea5' }: Thing): Part {
  const part = new Part();
  for (const x of [-0.8, 0.8]) post(part, x, 0, -0.3, 2.3, 0.14, '#7a5a3a', false);
  part.add(box(1.5, 1.05, 0.12, 0, 0.95, 0), '#7a5a3a');
  part.add(box(1.32, 0.87, 0.15, 0, 1.04, 0), '#e9e2cf');
  for (const side of [-1, 1]) part.add(new THREE.BoxGeometry(2.2, 0.07, 0.85).rotateX(side * 0.55).translate(0, 2.42, side * 0.34), c);
  return part;
}

/** Sunnyside Park's picnic shelter: a dark green ribbed roof falling from a high zigzag front to a low dark back wall, on square tan columns set with small red tiles. */
function zigzagShelter({ len = 11 }: Thing): Part {
  const part = new Part(), half = len / 2, front = 3.1, back = -3.9, low = 2.5, green = ['#2f5a45', '#386650'];
  const folds = 2, wave = (x: number) => 3.35 + 1.05 * Math.abs((((x + half) / len) * folds) % 1 - 0.5) * 2;
  const ribs = 36;
  for (let k = 0; k < ribs; k++) {
    const x0 = -half + (k * len) / ribs, x1 = x0 + len / ribs, y0 = wave(x0), y1 = wave(k === ribs - 1 ? x1 - 1e-6 : x1);
    const top = new THREE.BufferGeometry(), t = 0.16;
    const [a, b, d, e] = [[x0, y0, front + 1], [x1, y1, front + 1], [x1, low, back], [x0, low, back]];
    const down = (p: number[]) => [p[0], p[1] - t, p[2]];
    const quad = (p: number[], q: number[], r: number[], s: number[]) => [...p, ...q, ...r, ...p, ...r, ...s];
    top.setAttribute('position', new THREE.Float32BufferAttribute([...quad(a, b, d, e), ...quad(down(b), down(a), down(e), down(d)), ...quad(down(a), down(b), b, a), ...quad(e, d, down(d), down(e))], 3));
    part.add(top, green[k % 2]);
  }
  for (const x of [-half, half]) {
    const y = wave(x > 0 ? x - 1e-6 : x), side = new THREE.BufferGeometry(), p = [[x, y, front + 1], [x, y - 0.16, front + 1], [x, low - 0.16, back], [x, low, back]];
    side.setAttribute('position', new THREE.Float32BufferAttribute((x > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).flatMap((i) => p[i]), 3));
    part.add(side, green[0]);
  }
  part.add(box(len - 0.6, low + 0.3, 0.25, 0, -0.5, back + 0.5), '#4b4038');
  for (let k = 0; k < 3; k++) {
    const x = -half + 0.7 + (k * (len - 1.4)) / 2;
    for (const z of [front - 0.2, -0.6]) {
      const top = low + ((z - back) / (front + 1 - back)) * (wave(x) - low) - 0.14;
      post(part, x, z, -0.5, top, 0.5, '#c9b08a', false);
      for (let j = 0; j < 4; j++) part.add(box(0.12, 0.12, 0.54, x + (j % 2 ? 0.1 : -0.1), 0.6 + j * 0.42, z), '#8f3b2e');
      for (let j = 0; j < 3; j++) part.add(box(0.505, 0.02, 0.505, x, 0.5 + j * 0.6, z), '#a8906c');
    }
  }
  return part;
}

/** A picnic table with a coloured top on grey pipe legs. */
function pipeTable({ c = '#a83a30' }: Thing): Part {
  const part = new Part();
  part.add(box(1.85, 0.06, 0.75, 0, 0.72, 0), c);
  for (const z of [-0.68, 0.68]) part.add(box(1.85, 0.05, 0.28, 0, 0.43, z), c);
  for (const x of [-0.6, 0.6]) {
    for (const s of [-1, 1]) bar(part, [x, 0, s * 0.62], [x, 0.7, s * 0.2], 0.06, STEEL);
    bar(part, [x, 0.4, -0.75], [x, 0.4, 0.75], 0.06, STEEL);
  }
  return part;
}

/** A low grassy island in a pond, `len` across. */
function islet({ len = 9, c = '#7f8a4a' }: Thing): Part {
  const part = new Part();
  part.add(new THREE.SphereGeometry(len / 2, 18, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.16, 0.85).translate(0, -0.1, 0), c);
  return part;
}

/** A boulder, squarish and a little sunk. */
function boulder({ x, z, len = 0.9, c = '#8d877d' }: Thing): Part {
  const part = new Part(), stone = new THREE.DodecahedronGeometry(len / 2, 1), at = stone.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const k = 1 + 0.16 * Math.sin(at.getX(i) * 9 + x) * Math.cos(at.getZ(i) * 8 + z);
    at.setXYZ(i, at.getX(i) * k * 1.2, at.getY(i) * k * 0.8 + len * 0.18, at.getZ(i) * k);
  }
  part.add(stone, c);
  return part;
}

/** A ball field's dugout: a low shed open to the field (+z) behind chain-link, its sheet-metal roof sloping to the back, a bench inside. */
function dugout({ len = 7, c = '#8d7fa0', c2 = '#b9b2a6' }: Thing): Part {
  const part = new Part(), half = len / 2;
  part.add(box(len, 0.35, 2.3, 0, -0.25, 0), '#c9c4ba');
  part.add(box(len, 2.05, 0.14, 0, 0, -1.05), c2);
  for (const x of [-half + 0.07, half - 0.07]) part.add(box(0.14, 2.05, 1.3, x, 0, -0.4), c2);
  for (let k = 0; k <= 3; k++) post(part, -half + 0.07 + (k * (len - 0.14)) / 3, 1.05, 0, 2.4, 0.08, STEEL);
  for (const y of [0.15, 1.15]) bar(part, [-half, y, 1.05], [half, y, 1.05], 0.045, STEEL);
  const ribs = Math.round(len / 0.6);
  for (let k = 0; k < ribs; k++) part.add(new THREE.BoxGeometry(len / ribs, 0.09, 2.9).rotateX(-0.13).translate(-half + ((k + 0.5) * len) / ribs, 2.3, 0), k % 2 ? c : darker(c));
  part.add(box(len - 0.8, 0.08, 0.4, 0, 0.42, -0.7), '#a88a63');
  return part;
}

/** Aluminium bleachers climbing away from the field (+z is the front), with rails round the back of taller ones. `h` is how many rows. */
function bleachers({ len = 6, h: rows = 4 }: Thing): Part {
  const part = new Part(), half = len / 2, back = -(rows - 1) * 0.7;
  for (let k = 0; k < rows; k++) {
    const y = 0.42 + k * 0.22, z = -k * 0.7;
    part.add(box(len, 0.05, 0.28, 0, y, z), '#d3d6d8');
    if (k) part.add(box(len, 0.04, 0.26, 0, y - 0.3, z + 0.32), '#b9bdc0');
  }
  for (let k = 0; k <= 3; k++) {
    const x = -half + 0.3 + (k * (len - 0.6)) / 3;
    bar(part, [x, 0.05, 0.2], [x, 0.05, back - 0.15], 0.06, STEEL);
    bar(part, [x, 0.36, 0], [x, 0.36 + (rows - 1) * 0.22, back], 0.05, STEEL);
    for (let j = 0; j < rows; j++) bar(part, [x, 0, -j * 0.7], [x, 0.4 + j * 0.22, -j * 0.7], 0.05, STEEL);
  }
  if (rows > 3) {
    const top = 0.4 + (rows - 1) * 0.22;
    for (let k = 0; k <= 3; k++) post(part, -half + (k * len) / 3, back - 0.25, 0, top + 0.95, 0.05, STEEL);
    for (const y of [top + 0.45, top + 0.95]) {
      bar(part, [-half, y, back - 0.25], [half, y, back - 0.25], 0.045, STEEL);
      for (const x of [-half, half]) bar(part, [x, y, back - 0.25], [x, y - 0.45, back + 1.1], 0.045, STEEL);
    }
  }
  return part;
}

/** A ball field's floodlights: a tall pole with two rows of lamps facing the field (+z). */
function fieldLight({ h = 17 }: Thing): Part {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.11, 0.2, h + 0.3, 8).translate(0, h / 2 - 0.3, 0), '#8a7a66');
  for (const y of [h - 0.9, h - 0.15]) {
    part.add(box(2.7, 0.1, 0.1, 0, y, 0.12), STEEL);
    for (const x of [-1.1, 0, 1.1]) part.add(new THREE.CylinderGeometry(0.34, 0.2, 0.42, 9).rotateX(Math.PI / 2 + 0.5).translate(x, y + 0.02, 0.42), '#dfe3e6');
  }
  return part;
}

/** The mesh hood leaning in over home plate from the top of a backstop `len` wide and `h` high (the field is at +z): pipes, with wires between, and boards along the foot. */
function backstopHood({ len = 6, h = 3.4 }: Thing): Part {
  const part = new Part(), half = len / 2;
  const at = (t: number, up: number) => [-half + t * len, h + 1.7 * up, 1.9 * up];
  for (let k = 0; k <= 3; k++) {
    post(part, -half + (k * len) / 3, 0, 0, h, 0.09, STEEL);
    bar(part, at(k / 3, 0), at(k / 3, 1), 0.07, STEEL);
  }
  for (const up of [0, 1]) bar(part, at(0, up), at(1, up), 0.07, STEEL);
  for (let k = 1; k < 20; k++) bar(part, at(k / 20, 0), at(k / 20, 1), 0.014, STEEL, false);
  for (let k = 1; k < 8; k++) bar(part, at(0, k / 8), at(1, k / 8), 0.014, STEEL, false);
  part.add(box(len, 0.75, 0.06, 0, 0, 0.06), '#5b5f60');
  return part;
}

/** A field's name on a navy board between two of its backstop's posts, read from either side. */
function fieldSign({ text = [''], len = 4, h = 2.8, c = '#26375f' }: Thing): Part {
  const part = new Part();
  for (const x of [-len / 2, len / 2]) post(part, x, 0, 0, h + 0.7, 0.1, STEEL);
  for (const turn of [0, Math.PI]) {
    part.add(box(len, 0.55, 0.05, 0, h, 0.03).rotateY(turn), c);
    part.add(letters(text[0], 0.27, len - 0.4).translate(0, h + 0.28, 0.075).rotateY(turn), WHITE);
  }
  return part;
}

/** A plain shed or restroom `len` long (along x) and `wide` deep, with a ribbed gable roof and doors in the front (+z). */
function gableShed({ len = 5, wide = 4, h = 2.6, rise = 1, c = '#8d7fa0', c2 = '#cfc6b4', c3 = '#7a7468' }: Thing): Part {
  const part = new Part(), half = wide / 2 + 0.35, slope = Math.atan2(rise, half), run = Math.hypot(rise, half);
  part.add(box(len, h + 0.5, wide, 0, -0.5, 0), c2);
  part.add(box(len + 0.08, 0.6, wide + 0.08, 0, -0.5, 0), '#a9a297');
  const ribs = Math.max(4, Math.round(len / 0.8)), long = len + 0.7;
  for (const side of [-1, 1]) {
    const end = new THREE.BufferGeometry(), x = (side * len) / 2;
    end.setAttribute('position', new THREE.Float32BufferAttribute([x, h, -wide / 2, x, h, wide / 2, x, h + rise, 0], 3));
    part.add(end, c2);
    for (let k = 0; k < ribs; k++) part.add(new THREE.BoxGeometry(long / ribs, 0.09, run).translate(0, 0, run / 2).rotateX(slope).rotateY(side > 0 ? 0 : Math.PI).translate(-long / 2 + ((k + 0.5) * long) / ribs, h + rise, 0), k % 2 ? c : darker(c));
  }
  const [doors, width] = len > 12 ? [[-len / 3, 0, len / 3], 2.4] : [[-len / 5, len / 5], 0.95];
  for (const x of doors) part.add(box(width, 2.05, 0.1, x, 0, wide / 2 + 0.02), c3);
  return part;
}

/** An eight-sided roof on posts, open all round. */
function canopy({ len = 6, c = '#2f5f9e', h = 2.7 }: Thing): Part {
  const part = new Part(), r = len / 2;
  for (let k = 0; k < 8; k++) { const [x, z] = corner8(r - 0.45, k); post(part, x, z, -0.2, h, 0.14, '#6f6a62', false); }
  part.add(drum(r, r, h - 0.02, h + 0.2), '#e6e1d4');
  for (let k = 0; k < 6; k++) part.add(drum((r + 0.25) * (1 - k / 6), (r + 0.25) * (1 - (k + 1) / 6), h + 0.2 + k * 0.24, h + 0.2 + (k + 1) * 0.24), k % 2 ? c : darker(c));
  return part;
}

/** A tennis or pickleball net across a court (along x). */
function courtNet({ len = 11.9 }: Thing): Part {
  const part = new Part(), half = len / 2;
  for (const x of [-half, half]) post(part, x, 0, 0, 1.08, 0.08, '#3d4a42');
  bar(part, [-half, 1, 0], [half, 1, 0], 0.07, WHITE, false);
  for (let y = 0.12; y < 0.95; y += 0.16) bar(part, [-half, y, 0], [half, y, 0], 0.014, IRON, false);
  for (let x = -half + 0.3; x < half; x += 0.3) part.add(box(0.012, 0.95, 0.012, x, 0.04, 0), IRON);
  return part;
}

/** A tall play tower with a tube of a slide winding down its front (+z), a straight slide each side, ladders and an arched top. */
function spiralTower({ c = '#56b4e0', c2 = '#5b3f86' }: Thing): Part {
  const part = new Part(), decks: [number, number][] = [[-1.55, 1.3], [0, 2], [1.55, 1.3]];
  for (const [x, deck] of decks) {
    playTower(part, x, 0, deck, c2, null);
    for (const a of [-0.75, 0.75]) for (const b of [-0.75, 0.75]) post(part, x + a, b, deck + 1, deck + 1.75, 0.13, c2, false);
    for (let k = -3; k <= 3; k++) part.add(box(0.07, 1, 0.05, x + k * 0.2, deck + 0.05, -0.75), c2);
  }
  part.add(new THREE.CylinderGeometry(0.85, 0.85, 1.6, 10, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, 3.65, 0), c);
  // The winding slide: short sloping treads round a post, one turn and a quarter.
  const steps = 20;
  post(part, 0, 1.75, 0, 2.7, 0.14, c2);
  for (let k = 0; k < steps; k++) {
    const turn = Math.PI + (k / steps) * Math.PI * 2.5, y = 2 - (1.75 * k) / steps;
    part.add(new THREE.BoxGeometry(0.85, 0.07, 0.62).rotateZ(0.12).translate(0.72, y, 0).rotateY(turn - Math.PI / 2).translate(0, 0, 1.75), c);
    part.add(new THREE.BoxGeometry(0.08, 0.38, 0.62).translate(1.14, y + 0.17, 0).rotateY(turn - Math.PI / 2).translate(0, 0, 1.75), c);
  }
  for (const side of [-1, 1]) {
    const slope = new Part();
    slide(slope, 0, 0, 1.3, c);
    part.add(slope.finish(0).rotateY((side * Math.PI) / 2).translate(side * 2.3, 0, 0), c);
    for (let k = 1; k < 6; k++) bar(part, [side * 1.2, k * 0.24, -1.35 + k * 0.1], [side * 1.9, k * 0.24, -1.35 + k * 0.1], 0.05, c2);
    for (const x of [1.2, 1.9]) bar(part, [side * x, 0, -1.45], [side * x, 2.2, -0.7], 0.06, c2);
  }
  return part;
}

/** A picnic shelter with a roof sloping down from a high front (+z), `len` along x and `wide` deep, on heavy posts over a slab, its tables under it. */
function openShelter({ len = 8, wide = 6, h = 2.3, rise = 1.3, c = '#6b5a4a', c2 = '#5a4a40', c3 = '#7b3328' }: Thing): Part {
  const part = new Part(), run = wide + 1.2, tilt = Math.atan2(rise, wide), middle = h + rise / 2 + 0.3, ribs = Math.round(len / 0.55), long = len + 1;
  part.add(box(len, 0.4, wide, 0, -0.32, 0), '#cbc4b6');
  for (let k = 0; k < ribs; k++) part.add(new THREE.BoxGeometry(long / ribs, 0.14, run / Math.cos(tilt)).rotateX(-tilt).translate(-long / 2 + ((k + 0.5) * long) / ribs, middle, 0), k % 2 ? c : darker(c));
  // A deep board all round the roof's edge.
  for (const side of [-1, 1]) {
    part.add(new THREE.BoxGeometry(0.12, 0.42, run / Math.cos(tilt)).rotateX(-tilt).translate((side * long) / 2, middle - 0.1, 0), darker(c));
    part.add(box(long, 0.42, 0.12, 0, middle - 0.3 + (side * rise * run) / wide / 2, (side * run) / 2), darker(c));
  }
  for (let k = 0; k <= 2; k++) for (const side of [-1, 1]) post(part, -len / 2 + 0.5 + (k * (len - 1)) / 2, side * (wide / 2 - 0.4), -0.4, middle + side * rise * 0.42 - 0.1, 0.32, c2);
  for (let k = 0; k < Math.floor(len / 3.4); k++) for (const z of [-wide / 4, wide / 4]) {
    const x = (k + 0.5 - Math.floor(len / 3.4) / 2) * 3.2;
    part.add(box(1.8, 0.08, 0.75, x, 0.78, z), c3);
    for (const s of [-0.68, 0.68]) part.add(box(1.8, 0.07, 0.3, x, 0.5, z + s), c3);
    for (const s of [-0.6, 0.6]) part.add(box(0.12, 0.72, 1.3, x + s, 0.08, z), darker(c3));
  }
  return part;
}

/** A small flat-roofed park building behind a deep band of wooden shingles: white walls, piers of rounded stone at its corners, and coloured doors in the front (+z). */
function shingledBlock({ len = 5.4, wide = 9, h = 2.4, c = '#7d6553', c2 = '#3f9d92' }: Thing): Part {
  const part = new Part(), band = 1.35, rows = 4;
  part.add(box(len, h + 0.6, wide, 0, -0.5, 0), WHITE);
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let k = 0; k < 7; k++) for (let j = 0; j < 2; j++) part.add(new THREE.DodecahedronGeometry(0.29, 0).scale(1, 0.72, 1).rotateY(k * 1.7 + j).translate(x * (len / 2 - 0.08 - j * 0.42), 0.12 + k * 0.38, z * (wide / 2 - 0.02)), ['#8c8880', '#a39c90', '#77746f'][(k + j) % 3]);
  for (let r = 0; r < rows; r++) {
    const out = 0.62 - r * 0.09, y = h + (r * band) / rows, high = band / rows + 0.05;
    for (const [long, deep, turn] of [[len + out * 2, wide / 2 + out, 0], [len + out * 2, wide / 2 + out, Math.PI], [wide + out * 2, len / 2 + out, Math.PI / 2], [wide + out * 2, len / 2 + out, -Math.PI / 2]]) {
      const count = Math.round(long / 0.42);
      for (let k = 0; k < count; k++) part.add(box(long / count, high - ((k * 7 + r) % 3) * 0.02, 0.09, -long / 2 + ((k + 0.5) * long) / count, y, deep).rotateY(turn), (k * 5 + r * 3) % 4 ? c : darker(c));
    }
  }
  part.add(box(len + 0.9, 0.1, wide + 0.9, 0, h - 0.04, 0), '#5a4a40');
  part.add(box(len + 0.4, 0.08, wide + 0.4, 0, h + band - 0.25, 0), '#6d665e');
  for (const x of [-0.5, 0.5]) part.add(box(0.96, 2.05, 0.1, x, 0, wide / 2 + 0.02), c2);
  return part;
}

/** A basketball hoop: a steel post leaning in over the court (+z), a white board, an orange ring and its net. */
function hoop(): Part {
  const part = new Part();
  post(part, 0, -0.9, -0.2, 2.6, 0.16, STEEL);
  bar(part, [0, 2.55, -0.9], [0, 3.35, 0], 0.13, STEEL);
  part.add(box(1.8, 1.05, 0.06, 0, 2.9, 0.04), WHITE);
  part.add(box(0.6, 0.45, 0.02, 0, 3.05, 0.08), '#c8452f');
  part.add(new THREE.TorusGeometry(0.24, 0.025, 6, 14).rotateX(Math.PI / 2).translate(0, 3.05, 0.36), '#d9662b');
  part.add(new THREE.CylinderGeometry(0.23, 0.15, 0.4, 10, 1, true).translate(0, 2.84, 0.36), '#e4e4de');
  return part;
}

/** A cone of climbing ropes round a tall pole, over a ring to stand on that turns. */
function ropeCone({ c = '#e0bd38', c2 = '#b8574c' }: Thing): Part {
  const part = new Part(), high = 4.2, r = 1.75;
  post(part, 0, 0, 0, high + 0.4, 0.17, c);
  part.add(new THREE.TorusGeometry(r, 0.1, 7, 28).rotateX(Math.PI / 2).translate(0, 0.48, 0), c);
  part.add(new THREE.RingGeometry(r - 0.45, r, 28).rotateX(-Math.PI / 2).translate(0, 0.5, 0), c2);
  part.add(new THREE.TorusGeometry(0.62, 0.06, 6, 18).rotateX(Math.PI / 2).translate(0, 2.9, 0), c);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, b = ((k + 1) / 12) * Math.PI * 2;
    bar(part, [Math.sin(a) * r, 0.5, Math.cos(a) * r], [Math.sin(a) * 0.1, high, Math.cos(a) * 0.1], 0.035, '#d8d2c4', false);
    for (const y of [1, 1.5, 2, 2.5, 3.2]) { const q = r * (1 - (y - 0.5) / (high - 0.5)); bar(part, [Math.sin(a) * q, y, Math.cos(a) * q], [Math.sin(b) * q, y, Math.cos(b) * q], 0.03, '#d8d2c4', false); }
  }
  return part;
}

/** A little train engine to climb in: a round boiler in front (+z), a cab behind. */
function playTrain({ c = '#e0b32e', c2 = '#2f62ad' }: Thing): Part {
  const part = new Part();
  part.add(box(1.1, 0.22, 3, 0, 0.4, 0), c2);
  part.add(new THREE.CylinderGeometry(0.46, 0.46, 1.6, 12).rotateX(Math.PI / 2).translate(0, 1.02, 0.65), c);
  part.add(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 12).rotateX(Math.PI / 2).translate(0, 1.02, 1.45), c2);
  part.add(new THREE.CylinderGeometry(0.16, 0.12, 0.5, 8).translate(0, 1.65, 1.05), c2);
  for (const x of [-0.5, 0.5]) for (const z of [-1.35, -0.25]) post(part, x, z, 0.6, 1.95, 0.12, c2, false);
  for (const x of [-0.52, 0.52]) part.add(box(0.07, 0.65, 1.1, x, 0.6, -0.8), c2);
  part.add(box(1.35, 0.12, 1.5, 0, 1.92, -0.8), c2);
  for (const x of [-0.6, 0.6]) for (const z of [-1, 0, 1]) part.add(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 12).rotateZ(Math.PI / 2).translate(x, 0.32, z), c);
  return part;
}

/** A roundabout: a low deck that turns, with looped rails to hold. */
function roundabout({ c = '#b8322c', c2 = '#a7adb2' }: Thing): Part {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(1.25, 1.25, 0.12, 18).translate(0, 0.3, 0), c);
  part.add(new THREE.CylinderGeometry(0.3, 0.4, 0.26, 10).translate(0, 0.13, 0), IRON);
  for (let k = 0; k < 6; k++) part.add(new THREE.TorusGeometry(0.42, 0.035, 6, 12, Math.PI).scale(1, 1.6, 1).translate(0.72, 0.36, 0).rotateY((k / 6) * Math.PI * 2), c2);
  return part;
}

const ready = (shape: () => THREE.BufferGeometry) => (t: Thing) => { void t; return shape(); };

/** How each kind is built, how tall it's painted (light at the top, cooler at the foot), and how wide it is to bump into. */
const THINGS = {
  bandstand: [bandstand, 5.5, 4.2], gazebo: [gazebo, 5.5, 3.4], parkSign: [parkSign, 2, 1], lodge: [lodge, 5, 0],
  sprayHoops: [sprayHoops, 2.2, 1.6], tippingBuckets: [tippingBuckets, 4, 0.3], sprayPost: [sprayPost, 2.5, 0.2],
  guardChair: [guardChair, 2.6, 0.6], divingBoard: [divingBoard, 1.6, 0.5], pennants: [pennants, 2.2, 0], umbrellaTable: [umbrellaTable, 2.7, 1.2],
  stake: [stake, 0.4, 0.3], fort: [fort, 4, 3.4], archClimber: [archClimber, 4, 2.4], spinner: [spinner, 2.2, 0.5], pipeSwings: [pipeSwings, 3, 1.5],
  pavilion: [pavilion, 4, 0], wallSign: [wallSign, 1.4, 1.6],
  islet: [islet, 1, 0], discBasket: [discBasket, 1.8, 0.4], kiosk: [kiosk, 2.8, 0.9], zigzagShelter: [zigzagShelter, 4.6, 0], pipeTable: [pipeTable, 0.8, 1], boulder: [boulder, 0.8, 0.4],
  dugout: [dugout, 2.6, 2.4], bleachers: [bleachers, 2, 2.2], fieldLight: [fieldLight, 0, 0.4], backstopHood: [backstopHood, 5, 0], fieldSign: [fieldSign, 0, 0],
  gableShed: [gableShed, 4, 2.6], canopy: [canopy, 4.4, 0], courtNet: [courtNet, 1, 0],
  spiralTower: [spiralTower, 4, 3], openShelter: [openShelter, 4, 0], shingledBlock: [shingledBlock, 3.8, 0], hoop: [hoop, 3.6, 0.5],
  ropeCone: [ropeCone, 4.4, 1.8], playTrain: [playTrain, 2, 1.5], roundabout: [roundabout, 1, 1.3],
  bench: [ready(benchShape), 0, 0.8], table: [ready(() => tableShape(false)), 0, 1], purpleRider: [ready(() => riderShape('#7d4fa5')), 0, 0.6],
} satisfies Record<string, [(t: Thing) => Part | THREE.BufferGeometry, number, number]>;
export type ThingKind = keyof typeof THINGS;

/** How far a thing reaches from its middle, for keeping bushes and cars out of it (0: it's a wall or a line, or can be passed through). */
export const reachOf = (t: Thing): number => THINGS[t.kind][2];

/** A thing's shape, standing on the origin. */
export function thingShape(t: Thing): THREE.BufferGeometry {
  const [build, tall] = THINGS[t.kind], made = build(t);
  return made instanceof Part ? made.finish(tall) : made;
}

/** A park's structures, as one mesh. */
export function buildThings(name: string, things: readonly Thing[], groundAt: (x: number, z: number) => number): THREE.Mesh {
  const shapes = things.map((t) => {
    const shape = thingShape(t).rotateY(t.heading ?? 0).translate(t.x, groundAt(t.x, t.z), t.z), flat = shape.index ? shape.toNonIndexed() : shape;
    for (const key of Object.keys(flat.attributes)) if (!['position', 'normal', 'color'].includes(key)) flat.deleteAttribute(key);
    return flat;
  });
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  snowOnTops(material, 'park-things-snow', 0.92);
  paintedFinish(material);
  const mesh = new THREE.Mesh(mergeGeometries(shapes), material);
  mesh.name = `park-things ${name}`;
  return mesh;
}
