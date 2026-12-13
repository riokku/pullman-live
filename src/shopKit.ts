import * as THREE from 'three';
import {
  DOWN, Painter, UP, frontWall, linear, scale, signedArea,
  type HouseMesh, type KitTile, type Point, type RGB, type V3,
} from './houseKit';
import { seededRandom } from './random';
import { paintSign, signBoards, signColours } from './shopSigns';

/**
 * Storybook shops, offices, schools, the hospital and the dormitories, built in code from their
 * real outlines (decision 0019), for the buildings that have no hand-made model. Flat roofs behind
 * a parapet with a painted cornice, as most of Pullman's are; painted stucco, brick or siding
 * walls; rows of framed windows on each floor; and on a shop's street side, big shop windows under
 * an awning. Painted with tiles of the shared sheet, with the painted light in the vertex colours.
 */

export type BlockStyle = 'shop' | 'office' | 'school' | 'hospital' | 'dorm';

/** Where a block stands. */
export interface BlockSite {
  /** The outline, anticlockwise seen from above (as `footprint` gives it). */
  ring: Point[];
  /** The bottom of its walls (a little below the lowest ground), and the highest ground under it. */
  base: number;
  ground: number;
  /** Its height in the map data (metres). */
  height: number;
  seed: number;
  /** The nearest point of a street, so the shop windows face it (null: none nearby). */
  street: Point | null;
  style: BlockStyle;
  /**
   * The names to put up over a shop's front (decision 0024): its shops' names where they are (the
   * pins inside it), or its own name with no place (null), which goes in the middle.
   */
  names?: { text: string; at: Point | null }[];
}

/**
 * Which kind of block a building is, from its tag in the map data; null if the kit doesn't build
 * it. Any other building with a shop pin inside is a shop.
 */
export function blockStyle(kind: string, commercialSized: boolean, pinned = false): BlockStyle | null {
  switch (kind) {
    case 'retail': case 'supermarket': return 'shop';
    // "Commercial" in the map data is business premises: offices, as at Schweitzer Engineering.
    // A business with a shop pin inside has a shop front (Domino's, Merry Cellars; decision 0024).
    case 'commercial': return pinned ? 'shop' : 'office';
    case 'office': case 'civic': case 'public': case 'government': return 'office';
    case 'school': case 'college': case 'kindergarten': case 'university': return 'school';
    case 'hospital': return 'hospital';
    case 'dormitory': case 'hotel': return 'dorm';
    // Big unlabelled buildings are offices (windows all round); small ones only with a shop pin.
    case 'yes': return pinned ? 'shop' : commercialSized ? 'office' : null;
    default: return pinned ? 'shop' : null;
  }
}

interface Finish { tile: KitTile; colours: string[] }

/** Each style's walls: the tile and its colours. */
const WALLS: Record<BlockStyle, Finish[]> = {
  // Mostly painted stucco, as along Bishop Boulevard; some brick.
  shop: [
    { tile: 'trim', colours: ['#efe2c6', '#e8d2b0', '#dfe3d6', '#f2e8d8', '#d8c3a5', '#c9d6cf'] },
    { tile: 'trim', colours: ['#efe2c6', '#e8d2b0', '#dfe3d6', '#f2e8d8', '#d8c3a5', '#c9d6cf'] },
    { tile: 'brick', colours: ['#b8735a', '#a8634e', '#c48a6a'] },
  ],
  office: [
    { tile: 'trim', colours: ['#e9e3d6', '#dcd6c8', '#cfd8d6'] },
    { tile: 'brick', colours: ['#b06a52', '#9c5e4a', '#c08868'] },
    { tile: 'siding', colours: ['#d8cdb4', '#bcc9c4', '#e0d6c0'] },
  ],
  school: [{ tile: 'brick', colours: ['#b8735a', '#a8634e', '#c48a6a', '#b07c62'] }],
  hospital: [{ tile: 'trim', colours: ['#efe9dc', '#e6e2d8'] }],
  dorm: [{ tile: 'brick', colours: ['#b06a52', '#a8634e', '#b8826a'] }],
};
const CORNICES = ['#f4ecd8', '#fbf7ee', '#e8dcc0', '#6b4b36'].map(linear);
const AWNINGS = ['#b8433a', '#2f5a4c', '#34506e', '#c49a35', '#6f2f45', '#3d6b6b', '#d06a3a'].map(linear);
const ROOFS = ['#e9e8e2', '#dddcd5', '#d2d1cb', '#c4c2bc', '#5d5f62'].map(linear);
const ROOFTOP_UNITS = linear('#b9bcbd');

/** How tall each floor is, and how far apart the windows are, for each style (metres). */
const FLOOR: Record<BlockStyle, number> = { shop: 4.2, office: 3.8, school: 4.2, hospital: 4.2, dorm: 3.2 };
const WINDOW_EVERY: Record<BlockStyle, number> = { shop: 3.4, office: 3.0, school: 3.0, hospital: 3.0, dorm: 2.8 };
const WINDOW_SIZE: Record<BlockStyle, [number, number]> = {
  shop: [1.3, 1.5], office: [1.8, 1.7], school: [2.4, 1.9], hospital: [2.0, 1.6], dorm: [1.1, 1.45],
};
/** How many rooms are lit after dark, by style. */
const LIT: Record<BlockStyle, number> = { shop: 0.35, office: 0.3, school: 0.15, hospital: 0.6, dorm: 0.6 };
/** The parapet above the roof, and the painted cornice along its top (metres). */
const PARAPET = 0.8;
const CORNICE = 0.3;
/** Shop windows on the street side: their sill and top, the awning's depth (metres). */
const SHOP_SILL = 0.45;
const SHOP_TOP = 3.0;
const AWNING_DEPTH = 1.3;
/** The shortest wall a shop front goes on, if the shop has one that long (metres). */
const SHOP_FRONT_MIN = 4.5;
/** The bottom of a shop's name board: just above its awning (metres above the ground). */
const SIGN_BOTTOM = SHOP_TOP + 0.68;

/** How high a block's flat roof stands above the highest ground under it (metres): the parapet rises above it. */
export function blockRoof(style: BlockStyle, height: number): number {
  return Math.max(height, blockFloors(style, height) * FLOOR[style] + 0.4);
}

/** Where holiday lights hang on a block: just under its cornice, above the roof. */
export function blockLights(style: BlockStyle, height: number): number {
  return blockRoof(style, height) + PARAPET - CORNICE;
}

/** How many floors a block has, from its height in the map data. */
export function blockFloors(style: BlockStyle, height: number): number {
  return Math.max(1, Math.floor((height + 0.6) / FLOOR[style]));
}

export function buildBlock(site: BlockSite): HouseMesh {
  const out: HouseMesh = { positions: [], colours: [], painted: [], paintedUv: [] };
  const mesh = new Painter(out);
  const random = seededRandom(site.seed ^ 0x5b10c);
  const { ring, base, ground, style } = site;
  const finishes = WALLS[style];
  const finish = finishes[Math.floor(random() * finishes.length)];
  const wall = linear(finish.colours[Math.floor(random() * finish.colours.length)]);
  const cornice = CORNICES[Math.floor(random() * CORNICES.length)];
  const roof = ROOFS[Math.floor(random() * ROOFS.length)];
  const awning = AWNINGS[Math.floor(random() * AWNINGS.length)];
  const floors = blockFloors(style, site.height);
  const roofY = ground + blockRoof(style, site.height);
  const top = roofY + PARAPET;
  // A shop front needs a wall wide enough for its windows, door and name board; a cut corner won't do.
  const front = style !== 'shop' ? -1 : [frontWall(ring, site.street, SHOP_FRONT_MIN), frontWall(ring, site.street)].find((wall) => wall >= 0) ?? -1;
  const area = Math.abs(signedArea(ring));
  const wallLow = scale(wall, 0.82), wallHigh = scale(wall, 1.03, 0.02);

  let around = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    const length = Math.hypot(x1 - x0, z1 - z0);
    if (length < 1e-3) continue;
    const dir: Point = [(x1 - x0) / length, (z1 - z0) / length];
    const outward: Point = [-dir[1], dir[0]];
    const out3: V3 = [outward[0], 0, outward[1]];
    // The wall, up past the roof to the top of the parapet; the parapet's inside face; the cornice.
    mesh.quad([[x0, base, z0], [x1, base, z1], [x1, top, z1], [x0, top, z0]], [wallLow, wallLow, wallHigh, wallHigh], finish.tile,
      [[around, -base], [around + length, -base], [around + length, -top], [around, -top]], out3);
    const inside: V3 = [-outward[0], 0, -outward[1]];
    const ins = (x: number, z: number): [number, number] => [x - outward[0] * 0.25, z - outward[1] * 0.25];
    const [ix0, iz0] = ins(x0, z0), [ix1, iz1] = ins(x1, z1);
    mesh.quad([[ix0, roofY, iz0], [ix1, roofY, iz1], [ix1, top, iz1], [ix0, top, iz0]], [scale(wall, 0.7), scale(wall, 0.7), scale(wall, 0.85), scale(wall, 0.85)], finish.tile,
      [[around, -roofY], [around + length, -roofY], [around + length, -top], [around, -top]], inside);
    const mid: Point = [(x0 + x1) / 2, (z0 + z1) / 2];
    mesh.panel(mid, dir, outward, 0.06, length / 2 + 0.06, top - CORNICE, top + 0.04, cornice, 'trim');
    mesh.quad([[x0, top + 0.04, z0], [x1, top + 0.04, z1], [ix1, top + 0.04, iz1], [ix0, top + 0.04, iz0]], [cornice, cornice, cornice, cornice], 'trim',
      [[0, 0], [length, 0], [length, 0.25], [0, 0.25]], UP);
    around += length;
    if (length < 2.5) continue;

    if (i === front) {
      shopFront(mesh, { start: [x0, z0], dir, outward, length, ground, wall, awning, cornice, random, upper: floors });
      if (site.names?.length) {
        // The boards go above the awning, under the cornice and the upper floors' windows.
        const signTop = Math.min(top - CORNICE - 0.08, floors > 1 ? ground + FLOOR.shop + 0.9 - 0.25 : Infinity);
        const one = new Set(site.names.map((name) => name.text.trim().toLowerCase())).size === 1;
        // A big store's one name goes over its entrance; several shops share the whole front.
        const [from, to] = length > 40 && one ? [length / 2 - 7, length / 2 + 7] : [0.6, length - 0.6];
        const names = site.names.map(({ text, at }) => ({
          text, at: at ? (at[0] - x0) * dir[0] + (at[1] - z0) * dir[1] : length / 2,
        }));
        const signRandom = seededRandom(site.seed ^ 0x519e5);
        const colours = signColours(awning, signRandom);
        for (const board of signBoards(names, from, to, ground + SIGN_BOTTOM, signTop, length > 40)) {
          paintSign(mesh, board, [x0, z0], dir, outward, colours, signRandom);
        }
      }
      // Upper floors above the shop windows.
      for (let f = 1; f < floors; f++) windowRow(mesh, [x0, z0], dir, outward, length, ground + f * FLOOR[style] + 0.9, style, cornice, random);
      continue;
    }
    // A big shop's other walls are blank (the backs and sides of the stores); a small one's have a few windows.
    if (style === 'shop' && area > 900) continue;
    for (let f = 0; f < floors; f++) windowRow(mesh, [x0, z0], dir, outward, length, ground + f * FLOOR[style] + 0.9, style, cornice, random);
    // Painted bands between the floors.
    for (let f = 1; f < floors; f++) {
      const y = ground + f * FLOOR[style];
      mesh.panel(mid, dir, outward, 0.02, length / 2, y - 0.1, y + 0.1, scale(cornice, 0.92), 'trim');
    }
  }

  // The flat roof inside the parapet, with a few rooftop units on a big one.
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
  const roofHigh = scale(roof, 1.02), roofLow = scale(roof, 0.92);
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const corner = (k: number): V3 => [contour[k].x, roofY, contour[k].y];
    mesh.tri(corner(a), corner(b), corner(c), [roofHigh, roofLow, roofHigh], 'flat_roof',
      [[contour[a].x, contour[a].y], [contour[b].x, contour[b].y], [contour[c].x, contour[c].y]], UP);
  }
  const units = area < 250 ? 0 : Math.min(5, 1 + Math.floor(area / 1500));
  for (let k = 0; k < units; k++) {
    const spot = pointInside(ring, random);
    if (spot) rooftopUnit(mesh, spot, roofY, 1.6 + random() * 1.4, 1.2 + random() * 0.8, 0.9 + random() * 0.6);
  }
  return out;
}

/** A row of framed windows along a wall, on the floor whose sills are at `sill`. */
function windowRow(mesh: Painter, start: Point, dir: Point, outward: Point, length: number, sill: number, style: BlockStyle, trim: RGB, random: () => number): void {
  const [width, height] = WINDOW_SIZE[style];
  const slots = Math.floor(length / WINDOW_EVERY[style]);
  for (let k = 0; k < slots; k++) {
    const t = ((k + 0.5) * length) / slots;
    if (t < width / 2 + 0.5 || length - t < width / 2 + 0.5) continue;
    mesh.window([start[0] + dir[0] * t, start[1] + dir[1] * t], dir, outward, width, sill, height, trim, random() < LIT[style]);
  }
}

interface ShopFront {
  start: Point; dir: Point; outward: Point; length: number; ground: number;
  wall: RGB; awning: RGB; cornice: RGB; random: () => number; upper: number;
}

/**
 * A shop's street side: big shop windows between narrow piers, a door in the middle, and a
 * coloured awning above them (on a big store, over the entrance only).
 */
function shopFront(mesh: Painter, f: ShopFront): void {
  const { start, dir, outward, length, ground } = f;
  const big = length > 40;
  // A big store's entrance: the middle 14 m. A small shop: the whole front.
  const from = big ? length / 2 - 7 : 0.6, to = big ? length / 2 + 7 : length - 0.6;
  const run = to - from;
  if (run < 2) return;
  const bays = Math.max(1, Math.round(run / 3));
  const bay = run / bays;
  const doorBay = Math.floor(bays / 2);
  for (let k = 0; k < bays; k++) {
    const t = from + (k + 0.5) * bay;
    const centre: Point = [start[0] + dir[0] * t, start[1] + dir[1] * t];
    if (k === doorBay) {
      mesh.panel(centre, dir, outward, 0.03, 0.75, ground, ground + 2.5, f.cornice, 'trim');
      mesh.window(centre, dir, outward, 1.3, ground + 0.02, 2.3, f.cornice, true);
      continue;
    }
    mesh.window(centre, dir, outward, bay - 0.5, ground + SHOP_SILL, SHOP_TOP - SHOP_SILL, f.cornice, f.random() < 0.85);
  }
  // The awning: sloping out and down from above the windows, with a hanging edge.
  const y1 = ground + SHOP_TOP + 0.55, y0 = ground + SHOP_TOP + 0.05;
  const p = (t: number, n: number, y: number): V3 => [start[0] + dir[0] * t + outward[0] * n, y, start[1] + dir[1] * t + outward[1] * n];
  const a0 = p(from, 0.02, y1), a1 = p(to, 0.02, y1), b1 = p(to, AWNING_DEPTH, y0), b0 = p(from, AWNING_DEPTH, y0);
  const lit = scale(f.awning, 1.05, 0.02), shade = scale(f.awning, 0.8);
  mesh.quad([b0, b1, a1, a0], [shade, shade, lit, lit], 'wood', [[0, 0], [run * 0.5, 0], [run * 0.5, 1.4], [0, 1.4]], [outward[0], 1.6, outward[1]]);
  mesh.quad([b0, b1, a1, a0].map((q) => [q[0], q[1] - 0.04, q[2]] as V3) as [V3, V3, V3, V3], [scale(f.awning, 0.45), scale(f.awning, 0.45), scale(f.awning, 0.45), scale(f.awning, 0.45)],
    'trim', [[0, 0], [run, 0], [run, 1.4], [0, 1.4]], DOWN);
  const valance = 0.28;
  mesh.quad([[b0[0], y0 - valance, b0[2]], [b1[0], y0 - valance, b1[2]], b1, b0], [shade, shade, f.awning, f.awning], 'trim',
    [[0, 0], [run, 0], [run, valance], [0, valance]], [outward[0], 0, outward[1]]);
}

/** A rooftop unit (heating and air conditioning): a grey box on the roof. */
function rooftopUnit(mesh: Painter, [x, z]: Point, roofY: number, w: number, d: number, h: number): void {
  const c = (sx: number, sz: number, y: number): V3 => [x + sx * w / 2, y, z + sz * d / 2];
  const low = scale(ROOFTOP_UNITS, 0.78), high = ROOFTOP_UNITS;
  const sides: [number, number, number, number, V3][] = [
    [-1, 1, 1, 1, [0, 0, 1]], [1, -1, -1, -1, [0, 0, -1]], [-1, -1, -1, 1, [-1, 0, 0]], [1, 1, 1, -1, [1, 0, 0]],
  ];
  for (const [ax, az, bx, bz, facing] of sides) {
    mesh.quad([c(ax, az, roofY), c(bx, bz, roofY), c(bx, bz, roofY + h), c(ax, az, roofY + h)], [low, low, high, high], 'iron',
      [[0, 0], [w, 0], [w, h], [0, h]], facing);
  }
  mesh.quad([c(-1, -1, roofY + h), c(1, -1, roofY + h), c(1, 1, roofY + h), c(-1, 1, roofY + h)], [high, high, high, high], 'iron',
    [[0, 0], [w, 0], [w, d], [0, d]], UP);
}

/** A random point well inside the outline (at least 3 m from its walls), or null after a few tries. */
function pointInside(ring: Point[], random: () => number): Point | null {
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  const [w, e, n, s] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  for (let tries = 0; tries < 12; tries++) {
    const p: Point = [w + random() * (e - w), n + random() * (s - n)];
    if (inside(p, ring) && distanceToEdges(p, ring) > 3) return p;
  }
  return null;
}

function inside([x, z]: Point, ring: Point[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

function distanceToEdges([x, z]: Point, ring: Point[]): number {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    const dx = x1 - x0, dz = z1 - z0;
    const t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t)));
  }
  return best;
}
