import * as THREE from 'three';
import { ROAD_LIFT } from './curbs';
import type { MapRoad } from './data';
import { Part } from './drive/streetKit';
import { hashString, seededRandom } from './random';
import { leafColour, type Season } from './seasons';
import { inTileOrder } from './townTiles';
import type { TreeSpot } from './trees';

/**
 * Fall's leaves on the ground (decision 0324): a scatter under every leafy tree, in that tree's own
 * colour, and long heaps raked to the edge of the quieter streets, which burst when you drive through.
 * The heaps are made up; the trees are the real ones.
 */

type Tree = Pick<TreeSpot, 'x' | 'z' | 'radius' | 'shade'>;
export interface LeafPile { x: number; z: number; heading: number; size: number; shade: number }

/** Heaps come at most this often along a side of a street (m), this far in from its edge (m), with this much left clear at each end (m). */
const EVERY = 11, IN = 0.75, ENDS = 16;
/** Only where a tree stands this near (m), and then for this share of the spots. */
const TREE_WITHIN = 8.5, RAKED = 0.5;

/** Wider streets than this (m) are main roads in all but name: nobody rakes leaves there. */
const WIDEST = 11;
/** Green leaves have browned by the time they're raked up. */
const raked = (shade: number) => { const colour = leafColour('fall', shade); return colour === '#9aa55a' ? '#c08a3c' : colour; };

/** Where the heaps are, the same on every visit. `clear` is false where something's in the way: a parked car, a driveway, a corner. */
export function leafPiles(roads: readonly MapRoad[], trees: readonly Tree[], clear: (x: number, z: number) => boolean): LeafPile[] {
  const cells = new Map<string, Tree[]>(), cell = (v: number) => Math.floor(v / TREE_WITHIN), piles: LeafPile[] = [];
  for (const t of trees) { const key = `${cell(t.x)},${cell(t.z)}`; const own = cells.get(key); if (own) own.push(t); else cells.set(key, [t]); }
  const treeBy = (x: number, z: number): Tree | null => {
    let best: Tree | null = null, near = TREE_WITHIN;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of cells.get(`${cell(x) + i},${cell(z) + j}`) ?? []) { const d = Math.hypot(t.x - x, t.z - z); if (d < near) { near = d; best = t; } }
    return best;
  };
  for (const { k, p, w, n } of roads) {
    if (k !== 'minor' || !n || w > WIDEST) continue;
    const long = lengthOf(p), rand = seededRandom(hashString(`leaves:${n}:${p[0]}:${p[1]}`));
    for (let along = ENDS + rand() * EVERY; along < long - ENDS; along += EVERY) {
      const at = pointOn(p, along);
      for (const side of [-1, 1]) {
        const roll = rand(), size = 0.8 + 0.5 * rand(), out = (w / 2 - IN) * side, x = at.x + at.dz * out, z = at.z - at.dx * out;
        if (roll > RAKED) continue;
        const tree = treeBy(x, z);
        if (tree && clear(x, z)) piles.push({ x, z, heading: Math.atan2(at.dx, at.dz), size, shade: tree.shade });
      }
    }
  }
  return piles;
}

function lengthOf(p: readonly number[]): number {
  let long = 0;
  for (let i = 2; i < p.length; i += 2) long += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  return long;
}

function pointOn(p: readonly number[], along: number): { x: number; z: number; dx: number; dz: number } {
  for (let i = 2; ; i += 2) {
    const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], long = Math.hypot(dx, dz);
    if (along <= long || i + 2 >= p.length) return { x: p[i - 2] + (dx / (long || 1)) * along, z: p[i - 1] + (dz / (long || 1)) * along, dx: dx / (long || 1), dz: dz / (long || 1) };
    along -= long;
  }
}

/** Leaves lying about in a round patch 1 m across its middle: thicker by the trunk, thinning to the edge. Their colour is the tree's. */
export function leafScatter(leaves: number): THREE.BufferGeometry {
  const rand = seededRandom(324), positions: number[] = [], colours: number[] = [], c = new THREE.Color();
  for (let i = 0; i < leaves; i++) {
    const out = Math.sqrt((i + 0.5) / leaves) ** 1.25, round = i * 2.39996 + rand() * 0.8, x = Math.cos(round) * out, z = Math.sin(round) * out;
    const turn = rand() * Math.PI * 2, big = 0.011 + 0.009 * rand(), y = 0.05 + 0.1 * rand(), lean = (rand() - 0.5) * 0.09;
    const s = Math.sin(turn) * big, k = Math.cos(turn) * big;
    // A pointed leaf: two triangles, a little folded.
    const tip = [x + s * 1.5, y + lean, z + k * 1.5], stem = [x - s * 1.5, y - lean, z - k * 1.5], left = [x + k, y + 0.015, z - s], right = [x - k, y + 0.015, z + s];
    positions.push(...tip, ...left, ...stem, ...stem, ...right, ...tip);
    c.setScalar(0.78 + 0.34 * rand());
    for (let v = 0; v < 6; v++) colours.push(c.r, c.g * (0.9 + 0.1 * rand()), c.b * 0.9);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('color', new THREE.Float32BufferAttribute(colours, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
}

/** A long low heap of raked leaves, lying along +z, about 2.4 m long and 45 cm high. */
export function leafHeap(): THREE.BufferGeometry {
  const part = new Part(), rand = seededRandom(325), tints = ['#ffffff', '#ffe9a8', '#c99a80', '#fff6d8', '#e0b48c'];
  part.add(new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.62, 0.38, 1.15), '#cfae94');
  for (let i = 0; i < 46; i++) {
    const round = i * 2.4, r = Math.sqrt((i + 0.5) / 46) * 1.06, high = Math.sqrt(Math.max(0, 1 - r * r)) * 0.38;
    part.add(new THREE.OctahedronGeometry(0.1 + 0.06 * rand(), 0).scale(1, 0.35, 1).rotateX(rand() - 0.5).rotateY(rand() * 3).translate(Math.cos(round) * r * 0.64, high + 0.035, Math.sin(round) * r * 1.18), tints[i % 5]);
  }
  // A few that got away.
  for (let i = 0; i < 16; i++) {
    const round = rand() * Math.PI * 2, r = 1.1 + 0.6 * rand();
    part.add(new THREE.OctahedronGeometry(0.08, 0).scale(1, 0.2, 1).rotateY(rand() * 3).translate(Math.cos(round) * r * 0.66, 0.02, Math.sin(round) * r * 1.15), tints[i % 5]);
  }
  return part.finish(0.45);
}

/** How near a car has to come to the middle of a heap to go through it (m, on top of its own half-width). */
const REACH = 0.75;

export class FallenLeaves {
  readonly scatter: THREE.InstancedMesh;
  readonly under: Tree[];
  readonly heaps: THREE.InstancedMesh;
  readonly piles: LeafPile[];
  /** Whether it's the time of year for them. */
  out = false;
  /** Nothing to draw: for blocks far off, and the rest of the year. */
  readonly none = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(9, 3)).setAttribute('color', new THREE.Float32BufferAttribute(9, 3));
  private readonly scattered: THREE.BufferGeometry;
  private readonly heaped = leafHeap();
  private readonly gone = new Set<number>();

  /** `leaves` is how many lie under each tree. */
  constructor(trees: readonly Tree[], piles: readonly LeafPile[], private readonly groundAt: (x: number, z: number) => number, leaves: number, shadows: boolean) {
    this.under = inTileOrder(trees);
    this.piles = inTileOrder(piles);
    this.scattered = leafScatter(leaves);
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.scatter = new THREE.InstancedMesh(this.none, material, this.under.length);
    this.scatter.name = 'fallen-leaves';
    this.scatter.receiveShadow = shadows;
    this.heaps = new THREE.InstancedMesh(this.none, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), this.piles.length);
    this.heaps.name = 'leaf-heaps';
    this.heaps.castShadow = this.heaps.receiveShadow = shadows;
    const colour = new THREE.Color(), turn = new THREE.Quaternion(), lie = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), slope = new THREE.Vector3(), m = new THREE.Matrix4();
    this.under.forEach((t, i) => {
      // (A little way out past the crown, as the wind has them.) They lie along the slope.
      const r = t.radius * 1.2 + 0.4, g = (x: number, z: number) => groundAt(t.x + x, t.z + z);
      slope.set(g(-r, 0) - g(r, 0), 2 * r, g(0, -r) - g(0, r)).normalize();
      lie.setFromUnitVectors(up, slope).multiply(turn.setFromAxisAngle(up, t.shade * 40));
      this.scatter.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, groundAt(t.x, t.z), t.z), lie, new THREE.Vector3(r, 1, r)));
      this.scatter.setColorAt(i, colour.set(leafColour('fall', t.shade)));
    });
    this.piles.forEach((p, i) => { this.place(i); this.heaps.setColorAt(i, colour.set(raked(p.shade))); });
  }

  /** They lie about in fall, until it snows. Next fall the heaps are whole again. */
  setSeason(season: Season, snow: boolean): void {
    this.out = season === 'fall' && !snow;
    this.scatter.geometry = this.out ? this.scattered : this.none;
    this.heaps.geometry = this.out ? this.heaped : this.none;
    if (!this.out) this.putBack();
  }

  /** Which heaps a car `half` wide each way at (x, z) is going through. */
  at(x: number, z: number, half: number): number[] {
    if (!this.out) return [];
    const met: number[] = [];
    this.piles.forEach((p, i) => { if (!this.gone.has(i) && Math.abs(p.x - x) < 4 && Math.hypot(p.x - x, p.z - z) < half + REACH) met.push(i); });
    return met;
  }

  /** Scatters heap `i`: where it was, and its colour. */
  burst(i: number): { x: number; y: number; z: number; colour: string } {
    this.gone.add(i);
    this.place(i);
    const { x, z, shade } = this.piles[i];
    return { x, y: this.streetAt(x, z), z, colour: raked(shade) };
  }

  /** Rakes them all up again. */
  putBack(): void {
    const scattered = [...this.gone];
    this.gone.clear();
    for (const i of scattered) this.place(i);
  }

  /** The height of the top of the street. */
  private streetAt(x: number, z: number): number { return this.groundAt(x, z) + ROAD_LIFT.minor; }

  private place(i: number): void {
    const { x, z, heading, size } = this.piles[i], flat = this.gone.has(i) ? 0.12 : 1, wide = flat < 1 ? 1.5 : 1, s = Math.sin(heading), c = Math.cos(heading);
    // Along the street's slope.
    const ahead = new THREE.Vector3(s * 2, this.streetAt(x + s, z + c) - this.streetAt(x - s, z - c), c * 2).normalize(), side = new THREE.Vector3(c, 0, -s), up = new THREE.Vector3().crossVectors(ahead, side);
    this.heaps.setMatrixAt(i, new THREE.Matrix4().makeBasis(side, up, ahead).scale(new THREE.Vector3(size * wide, size * flat, size * wide)).setPosition(x, this.streetAt(x, z), z));
    this.heaps.instanceMatrix.needsUpdate = true;
  }
}
