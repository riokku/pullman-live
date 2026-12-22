import * as THREE from 'three';
import { reshade, shadingGroups } from '../carSurfaces';
import type { CarParts, Pane } from './carShapes';

/**
 * Car damage in drive mode, just for fun: a hard knock dents the car where
 * it lands, cracks the window on that side and throws off a few bits, and
 * a battered car smokes from under the bonnet. It never changes how the
 * car drives or the score, and every round starts with a fresh car
 * (Chris's choices).
 *
 * Everything here is in the car's own space: 1 unit = 1 m, its middle at
 * ground level, its nose towards +z and its left side towards +x.
 */

/** Which way a part of the car faces. */
export type Side = 'front' | 'back' | 'left' | 'right';

/** Knocks softer than this (the `jolt` the camera shakes by, 0 to 1: about a 4 mph loss) leave no mark. */
export const SCRAPE = 0.15;
/** A knock at least this hard (0 to 1) cracks the window on that side. */
export const CRACKS_AT = 0.3;
/** A car this worn (0 to 1) starts to smoke. */
export const SMOKES_FROM = 0.45;
/** How much one full-strength knock wears the car (0 to 1). */
const WEAR_PER_KNOCK = 0.4;
/** The deepest a dent gets (metres), however often that spot is hit. */
export const DEEPEST = 0.4;
/** How far a dent spreads from where it was hit (metres), plus its depth. */
const DENT_REACH = 1.1;
/** Knocks closer together than this (metres) deepen the same dent. */
const SAME_DENT = 0.7;
/** A car keeps at most this many separate dents; after that, knocks deepen the nearest. */
const MOST_DENTS = 10;
/** A dent sags a little as well as pushing in: this much down for every metre in. */
const SAG = 0.35;
/** How rumpled a dent is: the metal wanders by this share of its depth, in waves about half a metre long (so a lamp or a grille crumples in one piece with the body round it). */
const CRUMPLE = 0.25;

/** How hard a knock is for the car (0 to 1), from the camera `jolt`: heavier cars shrug off more. */
export function hardness(jolt: number, weight = 1): number {
  if (jolt <= SCRAPE) return 0;
  return Math.min(1, (jolt - SCRAPE) / (1 - SCRAPE) / Math.sqrt(weight));
}

/** How worn the car is after a knock this `hard`, from 0 (new) to 1 (a wreck). */
export function wornBy(wear: number, hard: number): number {
  return Math.min(1, wear + hard * WEAR_PER_KNOCK);
}

/** How much a car this worn smokes, from 0 (none) to 1 (thick and dark). */
export function smokiness(wear: number): number {
  return wear < SMOKES_FROM ? 0 : Math.min(1, 0.25 + 0.75 * (wear - SMOKES_FROM) / (1 - SMOKES_FROM));
}

/** The car seen from above: how far its sides, nose and tail reach from its middle (metres). */
export interface Outline { halfWidth: number; front: number; back: number }

/** Where a knock lands on the car, in its own space, and which way it pushes in. */
export interface Knock {
  x: number;
  z: number;
  side: Side;
  /** the way the knock pushes the body in (unit length) */
  inX: number;
  inZ: number;
}

/**
 * Where a knock lands on a car facing `heading`, from `nx`, `nz`: the way
 * it's pushed off the thing it hit (pointing away from that thing, as `Push`
 * gives it). The spot is on the car's outline, in the direction of the thing.
 */
export function knockOn(nx: number, nz: number, heading: number, outline: Outline): Knock {
  // Towards the thing it hit, turned into the car's own space (its left is +x).
  const tx = -nx, tz = -nz;
  const cos = Math.cos(heading), sin = Math.sin(heading);
  const lx = tx * cos - tz * sin, lz = tx * sin + tz * cos;
  const length = Math.hypot(lx, lz) || 1;
  const ux = lx / length, uz = lz / length;
  const toSide = Math.abs(ux) > 1e-9 ? outline.halfWidth / Math.abs(ux) : Infinity;
  const toEnd = Math.abs(uz) > 1e-9 ? (uz >= 0 ? outline.front : outline.back) / Math.abs(uz) : Infinity;
  const reach = Math.min(toSide, toEnd);
  const side: Side = toEnd <= toSide ? (uz >= 0 ? 'front' : 'back') : ux > 0 ? 'left' : 'right';
  return { x: ux * reach, z: uz * reach, side, inX: -ux, inZ: -uz };
}

/** A dent: where it's centred, which way it pushes in, and how deep (metres). */
export interface Dent { x: number; y: number; z: number; inX: number; inZ: number; depth: number }

/** How deep a new dent is for a knock this `hard` (0 to 1). */
export function dentDepth(hard: number): number {
  return hard <= 0 ? 0 : 0.1 + 0.24 * hard;
}

/**
 * Adds a dent to the list, or deepens one already close by. Returns the
 * dent that changed.
 */
export function addDent(dents: Dent[], dent: Dent): Dent {
  let nearest: Dent | null = null;
  let gap = Infinity;
  for (const d of dents) {
    const g = Math.hypot(d.x - dent.x, d.y - dent.y, d.z - dent.z);
    if (g < gap) { gap = g; nearest = d; }
  }
  if (nearest && (gap < SAME_DENT || dents.length >= MOST_DENTS)) {
    nearest.depth = Math.min(DEEPEST, nearest.depth + dent.depth * 0.6);
    return nearest;
  }
  const added = { ...dent, depth: Math.min(DEEPEST, dent.depth) };
  dents.push(added);
  return added;
}

/**
 * How far the dents move a point of the body at `x`, `y`, `z`, written into
 * `out`. It depends only on where the point was, so corners shared by two
 * faces move together and the body never splits open.
 */
export function dentedBy(dents: readonly Dent[], x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
  out.set(0, 0, 0);
  for (const d of dents) {
    const reach = DENT_REACH + d.depth;
    // Dents spread further up and down than along, so a knock dents the whole side of the body.
    const share = Math.hypot(x - d.x, (y - d.y) * 0.7, z - d.z) / reach;
    if (share >= 1) continue;
    const push = d.depth * (1 - share * share) ** 2;
    out.x += d.inX * push + wobble(x, y, z, 1) * push * CRUMPLE;
    out.y += -SAG * push + wobble(x, y, z, 2) * push * CRUMPLE;
    out.z += d.inZ * push + wobble(x, y, z, 3) * push * CRUMPLE;
  }
  return out;
}

/** A steady made-up wobble from -1 to 1 for a point, the same every time, rolling smoothly from place to place. */
function wobble(x: number, y: number, z: number, k: number): number {
  return Math.sin(x * 9.1 + y * 4.3 + k * 2.4) * Math.cos(z * 8.3 - y * 5.7 + k * 4.1);
}

/** How thick the cracks in a window are drawn (metres). */
const CRACK_WIDTH = 0.028;
/** Cracks sit this far out from the glass, so they're never hidden in it. */
const CRACK_OUT = 0.012;

/**
 * A star of cracks across a window: lines out from a spot near its middle
 * to its edges, each zig-zagging, and a little ring round the spot. Returns
 * triangles (x, y, z for each corner) in the car's own space. `random`
 * gives numbers from 0 to 1.
 */
export function crackLines(pane: Pane, random: () => number = Math.random): number[] {
  const halfW = pane.w / 2 - 0.04, halfH = pane.h / 2 - 0.04;
  const u0 = (random() - 0.5) * pane.w * 0.4, v0 = (random() - 0.5) * pane.h * 0.3;
  const out: number[] = [];
  const line = (a: [number, number], b: [number, number], width: number) => strip(pane, a, b, width, out);
  const inside = (u: number, v: number): [number, number] => [Math.max(-halfW, Math.min(halfW, u)), Math.max(-halfH, Math.min(halfH, v))];
  const rays = 6 + Math.floor(random() * 3);
  const ring: [number, number][] = [];
  for (let i = 0; i < rays; i++) {
    let angle = (i / rays) * Math.PI * 2 + (random() - 0.5) * 0.5;
    let at: [number, number] = [u0, v0];
    const steps = 3;
    for (let s = 0; s < steps; s++) {
      const length = (0.12 + random() * 0.22) * (s === 0 ? 0.8 : 1);
      const next = inside(at[0] + Math.cos(angle) * length, at[1] + Math.sin(angle) * length);
      line(at, next, CRACK_WIDTH * (1 - s * 0.25));
      if (s === 0) ring.push(next);
      at = next;
      angle += (random() - 0.5) * 0.7;
    }
  }
  for (let i = 0; i < ring.length; i++) line(ring[i], ring[(i + 1) % ring.length], CRACK_WIDTH * 0.7);
  return out;
}

/** One crack line from `a` to `b` (across and up the glass) as two thin triangles, added to `out`. */
function strip(pane: Pane, a: [number, number], b: [number, number], width: number, out: number[]): void {
  const du = b[0] - a[0], dv = b[1] - a[1];
  const length = Math.hypot(du, dv);
  if (length < 1e-6) return;
  const pu = (-dv / length) * width / 2, pv = (du / length) * width / 2;
  const corners = [
    [a[0] + pu, a[1] + pv], [a[0] - pu, a[1] - pv], [b[0] - pu, b[1] - pv],
    [a[0] + pu, a[1] + pv], [b[0] - pu, b[1] - pv], [b[0] + pu, b[1] + pv],
  ];
  for (const [u, v] of corners) out.push(...onPane(pane, u, v));
}

/** A spot `u` across and `v` up a window, in the car's own space, just outside the glass. */
function onPane(pane: Pane, u: number, v: number): [number, number, number] {
  const y = pane.y + v, out = CRACK_OUT - v * (pane.lean ?? 0);
  switch (pane.side) {
    case 'front': return [pane.x - u, y, pane.z + out];
    case 'back': return [pane.x + u, y, pane.z - out];
    case 'left': return [pane.x + out, y, pane.z + u];
    case 'right': return [pane.x - out, y, pane.z - u];
  }
}

/** What a knock did to the car, so drive mode can show and play it. */
export interface Hurt {
  /** how hard the knock was for the car (0 to 1) */
  hard: number;
  /** where it landed, in the car's own space */
  x: number;
  y: number;
  z: number;
  /** a window cracked */
  cracked: boolean;
  /** the car just started to smoke */
  smoking: boolean;
}

/**
 * The damage on the car you're driving: its dents, cracked windows and
 * wear. It reshapes the car's own geometry, keeping the shape it started
 * with so it can be put right for the next round.
 */
export class CarDamage {
  /** how worn the car is, from 0 (new) to 1 (a wreck) */
  wear = 0;
  /** the cracks in the windows: add this to the car's mesh */
  readonly cracks: THREE.Mesh;
  private dents: Dent[] = [];
  private readonly cracked = new Set<Side>();
  private crackCorners: number[] = [];
  private geometry: THREE.BufferGeometry | null = null;
  private rest = new Float32Array(0);
  private give = new Float32Array(0);
  /** Which way each corner faced, and which corners shade as one, so curved metal still looks curved with a dent in it. */
  private restNormals = new Float32Array(0);
  private shading: number[][] = [];
  private outline: Outline = { halfWidth: 1, front: 2, back: 2 };
  private parts: CarParts | null = null;
  private readonly moved = new THREE.Vector3();

  constructor() {
    this.cracks = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#eef3f6', side: THREE.DoubleSide }));
    this.cracks.name = 'drive-cracks';
  }

  /** A new car to look after: remembers its shape, as good as new. */
  use(geometry: THREE.BufferGeometry, parts: CarParts): void {
    this.geometry = geometry;
    this.parts = parts;
    this.rest = Float32Array.from(geometry.attributes.position.array as ArrayLike<number>);
    if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
    this.restNormals = Float32Array.from(geometry.attributes.normal.array as ArrayLike<number>);
    this.shading = shadingGroups(geometry);
    const give = geometry.getAttribute('give');
    this.give = give ? Float32Array.from(give.array as ArrayLike<number>) : new Float32Array(this.rest.length / 3).fill(1);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    this.outline = { halfWidth: Math.max(box.max.x, -box.min.x), front: box.max.z, back: -box.min.z };
    this.wear = 0;
    this.dents = [];
    this.cracked.clear();
    this.crackCorners = [];
    this.showCracks();
  }

  /** Puts the car right: no dents, no cracks, no wear. */
  repair(): void {
    if (!this.geometry || !this.parts) return;
    if (this.wear === 0 && this.dents.length === 0 && this.cracked.size === 0) return;
    this.geometry.attributes.position.array.set(this.rest);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.normal.array.set(this.restNormals);
    this.geometry.attributes.normal.needsUpdate = true;
    this.use(this.geometry, this.parts);
  }

  /** Which windows are cracked. */
  get crackedSides(): readonly Side[] {
    return [...this.cracked];
  }

  /** How many dents the car has. */
  get dentCount(): number {
    return this.dents.length;
  }

  /**
   * A knock from something the car was pushed off (`nx`, `nz`: pointing away
   * from it), as the car faced `heading`, with the camera `jolt` it gave
   * (0 to 1). A heavier car (`weight`) takes less damage. Returns what it
   * did, or null if it was too soft to leave a mark.
   */
  knock(nx: number, nz: number, heading: number, jolt: number, weight: number): Hurt | null {
    const hard = hardness(jolt, weight);
    if (hard <= 0 || !this.geometry || !this.parts) return null;
    const spot = knockOn(nx, nz, heading, this.outline);
    const y = this.parts.bodyMid;
    addDent(this.dents, { x: spot.x, y, z: spot.z, inX: spot.inX, inZ: spot.inZ, depth: dentDepth(hard) });
    const wasSmoking = smokiness(this.wear) > 0;
    this.wear = wornBy(this.wear, hard);
    let cracked = false;
    if (hard >= CRACKS_AT && !this.cracked.has(spot.side)) {
      const pane = this.parts.panes.find((p) => p.side === spot.side);
      if (pane) {
        this.cracked.add(spot.side);
        this.crackCorners.push(...crackLines(pane));
        cracked = true;
      }
    }
    this.reshape();
    return { hard, x: spot.x, y, z: spot.z, cracked, smoking: !wasSmoking && smokiness(this.wear) > 0 };
  }

  /** Bends the body (and the cracks on its windows) to follow the dents. */
  private reshape(): void {
    const geometry = this.geometry!;
    const positions = geometry.attributes.position.array as Float32Array;
    const rest = this.rest;
    for (let i = 0, v = 0; i < rest.length; i += 3, v++) {
      if (this.give[v] === 0) continue;
      dentedBy(this.dents, rest[i], rest[i + 1], rest[i + 2], this.moved);
      positions[i] = rest[i] + this.moved.x;
      positions[i + 1] = rest[i + 1] + this.moved.y;
      positions[i + 2] = rest[i + 2] + this.moved.z;
    }
    geometry.attributes.position.needsUpdate = true;
    reshade(geometry, this.shading);
    this.showCracks();
  }

  private showCracks(): void {
    const corners = new Float32Array(this.crackCorners.length);
    for (let i = 0; i < corners.length; i += 3) {
      const x = this.crackCorners[i], y = this.crackCorners[i + 1], z = this.crackCorners[i + 2];
      dentedBy(this.dents, x, y, z, this.moved);
      corners[i] = x + this.moved.x;
      corners[i + 1] = y + this.moved.y;
      corners[i + 2] = z + this.moved.z;
    }
    const old = this.cracks.geometry;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(corners, 3));
    this.cracks.geometry = geometry;
    old.dispose();
    this.cracks.visible = corners.length > 0;
  }

  /** The cracks are drawn unlit, so dim them by night rather than letting them glow (`night` 0 to 1). */
  dimCracks(night: number): void {
    (this.cracks.material as THREE.MeshBasicMaterial).color.set('#eef3f6').lerp(NIGHT_CRACKS, night * 0.7);
  }
}

const NIGHT_CRACKS = new THREE.Color('#4c5563');
