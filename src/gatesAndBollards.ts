import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapData, MapRoadBarrier } from './data';
import { Part } from './drive/streetKit';
import { paintedFinish } from './storybook';

/**
 * The gates, bollards and other barriers OpenStreetMap marks on Pullman's roads and paths: farm
 * gates across tracks and service roads, a barrier arm, bollards, chains across tracks, a concrete
 * road barrier and a concrete block, and Martin Stadium's gates. Each stands across the road or
 * path it's on. Gates on a road stand open, swung back against its edge, so traffic and drive mode
 * can pass, and the barrier arm is up; the stadium's gates, mapped as lines across the openings
 * in its concourse, are shut. Built in code in the storybook style (decision 0031).
 * See docs/decisions/0069-gates-and-bollards.md.
 */

/** Something to bump off in drive mode (and keep bushes clear of): a circle on the ground (metres). */
export interface BarrierCircle {
  x: number;
  z: number;
  r: number;
}

const GALVANISED = '#b9c0c5';
const GALVANISED_DARK = '#8e969c';
const IRON = '#3b4046';
const SAFETY_YELLOW = '#e9b92f';
const WHITE = '#f4efe3';
const RED = '#d8402f';
const WOOD = '#8a5d3b';
const WOOD_DARK = '#6c4a30';
const CONCRETE = '#c9c4b8';
const CONCRETE_DARK = '#aaa597';
const CHAIN = '#4a4c52';

/** How far below the ground posts reach, so they stay planted where it slopes (metres). */
const SINK = 0.4;
/** A gate wider than this is two gates, one from each side (metres). */
const DOUBLE_GATE = 4.8;
/** Gates mapped as a line across an opening are shut, with a post at least this often (metres). */
const PANEL = 3;

/** A box `w` wide (x), `h` tall and `l` long (z), its bottom `y` up. */
function box(w: number, h: number, l: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(w, h, l).translate(x, y + h / 2, z);
}

/** A thin bar from (x0, y0, z0) to (x1, y1, z1), `t` thick. */
function bar(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t: number): THREE.BufferGeometry {
  const from = new THREE.Vector3(x0, y0, z0), to = new THREE.Vector3(x1, y1, z1);
  const length = from.distanceTo(to);
  const geometry = new THREE.BoxGeometry(t, length, t);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
  return geometry.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

/**
 * How high the ground is at a point of a barrier, measured from the ground at its middle, so the
 * posts of a wide gate on a slope each stand on the ground. `lx` runs across the road, `lz` along it.
 */
type Rise = (lx: number, lz: number) => number;

/** A galvanised post 1.4 m tall, with a cap. */
function gatePost(part: Part, x: number, z: number, rise: Rise): void {
  const y = rise(x, z);
  part.add(box(0.12, 1.4 + SINK, 0.12, x, y - SINK, z), GALVANISED_DARK);
  part.add(box(0.16, 0.04, 0.16, x, y + 1.4, z), GALVANISED_DARK);
}

/**
 * A galvanised farm gate `length` long, hinged at (x, z) and swung open along the road's edge
 * (running along +z, or -z when `dir` is -1): a tube frame with three rails and a diagonal brace.
 */
function openGate(part: Part, x: number, z: number, length: number, dir: number, rise: Rise): void {
  const y = rise(x, z) + 0.15;
  const z0 = z + dir * 0.1, z1 = z + dir * length;
  const height = 1.1;
  for (let i = 0; i < 5; i++) part.add(bar(x, y + (height * i) / 4, z0, x, y + (height * i) / 4, z1, i % 4 === 0 ? 0.06 : 0.04), GALVANISED);
  part.add(bar(x, y, z0, x, y + height, z0, 0.06), GALVANISED);
  part.add(bar(x, y, z1, x, y + height, z1, 0.06), GALVANISED);
  part.add(bar(x, y, z1, x, y + height, z0, 0.04), GALVANISED);
}

/** Two posts at the road's edges with the gate (or gates, on a wide road) swung open against them. */
function farmGate(part: Part, width: number, rise: Rise, circles: Array<[number, number, number]>): void {
  const edge = width / 2 + 0.12;
  const sides = width > DOUBLE_GATE ? [-1, 1] : [1];
  const leaf = width / sides.length;
  gatePost(part, edge, 0, rise);
  gatePost(part, -edge, 0, rise);
  circles.push([edge, 0, 0.15], [-edge, 0, 0.15]);
  // Both swung back the same way, as a pair of gates opens.
  for (const side of sides) {
    openGate(part, side * edge, 0, leaf, 1, rise);
    for (let s = 0.6; s < leaf; s += 0.6) circles.push([side * edge, s, 0.12]);
  }
}

/** A shut gate of dark iron railings across an opening `width` wide: posts, two rails and upright bars. */
function railingGate(part: Part, width: number, rise: Rise, circles: Array<[number, number, number]>): void {
  const panels = Math.max(1, Math.ceil(width / PANEL));
  const height = 2.2;
  for (let i = 0; i <= panels; i++) {
    const x = -width / 2 + (width * i) / panels, y = rise(x, 0);
    part.add(box(0.12, height + 0.1 + SINK, 0.12, x, y - SINK, 0), IRON);
    part.add(box(0.16, 0.05, 0.16, x, y + height + 0.1, 0), IRON);
  }
  for (let i = 0; i < panels; i++) {
    const xa = -width / 2 + (width * i) / panels, xb = -width / 2 + (width * (i + 1)) / panels;
    const ya = rise(xa, 0), yb = rise(xb, 0);
    for (const h of [0.12, height - 0.15]) part.add(bar(xa, ya + h, 0, xb, yb + h, 0, 0.06), IRON);
    const bars = Math.max(1, Math.round((xb - xa) / 0.16));
    for (let b = 1; b < bars; b++) {
      const t = b / bars, x = xa + (xb - xa) * t, y = ya + (yb - ya) * t;
      part.add(box(0.03, height - 0.12, 0.03, x, y + 0.08, 0), IRON);
    }
  }
  for (let s = 0; s <= width; s += 0.6) circles.push([-width / 2 + s, 0, 0.15]);
}

/** A barrier arm at the road's edge, raised: a yellow box on a post, and a red-and-white striped arm pointing up. */
function liftGate(part: Part, width: number, rise: Rise, circles: Array<[number, number, number]>): void {
  const x = width / 2 + 0.45, y = rise(x, 0);
  part.add(box(0.12, 0.6 + SINK, 0.12, x, y - SINK, 0), GALVANISED_DARK);
  part.add(box(0.36, 0.45, 0.32, x, y + 0.55, 0), SAFETY_YELLOW);
  part.add(box(0.4, 0.04, 0.36, x, y + 1, 0), GALVANISED_DARK);
  // The arm, one road's width long, pivoting at the box's top and raised to lean back over the road.
  const lean = 0.55, stripes = Math.max(4, Math.round(width / 0.5));
  for (let i = 0; i < stripes; i++) {
    const a = (width * i) / stripes, b = (width * (i + 1)) / stripes;
    part.add(bar(x - 0.22 - Math.sin(lean) * a, y + 0.85 + Math.cos(lean) * a, 0, x - 0.22 - Math.sin(lean) * b, y + 0.85 + Math.cos(lean) * b, 0, 0.08), i % 2 ? WHITE : RED);
  }
  circles.push([x, 0, 0.3]);
}

/** A bollard about 1 m tall: a square wooden post with a sloped top, or a yellow steel one with a white band. */
function bollard(part: Part, wood: boolean, circles: Array<[number, number, number]>): void {
  if (wood) {
    part.add(box(0.16, 0.92 + SINK, 0.16, 0, -SINK, 0), WOOD);
    part.add(new THREE.ConeGeometry(0.115, 0.1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.97, 0), WOOD_DARK);
  } else {
    part.add(new THREE.CylinderGeometry(0.09, 0.09, 0.95 + SINK, 10).translate(0, (0.95 - SINK) / 2, 0), SAFETY_YELLOW);
    part.add(new THREE.CylinderGeometry(0.093, 0.093, 0.1, 10).translate(0, 0.75, 0), WHITE);
    part.add(new THREE.SphereGeometry(0.09, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1).translate(0, 0.95, 0), SAFETY_YELLOW);
  }
  circles.push([0, 0, 0.12]);
}

/** A concrete road barrier's cross-section (the familiar sloped shape): half-width at each height (metres). */
const JERSEY_PROFILE: Array<[number, number]> = [[0.3, 0], [0.3, 0.08], [0.2, 0.33], [0.08, 0.81]];
const JERSEY_LENGTH = 3;

/** Concrete road barriers, 3 m each, end to end across the way. */
function jerseyBarriers(part: Part, width: number, rise: Rise, circles: Array<[number, number, number]>): void {
  const count = Math.max(1, Math.ceil(width / JERSEY_LENGTH));
  const outline = [...JERSEY_PROFILE.map(([h, y]) => new THREE.Vector2(h, y)), ...JERSEY_PROFILE.slice().reverse().map(([h, y]) => new THREE.Vector2(-h, y))];
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * (JERSEY_LENGTH + 0.05);
    const shape = new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: JERSEY_LENGTH, bevelEnabled: false });
    // Drawn with its section in the z-y plane and run along x.
    part.add(shape.rotateY(-Math.PI / 2).translate(x + JERSEY_LENGTH / 2, rise(x, 0) - 0.02, 0), CONCRETE);
    for (let s = -1.25; s <= 1.25; s += 0.5) circles.push([x + s, 0, 0.32]);
  }
}

/** Two short yellow posts at the way's edges with a chain sagging between them. */
function chainAcross(part: Part, width: number, rise: Rise, circles: Array<[number, number, number]>): void {
  const edge = width / 2 + 0.1;
  for (const side of [-1, 1]) {
    const y = rise(side * edge, 0);
    part.add(box(0.1, 0.85 + SINK, 0.1, side * edge, y - SINK, 0), SAFETY_YELLOW);
    circles.push([side * edge, 0, 0.12]);
  }
  const links = Math.max(8, Math.round((edge * 2) / 0.09));
  const ya = rise(-edge, 0) + 0.75, yb = rise(edge, 0) + 0.75;
  const at = (t: number) => [-edge + 2 * edge * t, ya + (yb - ya) * t - 0.3 * 4 * t * (1 - t)];
  for (let i = 0; i < links; i++) {
    const [x0, y0] = at(i / links), [x1, y1] = at((i + 1) / links);
    part.add(bar(x0, y0, 0, x1, y1, 0, i % 2 ? 0.035 : 0.022), CHAIN);
    if (i % 6 === 3) circles.push([x0, 0, 0.1]);
  }
}

/** A big concrete block, 1.5 m long, with a slightly smaller step on top. */
function concreteBlock(part: Part, rise: Rise, circles: Array<[number, number, number]>): void {
  const y = rise(0, 0) - 0.05;
  part.add(box(1.5, 0.6, 0.75, 0, y, 0), CONCRETE);
  part.add(box(1.42, 0.15, 0.67, 0, y + 0.6, 0), CONCRETE_DARK);
  circles.push([-0.4, 0, 0.38], [0, 0, 0.38], [0.4, 0, 0.38]);
}

/** Whether a gate was mapped as a line across an opening (shut railings) rather than a point on a road (an open farm gate). */
function isOpeningGate(barrier: MapRoadBarrier): boolean {
  return barrier.k === 'gate' && barrier.l === 1;
}

/** One barrier, built across +x with its middle at the origin, and the circles to bump off (in the same frame). */
function buildOne(barrier: MapRoadBarrier, rise: Rise): { geometry: THREE.BufferGeometry; circles: Array<[number, number, number]> } {
  const part = new Part();
  const circles: Array<[number, number, number]> = [];
  const tall = { gate: 1.5, lift: 1 + barrier.w * 0.85, bollard: 1, jersey: 0.81, chain: 0.85, block: 0.75 }[barrier.k];
  if (barrier.k === 'gate') (isOpeningGate(barrier) ? railingGate : farmGate)(part, barrier.w, rise, circles);
  else if (barrier.k === 'lift') liftGate(part, barrier.w, rise, circles);
  else if (barrier.k === 'bollard') bollard(part, barrier.m === 'w', circles);
  else if (barrier.k === 'jersey') jerseyBarriers(part, barrier.w, rise, circles);
  else if (barrier.k === 'chain') chainAcross(part, barrier.w, rise, circles);
  else concreteBlock(part, rise, circles);
  return { geometry: part.finish(isOpeningGate(barrier) ? 2.3 : tall), circles };
}

/** Where a point of a barrier (`lx` across the way, `lz` along it) lands on the map. */
function toMap(barrier: MapRoadBarrier, lx: number, lz: number): { x: number; z: number } {
  const ax = Math.cos(barrier.a), az = Math.sin(barrier.a);
  // Along the way is across turned a quarter: (-az, ax).
  return { x: barrier.x + ax * lx - az * lz, z: barrier.z + az * lx + ax * lz };
}

/** All the gates, bollards and barriers as one mesh, and the circles the car bumps off in drive mode. */
export function buildGatesAndBollards(map: Pick<MapData, 'roadBarriers'>, groundAt: (x: number, z: number) => number): { mesh: THREE.Mesh | null; circles: BarrierCircle[] } {
  const pieces: THREE.BufferGeometry[] = [];
  const circles: BarrierCircle[] = [];
  for (const barrier of map.roadBarriers ?? []) {
    const middle = groundAt(barrier.x, barrier.z);
    const rise: Rise = (lx, lz) => {
      const p = toMap(barrier, lx, lz);
      return groundAt(p.x, p.z) - middle;
    };
    const one = buildOne(barrier, rise);
    // Local +x turns to the across direction (cos a, sin a): a turn of -a about the up axis.
    one.geometry.applyMatrix4(new THREE.Matrix4().makeRotationY(-barrier.a).setPosition(barrier.x, middle, barrier.z));
    pieces.push(one.geometry);
    for (const [lx, lz, r] of one.circles) circles.push({ ...toMap(barrier, lx, lz), r });
  }
  if (!pieces.length) return { mesh: null, circles };
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(material);
  const mesh = new THREE.Mesh(mergeGeometries(pieces), material);
  mesh.name = 'gates-and-bollards';
  return { mesh, circles };
}

/** A test for whether a bush of `radius` at (x, z) would grow over a gate, bollard or barrier (keeping a little clear round each). */
export function clearOfBarriers(circles: readonly BarrierCircle[]): (x: number, z: number, radius: number) => boolean {
  // (Nearly all are nowhere near: quickly ruled out.)
  return (x, z, radius) => circles.every((c) => Math.abs(c.x - x) >= radius + c.r + 0.3 || Math.hypot(c.x - x, c.z - z) >= radius + c.r + 0.3);
}
