import {
  DOWN, FASCIA, LIT_GLASS, Painter, UP, centroid, linear, lower, planRoof, pointInRing, scale,
  type HouseMesh, type KitTile, type Point, type RGB, type RoofBlock, type V3,
} from './houseKit';
import { seededRandom } from './random';

/**
 * The plain outbuildings of Pullman's apartment complexes, built in code from their real
 * outlines like the storybook houses (decision 0017): open carports (a ribbed metal roof on
 * posts), canopies (a flat roof on posts, such as a filling station's) and rows of self-storage
 * units (low walls lined with roll-up doors under a ribbed metal roof). Since decision 0018 also
 * the farm and field buildings: steel barns and sheds (ribbed metal walls with a darker band
 * along the foot, a big door at one end, a low metal roof) and glass greenhouses. Painted with
 * tiles of the shared sheet, with the painted light in the vertex colours. Since decision 0027
 * also the grandstand at Bailey-Brayton Field: rows of seats stepping up from the field.
 */

export type OutbuildingKind = 'carport' | 'canopy' | 'storage' | 'barn' | 'greenhouse' | 'tank' | 'grandstand';

/** Where an outbuilding stands. */
export interface OutbuildingSite {
  /** The outline, anticlockwise seen from above (as `footprint` gives it). */
  ring: Point[];
  /** The bottom of its posts or walls (a little below the lowest ground), and the highest ground under it. */
  base: number;
  ground: number;
  seed: number;
  /** Its height in the map data (metres), used by canopies and barns. */
  height: number;
  /** Its tag in the map data (a building tagged `barn` is painted barn red). */
  tag?: string;
}

/**
 * The self-storage yards, drawn round their rows of units: Terre View Storage among the
 * apartment complexes off NE Terre View Drive, and the storage yard on the west side of
 * town south of Old Wawawai Road. Unlabelled buildings inside are built as storage units.
 */
export const STORAGE_YARDS: readonly { outline: readonly Point[]; roofs: readonly string[] }[] = [
  // All white and pale grey roofs, as in photos of it.
  { outline: [[1405, -1565], [1470, -1565], [1470, -1460], [1405, -1460]], roofs: ['#eeede6', '#e2e4e2', '#f1eee4'] },
  // White roofs, for the few that weren't measured (see buildingFixes.ts).
  { outline: [[-1680, 2135], [-1530, 2135], [-1515, 2250], [-1530, 2300], [-1600, 2345], [-1680, 2345]], roofs: ['#eeede6', '#e2e4e2', '#f1eee4'] },
];

/**
 * WSU's farms east of campus (the research farms, barns and greenhouses either side of Grimes
 * Way and up to Airport Road): their unlabelled and industrial buildings are steel farm buildings.
 */
export const WSU_FARMS: readonly Point[] = [
  [1750, -200], [2500, -200], [2500, 720], [2080, 720], [1750, 450],
];

/**
 * Grandstands, found by the middle of their outline, with the point on the field they face. Checked
 * against the aerial photo: Bailey-Brayton Field's grandstand curves round home plate, with the
 * diamond to the north.
 */
export const GRANDSTANDS: readonly { at: Point; faces: Point }[] = [
  { at: [1650, -366], faces: [1652, -395] },
];

/** How far (metres) the middle of a grandstand's outline may be from its surveyed point. */
const GRANDSTAND_REACH = 3;

/** The point on the field a grandstand faces, or null if the outline isn't a grandstand. */
export function grandstandField(ring: Point[]): Point | null {
  const [x, z] = centroid(ring);
  return GRANDSTANDS.find(({ at }) => Math.abs(at[0] - x) <= GRANDSTAND_REACH && Math.abs(at[1] - z) <= GRANDSTAND_REACH)?.faces ?? null;
}

/** Tags for farm buildings, sheds, garages and warehouses, built as steel barns and sheds wherever they are. */
const BARN_TAGS = new Set(['barn', 'farm_auxiliary', 'shed', 'garage', 'garages', 'industrial', 'warehouse']);

/**
 * Which outbuilding a building is, if any: carports, roofs, greenhouses, barns and sheds by their
 * map tag, storage units and farm buildings by where they stand.
 */
export function outbuildingKind(kind: string, ring: Point[], shop: boolean, name = ''): OutbuildingKind | null {
  if (kind === 'stadium' && grandstandField(ring)) return 'grandstand';
  if (kind === 'carport') return 'carport';
  if (kind === 'roof') return 'canopy';
  if (kind === 'storage_tank') return 'tank';
  if (kind === 'greenhouse' || (kind === 'university' && /^greenhouse/i.test(name))) return 'greenhouse';
  if (BARN_TAGS.has(kind)) return 'barn';
  if (shop || (kind !== 'yes' && kind !== 'industrial')) return null;
  if (kind === 'yes' && inStorageYard(ring)) return 'storage';
  if (inWsuFarms(ring)) return 'barn';
  return null;
}

export function inWsuFarms(ring: Point[]): boolean {
  const x = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
  const z = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
  return pointInRing([x, z], WSU_FARMS as Point[]);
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
  else if (kind === 'barn') buildBarn(mesh, site, blocks, random);
  else if (kind === 'greenhouse') buildGreenhouse(mesh, site, blocks);
  else if (kind === 'tank') buildTank(mesh, site);
  else if (kind === 'grandstand') buildGrandstand(mesh, site, grandstandField(site.ring) ?? centroid(site.ring));
  else buildCanopy(mesh, site, blocks, random);
  return out;
}

/** A round concrete tank: pale concrete walls, a darker rim and a low tan dome of a roof. */
const TANK_WALL = linear('#cfc8b8');
const TANK_RIM = linear('#a9a291');
const TANK_ROOF = linear('#d6c6a4');
/** The most a tank's walls stand above the ground, its rim, and how far its roof rises to the middle (metres). */
const TANK_HEIGHT = 7;
const TANK_RIM_DEPTH = 0.5;
const TANK_DOME = 1.6;

/** A water tank, or any round tank: walls round its outline, a painted rim, and a shallow dome on top. */
function buildTank(mesh: Painter, site: OutbuildingSite): void {
  const ring = site.ring;
  const top = site.ground + Math.min(Math.max(site.height, 3), TANK_HEIGHT);
  const cx = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
  const cz = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
  const low = scale(TANK_WALL, 0.82);
  let along = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    const w = Math.hypot(x1 - x0, z1 - z0);
    const out: V3 = [(x0 + x1) / 2 - cx, 0, (z0 + z1) / 2 - cz];
    const rim = top - TANK_RIM_DEPTH;
    mesh.quad([[x0, site.base, z0], [x1, site.base, z1], [x1, rim, z1], [x0, rim, z0]], [low, low, TANK_WALL, TANK_WALL], 'stone',
      [[along, site.base], [along + w, site.base], [along + w, rim], [along, rim]], out);
    mesh.quad([[x0, rim, z0], [x1, rim, z1], [x1, top, z1], [x0, top, z0]], [TANK_RIM, TANK_RIM, TANK_RIM, TANK_RIM], 'trim',
      [[along, rim], [along + w, rim], [along + w, top], [along, top]], out);
    // The roof: one slice of the low dome, from the rim up to the middle.
    const peak: V3 = [cx, top + TANK_DOME, cz];
    mesh.tri([x0, top, z0], [x1, top, z1], peak, [TANK_ROOF, TANK_ROOF, scale(TANK_ROOF, 1.04, 0.02)], 'flat_roof',
      [[x0, z0], [x1, z1], [cx, cz]], UP);
    along += w;
  }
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
function metalRoof(mesh: Painter, block: RoofBlock, eaves: number, pitch: number, colour: RGB, edge: RGB, maxRise = 1.0): void {
  const hl = block.halfLength + ROOF_OVERHANG, hw = block.halfWidth + ROOF_OVERHANG;
  const rise = Math.min(block.halfWidth * pitch, maxRise);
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

/** Steel farm buildings: walls mostly white, cream or pale grey (a few barn red), a darker band along the foot, metal roofs. */
const BARN_WALLS = ['#f1efe6', '#e6e4dc', '#dcd8cc', '#cfc6b0', '#f1efe6', '#e6e4dc', '#dcd8cc', '#cfc6b0', '#f1efe6', '#a8463a'].map(linear);
const BARN_RED = linear('#a8463a');
/** How many of a barn's windows are lit after dark (someone working late, or a yard light). */
const BARN_LIT = 0.3;
const BARN_BANDS = ['#5e6b5a', '#7b4a3a', '#6d6d6a', '#3f5a6e', '#8a8378'].map(linear);
const BARN_ROOFS = ['#eeede6', '#dcdedc', '#c9cccc', '#eeede6', '#5f6f63', '#8a3b32', '#4a5360'].map(linear);
const BARN_DOORS = ['#eeede6', '#c9cccc', '#7b4a3a', '#5e6b5a'].map(linear);
/** A barn's roof: rise for each metre of its half-width, and the most it rises (metres). */
const BARN_PITCH = 0.27;
const BARN_MAX_RISE = 2.4;
/** A barn's side at least this long is broken up by posts and a loading door (metres). */
const LONG_BARN = 32;
/** The darker band along the foot of a barn's walls (metres). */
const BARN_BAND = 1.0;

/**
 * A steel barn or shed: ribbed metal walls with a darker band along the foot, a big roll-up
 * door in one end and a walk-in door beside it, a few small windows high on the long walls,
 * and a low ribbed metal roof.
 */
function buildBarn(mesh: Painter, site: OutbuildingSite, blocks: RoofBlock[], random: () => number): void {
  const wall = site.tag === 'barn' ? BARN_RED : BARN_WALLS[Math.floor(random() * BARN_WALLS.length)];
  const band = BARN_BANDS[Math.floor(random() * BARN_BANDS.length)];
  const roof = BARN_ROOFS[Math.floor(random() * BARN_ROOFS.length)];
  const doorColour = BARN_DOORS[Math.floor(random() * BARN_DOORS.length)];
  const wallLow = scale(wall, 0.84), wallHigh = scale(wall, 1.02, 0.02);
  blocks.forEach((block, index) => {
    const hl = block.halfLength, hw = block.halfWidth;
    const small = hl * hw * 4 < 60;
    const rise = Math.min(hw * BARN_PITCH, BARN_MAX_RISE);
    const eaves = site.ground + (small ? 2.6 : Math.min(7, Math.max(3.4, site.height - rise)));
    const p = (l: number, s: number, y: number) => blockPoint(block, l, s, y);
    const corners: Point[] = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]];
    for (let i = 0; i < 4; i++) {
      const [l0, s0] = corners[i], [l1, s1] = corners[(i + 1) % 4];
      const length = Math.hypot(l1 - l0, s1 - s0);
      const mid = p((l0 + l1) / 2, (s0 + s1) / 2, 0);
      const outward: V3 = [mid[0] - block.centre[0], 0, mid[2] - block.centre[1]];
      // Ribbed metal: the wood tile's planks, half size, standing up the wall.
      const ribs = (l: number, s: number, y: number, u: number): [V3, Point] => [p(l, s, y), [u * 0.5, -y]];
      const quad = (y0: number, y1: number, low: RGB, high: RGB, off: number) => {
        const n = (s: number) => s + Math.sign(s) * off, m = (l: number) => l + Math.sign(l) * off;
        const [a, ua] = ribs(s0 === s1 ? l0 : m(l0), s0 === s1 ? n(s0) : s0, y0, 0);
        const [b, ub] = ribs(s0 === s1 ? l1 : m(l1), s0 === s1 ? n(s1) : s1, y0, length);
        const [c, uc] = ribs(s0 === s1 ? l1 : m(l1), s0 === s1 ? n(s1) : s1, y1, length);
        const [d, ud] = ribs(s0 === s1 ? l0 : m(l0), s0 === s1 ? n(s0) : s0, y1, 0);
        mesh.quad([a, b, c, d], [low, low, high, high], 'wood', [ua, ub, uc, ud], outward);
      };
      quad(site.base, eaves, wallLow, wallHigh, 0);
      quad(site.base, site.ground + BARN_BAND, scale(band, 0.8), band, 0.03);
      if (s0 !== s1) {
        // An end: the triangle under the roof, and (at the first end of the main block) the doors.
        const peak = p(l0, 0, eaves + rise);
        mesh.tri(p(l0, s0, eaves), p(l1, s1, eaves), peak, [wallHigh, wallHigh, wallHigh], 'wood',
          [[0, -eaves], [length * 0.5, -eaves], [length * 0.25, -eaves - rise]], outward);
        if (index === 0 && l0 < 0) endDoors(mesh, block, -hl, hw, site.ground, eaves, doorColour, small);
      } else if (!small && length >= 8) {
        // Small windows high on the long walls, about every 8 metres.
        const count = Math.floor(length / 8);
        const dir: Point = [block.along[0], block.along[1]];
        const out: Point = [outward[0] / (Math.hypot(outward[0], outward[2]) || 1), outward[2] / (Math.hypot(outward[0], outward[2]) || 1)];
        if (index === 0 && length >= LONG_BARN) longBarnSide(mesh, (k) => p(-hl + (k * length) / count, s0, 0), count, dir, out, site, eaves, wall, s0 < 0 ? doorColour : null);
        for (let k = 0; k < count; k++) {
          const l = -hl + ((k + 0.5) * length) / count;
          const centre = p(l, s0 + Math.sign(s0) * 0.01, 0);
          mesh.window([centre[0], centre[2]], dir, out, 1.0, eaves - 1.5, 0.8, scale(wall, 1.05), random() < BARN_LIT);
        }
      }
    }
    metalRoof(mesh, block, eaves, BARN_PITCH, roof, scale(wall, 1.0), BARN_MAX_RISE);
  });
}

/** A long barn's side: steel posts between the windows, and (given a colour) a roll-up loading door in the bay beside the middle. */
function longBarnSide(mesh: Painter, at: (bay: number) => V3, bays: number, dir: Point, out: Point, site: OutbuildingSite, eaves: number, wall: RGB, door: RGB | null): void {
  const spot = (k: number): Point => { const [x, , z] = at(k); return [x, z]; };
  const doorAt = Math.floor(bays / 2), height = Math.min(3.6, eaves - site.ground - 0.4);
  for (let k = 1; k < bays; k++) {
    if (door && k === doorAt) continue;
    mesh.panel(spot(k), dir, out, 0.06, 0.13, site.base, eaves - 0.05, scale(wall, 0.78), 'trim');
  }
  if (!door || height < 2) return;
  mesh.panel(spot(doorAt), dir, out, 0.06, 1.95, site.base, site.ground + height + 0.15, scale(door, 0.6), 'trim');
  mesh.panel(spot(doorAt), dir, out, 0.085, 1.8, site.ground, site.ground + height, door, 'siding');
}

/** A barn's end doors: a big roll-up door in the middle (a garage door on a small shed) and a walk-in door beside it. */
function endDoors(mesh: Painter, block: RoofBlock, l: number, hw: number, ground: number, eaves: number, colour: RGB, small: boolean): void {
  const outward: Point = [-block.along[0], -block.along[1]];
  const dir: Point = [-block.across[0], -block.across[1]];
  const at = (s: number): Point => {
    const q = blockPoint(block, l, s, 0);
    return [q[0], q[2]];
  };
  const width = small ? Math.min(2.6, hw * 2 - 0.6) : Math.min(4.8, hw * 2 * 0.5);
  const height = small ? Math.min(2.2, eaves - ground - 0.3) : Math.min(4.2, eaves - ground - 0.5);
  if (width < 1.2 || height < 1.6) return;
  const frame = scale(colour, 0.6);
  mesh.panel(at(0), dir, outward, 0.03, width / 2 + 0.1, ground, ground + height + 0.12, frame, 'trim');
  // The siding tile's lapped boards read as the door's ribs.
  mesh.panel(at(0), dir, outward, 0.05, width / 2, ground, ground + height, colour, 'siding');
  const walk = width / 2 + 1.0;
  if (!small && walk + 0.6 < hw) {
    mesh.panel(at(walk), dir, outward, 0.03, 0.55, ground, ground + 2.25, frame, 'trim');
    mesh.panel(at(walk), dir, outward, 0.05, 0.45, ground, ground + 2.1, scale(colour, 0.7), 'wood');
  }
}

/** Greenhouse glass (painted plainly, so it never glows like a lit window) and its white frames. */
const GREENHOUSE_GLASS = linear('#d3e3dc');
const GREENHOUSE_FRAME = linear('#f7f5ee');
const KNEE_WALL = linear('#b9b4a8');
/** A greenhouse's walls, the low wall at their foot, and the width of one span of its roof (metres). */
const GREENHOUSE_EAVES = 2.8;
const KNEE = 0.6;
const SPAN = 7;

/**
 * A glass greenhouse: a low wall at the foot, glass walls with white frames every 3 metres, and
 * a glass roof; a wide one has several spans side by side, each with its own ridge.
 */
function buildGreenhouse(mesh: Painter, site: OutbuildingSite, blocks: RoofBlock[]): void {
  const eaves = site.ground + GREENHOUSE_EAVES;
  const glassLow = scale(GREENHOUSE_GLASS, 0.9), glassHigh = scale(GREENHOUSE_GLASS, 1.05);
  for (const block of blocks) {
    const hl = block.halfLength, hw = block.halfWidth;
    const p = (l: number, s: number, y: number) => blockPoint(block, l, s, y);
    const spans = Math.max(1, Math.round((hw * 2) / SPAN));
    const span = (hw * 2) / spans;
    const rise = span * 0.4;
    const corners: Point[] = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]];
    for (let i = 0; i < 4; i++) {
      const [l0, s0] = corners[i], [l1, s1] = corners[(i + 1) % 4];
      const length = Math.hypot(l1 - l0, s1 - s0);
      const mid = p((l0 + l1) / 2, (s0 + s1) / 2, 0);
      const outward: V3 = [mid[0] - block.centre[0], 0, mid[2] - block.centre[1]];
      const out2: Point = [outward[0] / (Math.hypot(outward[0], outward[2]) || 1), outward[2] / (Math.hypot(outward[0], outward[2]) || 1)];
      const dir: Point = [(p(l1, s1, 0)[0] - p(l0, s0, 0)[0]) / length, (p(l1, s1, 0)[2] - p(l0, s0, 0)[2]) / length];
      const knee = site.ground + KNEE;
      mesh.quad([p(l0, s0, site.base), p(l1, s1, site.base), p(l1, s1, knee), p(l0, s0, knee)], [scale(KNEE_WALL, 0.8), scale(KNEE_WALL, 0.8), KNEE_WALL, KNEE_WALL], 'stone',
        [[0, -site.base], [length, -site.base], [length, -knee], [0, -knee]], outward);
      mesh.quad([p(l0, s0, knee), p(l1, s1, knee), p(l1, s1, eaves), p(l0, s0, eaves)], [glassLow, glassLow, glassHigh, glassHigh], 'trim',
        [[0, -knee], [length, -knee], [length, -eaves], [0, -eaves]], outward);
      // White frames up the wall, about every 3 metres.
      const bars = Math.max(1, Math.round(length / 3));
      for (let k = 0; k <= bars; k++) {
        const t = (k / bars) * length;
        const at: Point = [p(l0, s0, 0)[0] + dir[0] * t, p(l0, s0, 0)[2] + dir[1] * t];
        mesh.panel(at, dir, out2, 0.03, 0.06, knee, eaves, GREENHOUSE_FRAME, 'trim');
      }
      if (s0 !== s1) {
        // An end: a glass gable for each span.
        for (let j = 0; j < spans; j++) {
          const a = -hw + j * span, b = a + span;
          const sa = s0 < 0 ? a : -a, sb = s0 < 0 ? b : -b;
          mesh.tri(p(l0, sa, eaves), p(l0, sb, eaves), p(l0, (sa + sb) / 2, eaves + rise), [glassHigh, glassHigh, glassHigh], 'trim',
            [[0, -eaves], [span, -eaves], [span / 2, -eaves - rise]], outward);
        }
      }
    }
    for (let j = 0; j < spans; j++) {
      const a = -hw + j * span, c = a + span / 2, b = a + span;
      const slope = Math.hypot(span / 2, rise);
      for (const [edge, side] of [[a, -1], [b, 1]] as const) {
        const e0 = p(-hl, edge, eaves), e1 = p(hl, edge, eaves), r1 = p(hl, c, eaves + rise), r0 = p(-hl, c, eaves + rise);
        mesh.quad([e0, e1, r1, r0], [glassLow, glassLow, glassHigh, glassHigh], 'trim',
          [[-hl, slope], [hl, slope], [hl, 0], [-hl, 0]], [block.across[0] * side, 1, block.across[1] * side]);
        // Frames down the slope, every 3 metres, and along the ridge.
        const bars = Math.max(1, Math.round((hl * 2) / 3));
        for (let k = 0; k <= bars; k++) {
          const l = -hl + (k / bars) * hl * 2;
          const w = 0.06;
          mesh.quad([lower(p(l - w, edge, eaves), -0.03), lower(p(l + w, edge, eaves), -0.03), lower(p(l + w, c, eaves + rise), -0.03), lower(p(l - w, c, eaves + rise), -0.03)],
            [GREENHOUSE_FRAME, GREENHOUSE_FRAME, GREENHOUSE_FRAME, GREENHOUSE_FRAME], 'trim', [[0, 0], [0.12, 0], [0.12, slope], [0, slope]],
            [block.across[0] * side, 1, block.across[1] * side]);
        }
      }
    }
  }
}

/**
 * A grandstand's rows of seats stepping up from the field (decision 0027): how many rows, the
 * front wall's height above the ground and each row's rise (metres).
 */
const STAND_ROWS = 12;
const STAND_FRONT = 1.4;
const STAND_RISE = 0.55;
/** How far the back wall stands above the top row, and the shade roof above that (metres). */
const STAND_PARAPET = 1.0;
const SHADE_HEIGHT = 3.4;
/** The press box: its height above the parapet, and how far back across the rows it stands (0 front, 1 back). */
const PRESS_BOX_HEIGHT = 2.4;
const PRESS_BOX_AT = 0.78;
const STAND_CONCRETE = linear('#ddd6c6');
/** Crimson and grey rows, in turn: WSU's colours. */
const STAND_SEATS = [linear('#a3283a'), linear('#b8b2a6')];
const STAND_WALL = linear('#cfc5b0');
const STAND_WALL_BAND = linear('#a3283a');
const PRESS_BOX = linear('#f1ece0');
const SHADE_ROOF = linear('#4d535e');
const STAND_POST = linear('#e9e4d8');

/**
 * A grandstand round a ball field, from its outline: the side of the outline nearer `field` is the
 * front, its far side the back. Rows of crimson and grey seats step up from a low front wall to a
 * tall back wall, with a press box and a dark shade roof on posts over the middle third.
 */
function buildGrandstand(mesh: Painter, site: OutbuildingSite, field: Point): void {
  const [front, back] = standSides(site.ring, field);
  // Evenly spaced points along the front and the back, about 4 m apart, matched across the stand.
  const samples = Math.max(8, Math.round(Math.max(chainLength(front), chainLength(back)) / 4));
  const a = resample(front, samples), b = resample(back, samples);
  /** The point a fraction `t` of the way across the stand (0 front, 1 back) at sample `i`. */
  const at = (i: number, t: number): Point => [a[i][0] + (b[i][0] - a[i][0]) * t, a[i][1] + (b[i][1] - a[i][1]) * t];
  const p3 = (p: Point, y: number): V3 => [p[0], y, p[1]];
  const rowTop = (k: number) => site.ground + STAND_FRONT + k * STAND_RISE;
  const top = rowTop(STAND_ROWS - 1);
  // The painted light: a little darker near the ground.
  const lit = (c: RGB, y: number) => scale(c, 0.8 + 0.2 * Math.min(1, Math.max(0, (y - site.base) / (top - site.base))));
  /** Towards the field, across the stand between samples `i` and `i + 1`. */
  const towardsField = (i: number): V3 => {
    const j = Math.min(i + 1, samples - 1);
    return [(a[i][0] + a[j][0] - b[i][0] - b[j][0]) / 2, 0, (a[i][1] + a[j][1] - b[i][1] - b[j][1]) / 2];
  };
  const away = (v: V3): V3 => [-v[0], 0, -v[2]];

  /** A flat strip across the stand between samples i and i + 1, from t0 to t1, at height y. */
  const tread = (i: number, t0: number, t1: number, y: number, colour: RGB, tile: KitTile) => {
    const c = lit(colour, y);
    const corners = [at(i, t0), at(i + 1, t0), at(i + 1, t1), at(i, t1)];
    mesh.quad([p3(corners[0], y), p3(corners[1], y), p3(corners[2], y), p3(corners[3], y)], [c, c, c, c], tile, corners, UP);
  };
  /** An upright face along the stand between samples i and i + 1, at t, from y0 up to y1, facing `facing`. */
  let along = 0;
  const upright = (i: number, t: number, y0: number, y1: number, colour: RGB, tile: KitTile, facing: V3) => {
    const p = at(i, t), q = at(i + 1, t);
    const w = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const low = lit(colour, y0), high = lit(colour, y1);
    mesh.quad([p3(p, y0), p3(q, y0), p3(q, y1), p3(p, y1)], [low, low, high, high], tile,
      [[along, y0], [along + w, y0], [along + w, y1], [along, y1]], facing);
  };

  for (let i = 0; i < samples - 1; i++) {
    const forward = towardsField(i);
    // The low front wall, then each row: a step up, a concrete walkway and a row of seats behind it.
    upright(i, 0, site.base, rowTop(0), STAND_WALL, 'stone', forward);
    for (let k = 0; k < STAND_ROWS; k++) {
      const t0 = k / STAND_ROWS, t1 = (k + 1) / STAND_ROWS, y = rowTop(k);
      if (k > 0) upright(i, t0, rowTop(k - 1), y, STAND_SEATS[k % 2], 'trim', forward);
      tread(i, t0, (t0 + t1) / 2, y, STAND_CONCRETE, 'trim');
      tread(i, (t0 + t1) / 2, t1, y, STAND_SEATS[k % 2], 'trim');
    }
    // The tall back wall with a crimson band along its top, and the parapet's inner face above the top row.
    upright(i, 1, site.base, top + STAND_PARAPET - 0.8, STAND_WALL, 'stone', away(forward));
    upright(i, 1, top + STAND_PARAPET - 0.8, top + STAND_PARAPET, STAND_WALL_BAND, 'trim', away(forward));
    upright(i, 1, top, top + STAND_PARAPET, STAND_WALL, 'stone', forward);
    const [x0, z0] = at(i, 0), [x1, z1] = at(i + 1, 0);
    along += Math.hypot(x1 - x0, z1 - z0);
  }

  // The two ends: the stepped side of the rows, from the ground up, and the end of the parapet.
  for (const end of [0, samples - 1]) {
    const next = end === 0 ? 1 : samples - 2;
    const out: V3 = [a[end][0] - a[next][0], 0, a[end][1] - a[next][1]];
    const width = Math.hypot(b[end][0] - a[end][0], b[end][1] - a[end][1]);
    for (let k = 0; k < STAND_ROWS; k++) {
      const t0 = k / STAND_ROWS, t1 = (k + 1) / STAND_ROWS, y = rowTop(k);
      const p = at(end, t0), q = at(end, t1);
      mesh.quad([p3(p, site.base), p3(q, site.base), p3(q, y), p3(p, y)],
        [lit(STAND_WALL, site.base), lit(STAND_WALL, site.base), lit(STAND_WALL, y), lit(STAND_WALL, y)], 'stone',
        [[t0 * width, site.base], [t1 * width, site.base], [t1 * width, y], [t0 * width, y]], out);
    }
    const p = at(end, 0.99), q = at(end, 1);
    mesh.quad([p3(p, top), p3(q, top), p3(q, top + STAND_PARAPET), p3(p, top + STAND_PARAPET)],
      [STAND_WALL, STAND_WALL, STAND_WALL, STAND_WALL], 'stone', [[0, top], [0.1, top], [0.1, top + 1], [0, top + 1]], out);
  }

  // The middle third: a press box on the top rows, and a dark shade roof on posts over the upper rows.
  const from = Math.floor(samples / 3), to = Math.ceil((samples * 2) / 3) - 1;
  const middle = Math.floor((from + to) / 2);
  const roofY = top + SHADE_HEIGHT;
  const boxBottom = top + STAND_PARAPET, boxTop = boxBottom + PRESS_BOX_HEIGHT;
  const postBlock = boundingBlock(site.ring);
  for (let i = from; i < to; i++) {
    const forward = towardsField(i);
    if (Math.abs(i - middle) <= 1) {
      upright(i, PRESS_BOX_AT, rowTop(Math.floor(STAND_ROWS * PRESS_BOX_AT)), boxBottom + 0.5, PRESS_BOX, 'trim', forward);
      upright(i, PRESS_BOX_AT, boxBottom + 0.5, boxTop - 0.3, LIT_GLASS, 'glass', forward);
      upright(i, PRESS_BOX_AT, boxTop - 0.3, boxTop, PRESS_BOX, 'trim', forward);
    }
    // The roof slopes a little up towards the field, reaching out over the upper half of the rows.
    const roof = [at(i, 0.45), at(i + 1, 0.45), at(i + 1, 1.04), at(i, 1.04)];
    const raised = scale(SHADE_ROOF, 1.08, 0.02);
    mesh.quad([p3(roof[0], roofY + 0.5), p3(roof[1], roofY + 0.5), p3(roof[2], roofY), p3(roof[3], roofY)],
      [raised, raised, SHADE_ROOF, SHADE_ROOF], 'flat_roof', roof, UP);
    mesh.quad([p3(roof[3], roofY), p3(roof[2], roofY), p3(roof[1], roofY + 0.5), p3(roof[0], roofY + 0.5)].map((v) => lower(v, 0.08)) as [V3, V3, V3, V3],
      [UNDERSIDE, UNDERSIDE, UNDERSIDE, UNDERSIDE], 'iron', roof, DOWN);
    mesh.quad([p3(roof[0], roofY + 0.5), p3(roof[1], roofY + 0.5), p3(roof[1], roofY + 0.5 - FASCIA * 2), p3(roof[0], roofY + 0.5 - FASCIA * 2)],
      [FASCIA_CREAM, FASCIA_CREAM, FASCIA_CREAM, FASCIA_CREAM], 'trim', [[0, 0], [1, 0], [1, 0.3], [0, 0.3]], forward);
    if ((i - from) % 2 === 0) post(mesh, postBlock, at(i, 0.97), top, roofY, 0.12, STAND_POST);
  }
}

/** The cream board along the front edge of the grandstand's shade roof, like the painted roofs' edges. */
const FASCIA_CREAM = linear('#f2ead6');

/** Splits a stand's outline into its front (nearer `field`) and back, both running the same way along it. */
export function standSides(ring: Point[], field: Point): [Point[], Point[]] {
  const distance = ring.map(([x, z]) => Math.hypot(x - field[0], z - field[1]));
  // The front and back are told apart at the biggest jump in distance from the field.
  const sorted = [...distance].sort((p, q) => p - q);
  let cut = sorted[0], gap = -1;
  for (let k = 1; k < sorted.length; k++) {
    if (sorted[k] - sorted[k - 1] > gap) { gap = sorted[k] - sorted[k - 1]; cut = (sorted[k] + sorted[k - 1]) / 2; }
  }
  const near = distance.map((d) => d < cut);
  // Walk round the outline from its first front corner after a back one.
  const start = near.findIndex((n, i) => n && !near[(i - 1 + near.length) % near.length]);
  const order = ring.map((_, k) => (start + k) % ring.length);
  const front = order.filter((i) => near[i]).map((i) => ring[i]);
  const back = order.filter((i) => !near[i]).map((i) => ring[i]).reverse();
  return [front, back];
}

function chainLength(chain: Point[]): number {
  let length = 0;
  for (let i = 1; i < chain.length; i++) length += Math.hypot(chain[i][0] - chain[i - 1][0], chain[i][1] - chain[i - 1][1]);
  return length;
}

/** `count` points spaced evenly along a chain of points, from its first point to its last. */
function resample(chain: Point[], count: number): Point[] {
  if (chain.length < 2) return Array.from({ length: count }, () => chain[0]);
  const total = chainLength(chain);
  const out: Point[] = [];
  let i = 0, before = 0;
  const step = (j: number) => Math.hypot(chain[j + 1][0] - chain[j][0], chain[j + 1][1] - chain[j][1]);
  for (let k = 0; k < count; k++) {
    const want = (total * k) / (count - 1);
    while (i < chain.length - 2 && before + step(i) < want) { before += step(i); i++; }
    const f = Math.min(1, Math.max(0, (want - before) / (step(i) || 1)));
    out.push([chain[i][0] + (chain[i + 1][0] - chain[i][0]) * f, chain[i][1] + (chain[i + 1][1] - chain[i][1]) * f]);
  }
  return out;
}
