import {
  DOWN, FASCIA, Painter, UP, linear, lower, planRoof, pointInRing, scale,
  type HouseMesh, type Point, type RGB, type RoofBlock, type V3,
} from './houseKit';
import { seededRandom } from './random';

/**
 * The plain outbuildings of Pullman's apartment complexes, built in code from their real
 * outlines like the storybook houses (decision 0017): open carports (a ribbed metal roof on
 * posts), canopies (a flat roof on posts, such as a filling station's) and rows of self-storage
 * units (low walls lined with roll-up doors under a ribbed metal roof). Painted with tiles of
 * the shared sheet, with the painted light in the vertex colours.
 */

export type OutbuildingKind = 'carport' | 'canopy' | 'storage';

/** Where an outbuilding stands. */
export interface OutbuildingSite {
  /** The outline, anticlockwise seen from above (as `footprint` gives it). */
  ring: Point[];
  /** The bottom of its posts or walls (a little below the lowest ground), and the highest ground under it. */
  base: number;
  ground: number;
  seed: number;
  /** Its height in the map data (metres), used by canopies. */
  height: number;
}

/**
 * The self-storage yards, drawn round their rows of units: Terre View Storage among the
 * apartment complexes off NE Terre View Drive, and the storage yard on the west side of
 * town south of Old Wawawai Road. Unlabelled buildings inside are built as storage units.
 */
export const STORAGE_YARDS: readonly { outline: readonly Point[]; roofs: readonly string[] }[] = [
  // All white and pale grey roofs, as in photos of it.
  { outline: [[1405, -1565], [1470, -1565], [1470, -1460], [1405, -1460]], roofs: ['#eeede6', '#e2e4e2', '#f1eee4'] },
  // White roofs and a few teal ones.
  { outline: [[-1680, 2135], [-1530, 2135], [-1515, 2250], [-1530, 2300], [-1600, 2345], [-1680, 2345]], roofs: ['#eeede6', '#e2e4e2', '#f1eee4', '#4f7f78'] },
];

/** Which outbuilding a building is, if any: carports and roofs by their map tag, storage units by where they stand. */
export function outbuildingKind(kind: string, ring: Point[], shop: boolean): OutbuildingKind | null {
  if (kind === 'carport') return 'carport';
  if (kind === 'roof') return 'canopy';
  if (kind === 'yes' && !shop && inStorageYard(ring)) return 'storage';
  return null;
}

export function inStorageYard(ring: Point[]): boolean {
  return storageYard(ring) >= 0;
}

/** Which storage yard (index into STORAGE_YARDS) a building stands in, or -1. */
function storageYard(ring: Point[]): number {
  const x = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
  const z = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
  return STORAGE_YARDS.findIndex((yard) => pointInRing([x, z], yard.outline as Point[]));
}

/** Ribbed metal roofs: mostly white or pale grey, some the green and teal of the complexes' carports. */
const METAL_ROOFS = ['#eeede6', '#e2e4e2', '#f1eee4', '#5f8f76', '#4f7f78', '#6d8f5a'].map(linear);
const POSTS = ['#f2ede0', '#8a8378', '#6b4b36'].map(linear);
const STORAGE_WALLS = ['#ece3cd', '#e0d3b8', '#e7e4dc'].map(linear);
const UNIT_DOORS = ['#c4552f', '#b8433a', '#3f6f9a', '#d9a53a', '#4f7f6b', '#2f5a7c'].map(linear);
const CANOPY_FASCIA = ['#f6f3ea', '#c9402f', '#2f5a8c'].map(linear);
const UNDERSIDE: RGB = linear('#5a574f');

/** How high a carport's eaves stand above the ground, and how far its roof reaches past the posts (metres). */
const CARPORT_EAVES = 2.4;
const ROOF_OVERHANG = 0.3;
/** Storage units: their wall height, one unit's width, and its roll-up door (metres). */
const STORAGE_EAVES = 2.9;
const UNIT_WIDTH = 3.0;
const DOOR_WIDTH = 2.3;
const DOOR_HEIGHT = 2.2;

export function buildOutbuilding(kind: OutbuildingKind, site: OutbuildingSite): HouseMesh {
  const out: HouseMesh = { positions: [], colours: [], painted: [], paintedUv: [] };
  const mesh = new Painter(out);
  const random = seededRandom(site.seed ^ 0x0b71d);
  const planned = planRoof(site.ring).blocks;
  const blocks = planned.length > 0 ? planned : [boundingBlock(site.ring)];
  if (kind === 'storage') buildStorage(mesh, site, blocks, random);
  else if (kind === 'carport') buildCarport(mesh, site, blocks, random);
  else buildCanopy(mesh, site, blocks, random);
  return out;
}

/** For an odd outline the roof planner can't split: the smallest rectangle round it, lined up with one of its walls. */
export function boundingBlock(ring: Point[]): RoofBlock {
  let best: RoofBlock | null = null, bestArea = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    const length = Math.hypot(x1 - x0, z1 - z0);
    if (length < 0.5) continue;
    const along: Point = [(x1 - x0) / length, (z1 - z0) / length], across: Point = [-along[1], along[0]];
    const us = ring.map(([x, z]) => x * along[0] + z * along[1]), ws = ring.map(([x, z]) => x * across[0] + z * across[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), w0 = Math.min(...ws), w1 = Math.max(...ws);
    const area = (u1 - u0) * (w1 - w0);
    if (area >= bestArea) continue;
    bestArea = area;
    const cu = (u0 + u1) / 2, cw = (w0 + w1) / 2;
    const long = u1 - u0 >= w1 - w0;
    best = {
      centre: [along[0] * cu + across[0] * cw, along[1] * cu + across[1] * cw],
      along: long ? along : across, across: long ? across : [-along[0], -along[1]],
      halfLength: Math.max(u1 - u0, w1 - w0) / 2, halfWidth: Math.min(u1 - u0, w1 - w0) / 2,
      rise: 0, ends: ['gable', 'gable'],
    };
  }
  return best ?? { centre: ring[0], along: [1, 0], across: [0, 1], halfLength: 0.5, halfWidth: 0.5, rise: 0, ends: ['gable', 'gable'] };
}

/** A point of a roof block: `l` metres along its ridge, `s` across, at height `y`. */
function blockPoint(block: RoofBlock, l: number, s: number, y: number): V3 {
  return [
    block.centre[0] + block.along[0] * l + block.across[0] * s, y,
    block.centre[1] + block.along[1] * l + block.across[1] * s,
  ];
}

/**
 * A low-pitched ribbed metal roof over a block, its eaves at `eaves`: two slopes, their
 * shadowed undersides, and painted boards along the edges.
 */
function metalRoof(mesh: Painter, block: RoofBlock, eaves: number, pitch: number, colour: RGB, edge: RGB): void {
  const hl = block.halfLength + ROOF_OVERHANG, hw = block.halfWidth + ROOF_OVERHANG;
  const rise = Math.min(block.halfWidth * pitch, 1.0);
  const p = (l: number, s: number, y: number) => blockPoint(block, l, s, y);
  const ridge = eaves + rise, edgeY = eaves - (rise * ROOF_OVERHANG) / Math.max(block.halfWidth, 0.5);
  const low = scale(colour, 0.86), high = scale(colour, 1.04, 0.02);
  const slope = Math.hypot(hw, ridge - edgeY);
  const under = scale(UNDERSIDE, 1);
  for (const side of [-1, 1]) {
    const a = p(-hl, side * hw, edgeY), b = p(hl, side * hw, edgeY), r1 = p(hl, 0, ridge), r0 = p(-hl, 0, ridge);
    // Ribs run down the slope: the wood tile's planks, half size.
    mesh.quad([a, b, r1, r0], [low, low, high, high], 'wood', [[-hl * 0.5, slope], [hl * 0.5, slope], [hl * 0.5, 0], [-hl * 0.5, 0]], UP);
    const t = 0.08;
    mesh.quad([lower(a, t), lower(b, t), lower(r1, t), lower(r0, t)], [under, under, under, under], 'iron',
      [[-hl, slope], [hl, slope], [hl, 0], [-hl, 0]], DOWN);
    const outward: V3 = [block.across[0] * side, 0, block.across[1] * side];
    mesh.quad([a, b, lower(b, FASCIA), lower(a, FASCIA)], [edge, edge, edge, edge], 'trim',
      [[-hl, -a[1]], [hl, -b[1]], [hl, -b[1] + FASCIA], [-hl, -a[1] + FASCIA]], outward);
  }
  // Boards along the sloped edges at each end.
  for (const end of [-1, 1]) {
    const outward: V3 = [block.along[0] * end, 0, block.along[1] * end];
    for (const side of [-1, 1]) {
      const e = p(end * hl, side * hw, edgeY), r = p(end * hl, 0, ridge);
      mesh.quad([e, r, lower(r, FASCIA), lower(e, FASCIA)], [edge, edge, edge, edge], 'trim',
        [[0, -e[1]], [hw, -r[1]], [hw, -r[1] + FASCIA], [0, -e[1] + FASCIA]], outward);
    }
  }
}

/** A square post at `at` (x, z) from `y0` up to `y1`, `half` metres either side of its middle. */
function post(mesh: Painter, block: RoofBlock, at: Point, y0: number, y1: number, half: number, colour: RGB): void {
  const low = scale(colour, 0.72);
  const corner = (a: number, b: number, y: number): V3 => [
    at[0] + block.along[0] * a + block.across[0] * b, y, at[1] + block.along[1] * a + block.across[1] * b,
  ];
  const sides: [number, number, number, number, Point][] = [
    [-half, half, half, half, block.across], [half, -half, -half, -half, [-block.across[0], -block.across[1]]],
    [-half, -half, -half, half, [-block.along[0], -block.along[1]]], [half, half, half, -half, block.along],
  ];
  for (const [a0, b0, a1, b1, facing] of sides) {
    mesh.quad([corner(a0, b0, y0), corner(a1, b1, y0), corner(a1, b1, y1), corner(a0, b0, y1)], [low, low, colour, colour], 'trim',
      [[0, -y0], [half * 2, -y0], [half * 2, -y1], [0, -y1]], [facing[0], 0, facing[1]]);
  }
}

/** An open carport: posts along both long sides, one for each parking space, under a ribbed metal roof. */
function buildCarport(mesh: Painter, site: OutbuildingSite, blocks: RoofBlock[], random: () => number): void {
  const roof = METAL_ROOFS[Math.floor(random() * METAL_ROOFS.length)];
  const posts = POSTS[Math.floor(random() * POSTS.length)];
  const eaves = site.ground + CARPORT_EAVES;
  for (const block of blocks) {
    metalRoof(mesh, block, eaves, 0.12, roof, scale(posts, 0.95));
    const count = Math.max(2, Math.round((block.halfLength * 2) / UNIT_WIDTH) + 1);
    for (const side of [-1, 1]) {
      for (let k = 0; k < count; k++) {
        const l = -block.halfLength + 0.15 + ((block.halfLength * 2 - 0.3) * k) / (count - 1);
        const s = side * (block.halfWidth - 0.15);
        const at: Point = [block.centre[0] + block.along[0] * l + block.across[0] * s, block.centre[1] + block.along[1] * l + block.across[1] * s];
        post(mesh, block, at, site.base, eaves, 0.08, posts);
      }
    }
  }
}

/** A canopy (a filling station's, or over a doorway): a flat roof with a deep painted edge, on a few posts down the middle. */
function buildCanopy(mesh: Painter, site: OutbuildingSite, blocks: RoofBlock[], random: () => number): void {
  const fascia = CANOPY_FASCIA[Math.floor(random() * CANOPY_FASCIA.length)];
  const top = site.ground + Math.max(3.4, Math.min(site.height, 6));
  const deep = 0.6;
  const roofTop = scale(linear('#d8d6cf'), 1);
  for (const block of blocks) {
    const hl = block.halfLength, hw = block.halfWidth;
    const p = (l: number, s: number, y: number) => blockPoint(block, l, s, y);
    const corners = [p(-hl, -hw, top), p(hl, -hw, top), p(hl, hw, top), p(-hl, hw, top)] as [V3, V3, V3, V3];
    mesh.quad(corners, [roofTop, roofTop, roofTop, roofTop], 'flat_roof',
      corners.map((c) => [c[0], c[2]] as Point), UP);
    const bottom = corners.map((c) => lower(c, deep)) as [V3, V3, V3, V3];
    const under = scale(linear('#f2efe6'), 0.62);
    mesh.quad(bottom, [under, under, under, under], 'trim', bottom.map((c) => [c[0], c[2]] as Point), DOWN);
    // The deep painted edge all round, lighter at the top.
    const edgeLow = scale(fascia, 0.86);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const mid: Point = [(corners[i][0] + corners[j][0]) / 2 - block.centre[0], (corners[i][2] + corners[j][2]) / 2 - block.centre[1]];
      const w = Math.hypot(corners[j][0] - corners[i][0], corners[j][2] - corners[i][2]);
      mesh.quad([bottom[i], bottom[j], corners[j], corners[i]], [edgeLow, edgeLow, fascia, fascia], 'trim',
        [[0, -bottom[i][1]], [w, -bottom[j][1]], [w, -top], [0, -top]], [mid[0], 0, mid[1]]);
    }
    // Posts down its middle, about every 8 metres.
    const count = Math.max(1, Math.round((hl * 2) / 8));
    for (let k = 0; k < count; k++) {
      const l = count === 1 ? 0 : -hl + hl * 2 * ((k + 0.5) / count);
      const at: Point = [block.centre[0] + block.along[0] * l, block.centre[1] + block.along[1] * l];
      post(mesh, block, at, site.base, top - deep, 0.18, POSTS[0]);
    }
  }
}

/**
 * A row of self-storage units: low painted walls with a roll-up door every 3 metres along both
 * long sides, under a ribbed metal roof.
 */
function buildStorage(mesh: Painter, site: OutbuildingSite, blocks: RoofBlock[], random: () => number): void {
  const wall = STORAGE_WALLS[Math.floor(random() * STORAGE_WALLS.length)];
  const roofs = STORAGE_YARDS[Math.max(0, storageYard(site.ring))].roofs;
  const roof = linear(roofs[Math.floor(random() * roofs.length)]);
  const door = UNIT_DOORS[Math.floor(random() * UNIT_DOORS.length)];
  const eaves = site.ground + STORAGE_EAVES;
  const wallLow = scale(wall, 0.82), wallHigh = scale(wall, 1.02, 0.02);
  for (const block of blocks) {
    const hl = block.halfLength, hw = block.halfWidth;
    const p = (l: number, s: number, y: number) => blockPoint(block, l, s, y);
    const rise = Math.min(hw * 0.14, 1.0);
    // Four walls, and the triangle under the roof at each end.
    const corners: Point[] = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]];
    let around = 0;
    for (let i = 0; i < 4; i++) {
      const [l0, s0] = corners[i], [l1, s1] = corners[(i + 1) % 4];
      const length = Math.hypot(l1 - l0, s1 - s0);
      const mid = p((l0 + l1) / 2, (s0 + s1) / 2, 0);
      const outward: V3 = [mid[0] - block.centre[0], 0, mid[2] - block.centre[1]];
      mesh.quad([p(l0, s0, site.base), p(l1, s1, site.base), p(l1, s1, eaves), p(l0, s0, eaves)], [wallLow, wallLow, wallHigh, wallHigh], 'trim',
        [[around, -site.base], [around + length, -site.base], [around + length, -eaves], [around, -eaves]], outward);
      around += length;
      if (s0 === s1) {
        // A long wall: roll-up doors along it, one for each unit.
        const units = Math.floor(length / UNIT_WIDTH);
        const dir: Point = [(l1 - l0) / length, 0];
        for (let u = 0; u < units; u++) {
          const l = l0 + dir[0] * ((u + 0.5) * (length / units));
          door3(mesh, block, l, s0, site.ground, door);
        }
      } else {
        const peak = p(l0, 0, eaves + rise);
        mesh.tri(p(l0, s0, eaves), p(l1, s1, eaves), peak, [wallHigh, wallHigh, wallHigh], 'trim',
          [[-hw, -eaves], [hw, -eaves], [0, -eaves - rise]], outward);
      }
    }
    metalRoof(mesh, block, eaves, 0.14, roof, scale(STORAGE_WALLS[0], 0.98));
  }
}

/** One roll-up door on the long wall at `s`, centred `l` along it: its frame, then the ribbed door. */
function door3(mesh: Painter, block: RoofBlock, l: number, s: number, ground: number, colour: RGB): void {
  const sign = Math.sign(s) || 1;
  const outward: V3 = [block.across[0] * sign, 0, block.across[1] * sign];
  const p = (dl: number, off: number, y: number) => blockPoint(block, l + dl, s + sign * off, y);
  const half = DOOR_WIDTH / 2, top = ground + DOOR_HEIGHT;
  const frame = scale(colour, 0.6);
  mesh.quad([p(-half - 0.08, 0.02, ground), p(half + 0.08, 0.02, ground), p(half + 0.08, 0.02, top + 0.1), p(-half - 0.08, 0.02, top + 0.1)],
    [frame, frame, frame, frame], 'trim', [[0, -ground], [DOOR_WIDTH, -ground], [DOOR_WIDTH, -top], [0, -top]], outward);
  const low = scale(colour, 0.88);
  // The siding tile's lapped boards read as the door's ribs.
  mesh.quad([p(-half, 0.04, ground), p(half, 0.04, ground), p(half, 0.04, top), p(-half, 0.04, top)], [low, low, colour, colour], 'siding',
    [[-half, -ground * 0.5], [half, -ground * 0.5], [half, -top * 0.5], [-half, -top * 0.5]], outward);
}
