import * as THREE from 'three';
import {
  DOWN, Painter, UP, frontWall, linear, scale, signedArea,
  type HouseMesh, type KitTile, type Point, type RGB, type V3,
} from './houseKit';
import { FLAT_ROOF_MARK, flatRoofUv } from './flatRoofs';
import type { HouseTrim } from './houseTrim';
import { seededRandom } from './random';
import { paintSign, signBoards, signColours } from './shopSigns';

/**
 * Storybook shops, offices, schools, the hospital and the dormitories, built in code from their
 * real outlines (decisions 0019 and 0183), for the buildings that have no hand-made model. Flat roofs
 * behind a parapet with a deep cornice, as most of Pullman's are; painted stucco, brick or siding
 * walls on a stone footing, split into bays by piers; rows of framed windows on each floor; an
 * entrance on the street side; and on a shop's, big shop windows under a striped awning. Painted with tiles of the shared sheet, with the painted light in the vertex colours.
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
  /** Its flat roof's colour, where it was looked up in the aerial photos (default: one of the usual ones). */
  roof?: string;
  /** Its walls' colour, painted (default: one of the usual finishes). */
  wall?: string;
  /** The measured height of its flat roof, on the map's scale (default: from `height`). */
  roofY?: number;
  /** A sloping skirt of roof all round: its colour, its foot and top on the map's scale, and how far in from the walls it reaches (metres). */
  skirt?: { colour: string; foot: number; top: number; deep: number };
  /** The height of the ground, so an entrance on a slope opens at the ground outside it (default: level at `ground`). */
  groundAt?: (x: number, z: number) => number;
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
/** The biggest stores' walls are always painted, and always warm: so much wall in a cool grey looks like bare concrete. */
const BIG_STORE_WALLS = ['#efe2c6', '#e8d2b0', '#f0dcc0', '#e3c49a', '#dfc3a2', '#ead6b4'].map(linear);
const CORNICES = ['#f4ecd8', '#fbf7ee', '#e8dcc0', '#6b4b36'].map(linear);
const AWNINGS = ['#b8433a', '#2f5a4c', '#34506e', '#c49a35', '#6f2f45', '#3d6b6b', '#d06a3a'].map(linear);
const ROOFS = ['#dedace', '#cdc6b8', '#bcb7ac', '#aea594', '#74746f'].map(linear);
const ROOFTOP_UNITS = linear('#b9bcbd');
const SKYLIGHT = linear('#5f8f98');
const FOOTING = linear('#9c968c');
const AWNING_CREAM = linear('#f6ecd4');

/** How tall each floor is, and how far apart the windows are, for each style (metres). */
const FLOOR: Record<BlockStyle, number> = { shop: 4.2, office: 3.8, school: 4.2, hospital: 4.2, dorm: 3.2 };
const WINDOW_EVERY: Record<BlockStyle, number> = { shop: 3.4, office: 3.0, school: 3.4, hospital: 3.0, dorm: 2.8 };
const WINDOW_SIZE: Record<BlockStyle, [number, number]> = {
  shop: [1.3, 1.5], office: [1.8, 1.7], school: [2.4, 1.9], hospital: [2.0, 1.6], dorm: [1.1, 1.45],
};
/** How many rooms are lit after dark, by style. */
const LIT: Record<BlockStyle, number> = { shop: 0.35, office: 0.3, school: 0.15, hospital: 0.6, dorm: 0.6 };
/** The parapet above the roof, and how deep the cornice along its top is (metres). */
const PARAPET = 0.8;
const CORNICE = 0.62;
/** A measured roof's parapet is lower: the survey shows hardly any (metres). */
const LOW_PARAPET = 0.3;
/** The cornice from its foot to the back of its cap: metres out from the wall, metres above the parapet, and how light. */
const CORNICE_PROFILE: [number, number, number][] = [[0, -CORNICE, 0.6], [0.1, -CORNICE, 0.9], [0.1, -0.34, 0.62], [0.34, -0.2, 0.95], [0.34, 0.06, 1], [-0.25, 0.06, 1]];
/** The footing stands this far above the ground (metres). */
const FOOTING_TOP = 0.45;
/** A shop this big (square metres) is a big store: its sides and back are divided into bays about this wide (metres). */
const BIG_STORE = 900;
const BAY = 7;
/** The big stores' stone base stands this far above the ground, and their coloured band is this far below the cornice and this deep (metres). */
const BIG_FOOTING_TOP = 1.1;
const BAND_DROP = 0.55;
const BAND = 0.34;
/** A big store's loading doors, and its side doors: how wide and high (metres). */
const LOADING_DOOR = [3.2, 3.4] as const;
const SIDE_DOOR = [1.1, 2.15] as const;
/** How far the piers stand out from the walls; how wide they are at a corner and between windows (metres). */
const PIER_OUT = 0.16;
const CORNER_PIER = 0.34;
const PIER = 0.42;
/** An entrance's glass doors: how wide and high (metres). */
const DOORS_WIDE = 1.9;
const DOORS_HIGH = 2.4;
/** The woodwork is handed over in stretches of wall this long (metres). */
const STRETCH = 20;
/** Shop windows on the street side: their sill and top, the awning's depth (metres). */
const SHOP_SILL = 0.45;
const SHOP_TOP = 3.0;
const AWNING_DEPTH = 1.3;
/** The shortest wall a shop front goes on, if the shop has one that long (metres). */
const SHOP_FRONT_MIN = 4.5;
/** The bottom of a shop's name board: just above its awning (metres above the ground). */
const SIGN_BOTTOM = SHOP_TOP + 0.68;
/** How high a name board's stand rises above a low roof's edge (metres). */
const SIGN_STAND = 1.25;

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

/** One wall of a block, measured `u` metres along it, `n` out from it and `y` up. */
class Wall {
  readonly length: number;
  readonly dir: Point;
  readonly outward: Point;
  /** Its woodwork, by which stretch of the wall it's on. */
  private readonly stretches = new Map<number, HouseTrim>();

  constructor(readonly mesh: Painter, readonly start: Point, end: Point, readonly trim: RGB) {
    const dx = end[0] - start[0], dz = end[1] - start[1];
    this.length = Math.hypot(dx, dz);
    this.dir = [dx / this.length, dz / this.length];
    this.outward = [-this.dir[1], this.dir[0]];
  }

  get trims(): HouseTrim[] { return [...this.stretches.values()]; }

  point(u: number): Point { return [this.start[0] + this.dir[0] * u, this.start[1] + this.dir[1] * u]; }

  at(u: number, n: number, y: number): V3 {
    const [x, z] = this.point(u);
    return [x + this.outward[0] * n, y, z + this.outward[1] * n];
  }

  /** A solid box against the wall, without its back. */
  box([u0, u1]: Point, [n0, n1]: Point, [y0, y1]: Point, colour: RGB, tile: KitTile, back = false): void {
    const low = scale(colour, 0.84), dark = scale(colour, 0.55), side = scale(colour, 0.9);
    const { dir, outward } = this, facing = (k: number): V3 => [outward[0] * k, 0, outward[1] * k];
    for (const [n, k] of back ? [[n1, 1], [n0, -1]] : [[n1, 1]]) {
      this.mesh.quad([this.at(u0, n, y0), this.at(u1, n, y0), this.at(u1, n, y1), this.at(u0, n, y1)], [low, low, colour, colour], tile,
        [[u0, -y0], [u1, -y0], [u1, -y1], [u0, -y1]], facing(k));
    }
    for (const [u, k] of [[u0, -1], [u1, 1]]) {
      this.mesh.quad([this.at(u, n0, y0), this.at(u, n1, y0), this.at(u, n1, y1), this.at(u, n0, y1)], [low, low, side, side], tile,
        [[n0, -y0], [n1, -y0], [n1, -y1], [n0, -y1]], [dir[0] * k, 0, dir[1] * k]);
    }
    for (const [y, c, up] of [[y1, colour, UP], [y0, dark, DOWN]] as [number, RGB, V3][]) {
      this.mesh.quad([this.at(u0, n0, y), this.at(u1, n0, y), this.at(u1, n1, y), this.at(u0, n1, y)], [c, c, c, c], tile,
        [[u0, n0], [u1, n0], [u1, n1], [u0, n1]], up);
    }
  }

  /** A framed window, painted flat, with its solid frame for when the camera is near. */
  window(u: number, width: number, sill: number, height: number, lit: boolean, bars = Math.max(1, Math.round(width / 0.85) - 1)): void {
    const [x, z] = this.point(u);
    this.mesh.window([x, z], this.dir, this.outward, width, sill, height, this.trim, lit);
    this.near(u).windows.push({ x, z, nx: this.outward[0], nz: this.outward[1], width, bottom: sill, height, shutters: false, bars });
  }

  /** Blocks under the cornice, evenly along the wall. */
  brackets(top: number): void {
    const count = Math.floor(this.length / 1.4);
    for (let k = 0; k < count; k++) {
      const u = ((k + 0.5) * this.length) / count, [x, z] = this.point(u);
      this.near(u).brackets!.push({ x, z, nx: this.outward[0], nz: this.outward[1], width: 0.2, bottom: top - CORNICE - 0.08, height: 0.42, out: 0.25 });
    }
  }

  private near(u: number): HouseTrim {
    const k = Math.floor(u / STRETCH);
    let stretch = this.stretches.get(k);
    if (!stretch) {
      stretch = { trim: this.trim, door: this.trim, roof: this.trim, centre: this.point(Math.min(this.length, (k + 0.5) * STRETCH)), windows: [], doors: [], walls: [], gables: [], brackets: [] };
      this.stretches.set(k, stretch);
    }
    return stretch;
  }
}

export function buildBlock(site: BlockSite): HouseMesh {
  const out: HouseMesh = { positions: [], colours: [], painted: [], paintedUv: [], trims: [] };
  const mesh = new Painter(out);
  const random = seededRandom(site.seed ^ 0x5b10c);
  const { base, ground, style } = site;
  // Without corners in the same spot, so every wall has a direction.
  const ring = site.ring.filter(([x, z], i) => { const [px, pz] = site.ring[(i || site.ring.length) - 1]; return Math.hypot(x - px, z - pz) > 1e-3; });
  const finishes = WALLS[style];
  const finish = finishes[Math.floor(random() * finishes.length)];
  const shade = random(), area = Math.abs(signedArea(ring)), bigStore = style === 'shop' && area > BIG_STORE;
  const wall = site.wall ? linear(site.wall) : bigStore ? BIG_STORE_WALLS[Math.floor(shade * BIG_STORE_WALLS.length)] : linear(finish.colours[Math.floor(shade * finish.colours.length)]);
  const wallTile: KitTile = bigStore || site.wall ? 'trim' : finish.tile;
  const cornice = CORNICES[Math.floor(random() * CORNICES.length)];
  const usualRoof = ROOFS[Math.floor(random() * ROOFS.length)], roof = site.roof ? linear(site.roof) : usualRoof;
  const awning = AWNINGS[Math.floor(random() * AWNINGS.length)];
  const floors = blockFloors(style, site.roofY === undefined ? site.height : site.roofY - ground);
  const roofY = site.roofY ?? ground + blockRoof(style, site.height);
  // Under a skirt of roof the walls stop at its foot.
  const top = site.skirt?.foot ?? roofY + (site.roofY === undefined ? PARAPET : LOW_PARAPET);
  // Offices and the like share their whole height out between their floors, so no wall is left blank at the top.
  const room = style === 'shop' ? FLOOR.shop : (roofY - ground) / floors;
  // A shop front needs a wall wide enough for its windows, door and name board; a cut corner won't do.
  const front = [frontWall(ring, site.street, SHOP_FRONT_MIN), frontWall(ring, site.street)].find((wall) => wall >= 0) ?? -1;
  const wallLow = scale(wall, 0.82), wallHigh = scale(wall, 1.03, 0.02), pier = scale(wall, 1.06, 0.02);

  const walls = ring.map((start, i) => new Wall(mesh, start, ring[(i + 1) % ring.length], cornice));
  /** Each corner's way out, so what runs along the walls meets there in a mitre. */
  const mitres = walls.map(({ outward: [bx, bz] }, i): Point => {
    const [ax, az] = walls[(i || walls.length) - 1].outward;
    const k = 1 / Math.max(0.5, 1 + ax * bx + az * bz);
    return [(ax + bx) * k, (az + bz) * k];
  });
  /** Runs a moulding along a wall, from its foot up: each point `n` out from the wall at height `y`, `light` from there to the next. */
  const moulding = (i: number, profile: readonly [number, number, number][], colour: RGB, tile: KitTile) => {
    const { length, outward } = walls[i], j = (i + 1) % ring.length;
    const p = (corner: number, n: number, y: number): V3 => [ring[corner][0] + mitres[corner][0] * n, y, ring[corner][1] + mitres[corner][1] * n];
    let up = 0;
    for (let k = 0; k + 1 < profile.length; k++) {
      const [n0, y0, light] = profile[k], [n1, y1] = profile[k + 1], c = scale(colour, light);
      const next = up + Math.hypot(n1 - n0, y1 - y0);
      mesh.quad([p(i, n0, y0), p(j, n0, y0), p(j, n1, y1), p(i, n1, y1)], [c, c, c, c], tile,
        [[0, -up], [length, -up], [length, -next], [0, -next]], [outward[0] * (y1 - y0), n0 - n1, outward[1] * (y1 - y0)]);
      up = next;
    }
  };
  /** Whether a corner is a plain outside one, about square, that a pier can wrap round. */
  const square = (i: number) => {
    const a = walls[(i || walls.length) - 1], b = walls[i];
    return a.dir[0] * b.dir[1] - a.dir[1] * b.dir[0] < -0.95 && a.length > 2.5 && b.length > 2.5;
  };

  // The loading doors go on the longest wall facing away from the front.
  const band = awning.map((v, k) => v * 0.7 + wall[k] * 0.3) as RGB;
  const back = bigStore && front >= 0 ? backWall(walls, front) : -1;

  let around = 0;
  walls.forEach((side, i) => {
    const { start: [x0, z0], length, dir, outward } = side;
    const [x1, z1] = ring[(i + 1) % ring.length];
    const out3: V3 = [outward[0], 0, outward[1]];
    // The wall, up past the roof to the top of the parapet; the parapet's inside face; the cornice; the footing.
    mesh.quad([[x0, base, z0], [x1, base, z1], [x1, top, z1], [x0, top, z0]], [wallLow, wallLow, wallHigh, wallHigh], wallTile,
      [[around, -base], [around + length, -base], [around + length, -top], [around, -top]], out3);
    const [ix0, , iz0] = side.at(0, -0.25, 0), [ix1, , iz1] = side.at(length, -0.25, 0);
    if (!site.skirt) mesh.quad([[ix0, roofY, iz0], [ix1, roofY, iz1], [ix1, top + 0.06, iz1], [ix0, top + 0.06, iz0]], [scale(wall, 0.7), scale(wall, 0.7), scale(wall, 0.85), scale(wall, 0.85)], wallTile,
      [[around, -roofY], [around + length, -roofY], [around + length, -top], [around, -top]], [-outward[0], 0, -outward[1]]);
    if (site.skirt) moulding(i, skirtProfile(site.skirt, roofY), linear(site.skirt.colour), 'shingle');
    else moulding(i, CORNICE_PROFILE.map(([n, y, light]) => [n, top + y, light]), cornice, 'trim');
    // On a slope it follows the ground down, a wall at a time; on the front it stops at the foot of the doors.
    const outside = Math.max(base + 0.6, Math.min(ground, Math.max(...[0, 0.5, 1].map((k) => site.groundAt?.(...side.point(length * k)) ?? ground))));
    const spot = i === front && style !== 'shop' && length >= SHOP_FRONT_MIN ? doorSpot(side, site) : null;
    const footing = spot ? Math.min(outside, spot.foot) - 0.02 : outside + (i === front ? -0.02 : bigStore ? BIG_FOOTING_TOP : FOOTING_TOP);
    moulding(i, [[0.08, base, 0.85], [0.08, footing, 1.05], [0, footing + 0.08, 1]], FOOTING, 'stone');
    around += length;
    if (length < 2.5) return;

    // Piers at the outside corners: each wall's runs on past its start to cover the end of the last wall's.
    const pierTop = top - CORNICE + 0.02;
    /** How a big store's bays look on this wall, with the ground at `outside` and the panels up to `panelTop`. */
    const sideLook = (outside: number, panelTop: number): StoreLook => ({
      foot: outside + BIG_FOOTING_TOP + 0.3, top: panelTop, pierTop, base, wall, pier, trim: cornice, awning, random,
      groundAt: (u) => { const [x, , z] = side.at(u, 0.8, 0); return Math.max(base + 0.6, Math.min(ground, site.groundAt?.(x, z) ?? ground)); },
    });
    if (square(i)) side.box([-PIER_OUT, CORNER_PIER], [0, PIER_OUT], [base, pierTop], pier, wallTile);
    if (square((i + 1) % ring.length)) side.box([length - CORNER_PIER, length], [0, PIER_OUT], [base, pierTop], pier, wallTile);
    if (style !== 'office' && !site.skirt) side.brackets(top);

    if (style === 'shop') {
      if (i === front) {
        // (The shop opens at the ground outside it, not at the highest ground under it.)
        // Under a low roof the windows and awning are lower, and a name goes on a board standing on the roof's edge.
        const windowTop = Math.min(SHOP_TOP, top - CORNICE - 0.3 - outside), raised = top - CORNICE - 0.1 - (outside + SIGN_BOTTOM) < 0.6;
        shopFront(side, { ground: outside, awning, random, windowTop });
        if (site.roofY === undefined) falseFront(side, site.seed, floors, top, wall, cornice, wallTile);
        else if (raised && site.names?.length) signStand(side, top, wall, wallTile);
        // On a wide front, bays with a few windows either side of the entrance, where there are no shops' names to put up.
        const wings = bigStore && length > 40 && !site.names?.length;
        if (wings) {
          for (const [from, to] of [[0, length / 2 - 7.6], [length / 2 + 7.6, length]]) {
            side.box([from, to], [0, 0.08], [base, outside + BIG_FOOTING_TOP], FOOTING, 'stone');
            storeSide(side, from, to, sideLook(outside, top - CORNICE - 0.35), 'front');
          }
        }
        if (site.names?.length) {
          // The boards go above the awning, under the cornice and the upper floors' windows.
          const signTop = raised ? top + SIGN_STAND : Math.min(top - CORNICE - 0.1, floors > 1 ? ground + FLOOR.shop + 0.9 - 0.25 : Infinity);
          const one = new Set(site.names.map((name) => name.text.trim().toLowerCase())).size === 1;
          // A big store's one name goes over its entrance; several shops share the whole front.
          const [from, to] = length > 40 && one ? [length / 2 - 7, length / 2 + 7] : [0.6, length - 0.6];
          const names = site.names.map(({ text, at }) => ({
            text, at: at ? (at[0] - x0) * dir[0] + (at[1] - z0) * dir[1] : length / 2,
          }));
          const signRandom = seededRandom(site.seed ^ 0x519e5);
          const colours = signColours(awning, signRandom);
          for (const board of signBoards(names, from, to, raised ? top + 0.2 : outside + SIGN_BOTTOM, signTop, length > 40)) {
            paintSign(mesh, board, [x0, z0], dir, outward, colours, signRandom);
          }
        } else if (floors === 1) {
          friezePanels(side, wings ? length / 2 - 7 : 0, wings ? length / 2 + 7 : length, outside + SIGN_BOTTOM + 0.3, top - CORNICE - 0.45, wall, wallTile);
        }
        // Upper floors above the shop windows.
        for (let f = 1; f < floors; f++) windowRow(side, ground + f * room, room, style, random);
        return;
      }
      // A big store's other walls: bays between piers, under a coloured band.
      if (bigStore) {
        const bandTop = top - CORNICE - BAND_DROP;
        moulding(i, [[0.06, bandTop - BAND, 0.85], [0.06, bandTop, 1.05], [0, bandTop + 0.03, 1]], band, 'trim');
        const [fx, fz] = walls[front].outward, faces = side.outward[0] * fx + side.outward[1] * fz;
        storeSide(side, 0, length, sideLook(outside, bandTop - BAND - 0.2), i === back ? 'back' : faces > 0.9 ? 'front' : 'side');
        return;
      }
    }

    const door = spot && entrance(side, spot, awning);
    // (No windows where a measured building's wall is in the bank behind it.)
    const buried = site.roofY === undefined ? undefined : (u: number, sill: number) => { const [x, , z] = side.at(u, 0.4, 0); return (site.groundAt?.(x, z) ?? ground) > sill - 0.2; };
    for (let f = 0; f < floors; f++) windowRow(side, ground + f * room, room, style, random, door, undefined, buried);
    // A measured apartment or hotel block on a hillside has more whole floors down its open side.
    if (style === 'dorm' && site.roofY !== undefined) {
      for (let y = ground - room; y > base + 0.4; y -= room) windowRow(side, y, room, style, random, door, undefined, buried);
    }
    // Where the ground drops away, a basement row looks out (a measured building's own height already counts it).
    if (ground - outside > 1.6 && site.roofY === undefined) {
      const height = Math.min(1.7, ground - outside - 0.7);
      windowRow(side, outside - 0.1, room, style, random, door, height, buried);
    }
    // A pier between every other pair of windows, where there's room for one.
    const slots = Math.floor(length / WINDOW_EVERY[style]), every = length / slots;
    if (every - WINDOW_SIZE[style][0] >= 0.95) {
      for (let k = 2; k < slots; k += 2) {
        if (door && Math.abs(k * every - door.at) < DOORS_WIDE) continue;
        pierAt(side, k * every, base, pierTop, pier, wallTile);
      }
    }
    // Painted bands between the floors.
    for (let f = 1; f < floors; f++) {
      const y = ground + f * room;
      mesh.panel(side.point(length / 2), dir, outward, 0.02, length / 2, y - 0.1, y + 0.1, scale(cornice, 0.92), 'trim');
    }
  });
  out.trims = walls.flatMap((side) => side.trims);

  // The flat roof inside the parapet.
  const inset = site.skirt?.deep ?? 0;
  const contour = ring.map(([x, z], i) => new THREE.Vector2(x - mitres[i][0] * inset, z - mitres[i][1] * inset)), { dir } = longest(walls);
  const spot = (k: number) => flatRoofUv(ring[k], ring[0], dir, site.seed);
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const corner = (k: number): V3 => [contour[k].x, roofY, contour[k].y];
    mesh.marked(corner(a), corner(b), corner(c), [roof, roof, roof], FLAT_ROOF_MARK, UP, [spot(a), spot(b), spot(c)]);
  }
  roofClutter(mesh, contour.map(({ x, y }): Point => [x, y]), walls, roofY, area, random);
  return out;
}

/** A skirt of roof from its foot, a little out from the wall, up to its top and down behind to the flat roof (see `CORNICE_PROFILE`). */
function skirtProfile({ foot, top, deep }: NonNullable<BlockSite['skirt']>, roofY: number): [number, number, number][] {
  return [[0, foot - 0.12, 0.5], [0.5, foot - 0.12, 0.8], [0.5, foot, 1], [0.3 - deep, top, 0.9], [-deep, top, 0.7], [-deep, roofY, 1]];
}

/** A low wall along the middle of a shop's roof edge that its name board hangs on. */
function signStand(side: Wall, top: number, wall: RGB, tile: KitTile): void {
  side.box([0.4, side.length - 0.4], [-0.3, 0.02], [top + 0.06, top + SIGN_STAND + 0.2], scale(wall, 1.04, 0.02), tile, true);
}

/** The longest of some walls. */
function longest(walls: readonly Wall[]): Wall {
  return walls.reduce((best, wall) => (wall.length > best.length ? wall : best));
}

/** Which wall is a store's back: the longest one facing away from the front, or -1. */
function backWall(walls: readonly Wall[], front: number): number {
  const [fx, fz] = walls[front].outward;
  return walls.reduce((best, { outward, length }, i) => (outward[0] * fx + outward[1] * fz < -0.8 && length > (walls[best]?.length ?? 12) ? i : best), -1);
}

/** How a big store's bays are painted: the panels' foot and top, the piers' foot and top, and the colours. */
interface BayLook { foot: number; top: number; base: number; pierTop: number; wall: RGB; pier: RGB; trim: RGB }
/** The same with what its doors and windows need. */
interface StoreLook extends BayLook { awning: RGB; random: () => number; groundAt: (u: number) => number }

/** Bays of a wall between two spots along it: a pier between each pair, and a painted panel in each but those in `busy`. */
function panelBays(side: Wall, from: number, to: number, { foot, top, base, pierTop, wall, pier, trim }: BayLook, busy: ReadonlySet<number> = new Set()): void {
  const bays = Math.max(1, Math.round((to - from) / BAY)), bay = (to - from) / bays;
  for (let k = 0; k < bays; k++) {
    const middle = from + (k + 0.5) * bay;
    // (The wall's own corners have piers already.)
    if (from + k * bay > 1) {
      pierAt(side, from + k * bay, base, pierTop, pier, 'trim');
      side.box([from + k * bay - PIER / 2 - 0.07, from + k * bay + PIER / 2 + 0.07], [0, PIER_OUT + 0.06], [pierTop - 0.3, pierTop - 0.1], trim, 'trim');
    }
    if (busy.has(k) || top - foot < 1 || bay < 2.5) continue;
    const spot = side.point(middle), half = bay / 2 - PIER / 2 - 0.35;
    // Painted in two shades with a joint between, in a frame a little darker than the wall.
    const joint = foot + (top - foot) * 0.62, line = 0.05;
    side.mesh.panel(spot, side.dir, side.outward, 0.03, half, foot, top, scale(wall, 0.72), 'trim');
    side.mesh.panel(spot, side.dir, side.outward, 0.055, half - 0.1, foot + 0.1, joint - line, scale(wall, 0.9), 'trim');
    side.mesh.panel(spot, side.dir, side.outward, 0.055, half - 0.1, joint + line, top - 0.1, scale(wall, 1.05, 0.015), 'trim');
  }
}

/**
 * A stretch of a big store's wall away from its entrance: panelled bays, with loading doors and a side door on
 * the back, a side door on a long side, and windows under awnings in every other bay on the front and the walls that face the same way.
 */
function storeSide(side: Wall, from: number, to: number, look: StoreLook, kind: 'front' | 'side' | 'back'): void {
  const { awning, random, groundAt, trim } = look, length = to - from;
  const bays = Math.max(1, Math.round(length / BAY)), bay = length / bays, busy = new Set<number>();
  const middle = (k: number) => from + (k + 0.5) * bay;
  if (kind === 'front') {
    for (let k = bays > 2 ? 1 : 0; k < bays; k += 2) {
      busy.add(k);
      awningWindow(side, middle(k), Math.min(4, bay - 1.8), groundAt(middle(k)) + BIG_FOOTING_TOP + 0.15, awning, random() < 0.8);
    }
  } else if (length > 15) {
    const first = Math.floor(bays * (0.2 + random() * 0.3));
    const loading = kind === 'back' ? Math.min(3, Math.floor(bays / 3)) : 0;
    for (let k = first; k < first + loading; k++) {
      busy.add(k);
      loadingDoor(side, middle(k), groundAt(middle(k)), trim, awning);
    }
    const beside = Math.min(bays - 1, first + loading);
    busy.add(beside);
    sideDoor(side, middle(beside), groundAt(middle(beside)), trim, awning);
  }
  panelBays(side, from, to, look, busy);
}

const ROLL_UP = linear('#d9d5c8');
const BUMPERS = linear('#3d3a37');

/** A roll-up loading door in a deep frame, with rubber bumpers at its foot and a small flat canopy. */
function loadingDoor(side: Wall, at: number, foot: number, trim: RGB, colour: RGB): void {
  const half = LOADING_DOOR[0] / 2, head = foot + LOADING_DOOR[1];
  for (const s of [-1, 1]) {
    side.box([at + s * (half + 0.15) - 0.15, at + s * (half + 0.15) + 0.15], [0, 0.24], [foot - 0.4, head + 0.25], trim, 'trim');
    side.box([at + s * (half + 0.15) - 0.17, at + s * (half + 0.15) + 0.17], [0, 0.4], [foot + 0.5, foot + 1.05], BUMPERS, 'trim');
  }
  // (Out past the stone base, which runs behind it.)
  side.box([at - half, at + half], [0, 0.13], [foot - 0.4, head], ROLL_UP, 'siding');
  side.box([at - half - 0.45, at + half + 0.45], [0, 1.1], [head + 0.25, head + 0.47], colour, 'trim');
}

/** A plain steel side door on its step, in a frame under a little canopy. */
function sideDoor(side: Wall, at: number, foot: number, trim: RGB, colour: RGB): void {
  const half = SIDE_DOOR[0] / 2, floor = foot + 0.12, head = floor + SIDE_DOOR[1];
  side.box([at - half - 0.3, at + half + 0.3], [0, 1.1], [foot - 0.6, floor], FOOTING, 'stone');
  side.box([at - half - 0.13, at + half + 0.13], [0, 0.13], [floor, head + 0.13], trim, 'trim');
  side.mesh.panel(side.point(at), side.dir, side.outward, 0.16, half, floor, head, scale(colour, 0.8), 'trim');
  side.box([at - half - 0.35, at + half + 0.35], [0, 0.9], [head + 0.3, head + 0.45], colour, 'trim');
}

/** A wide window under a sloping awning. */
function awningWindow(side: Wall, at: number, width: number, sill: number, colour: RGB, lit: boolean): void {
  const head = sill + 1.8, half = width / 2 + 0.25, { mesh, outward, dir } = side;
  side.window(at, width, sill, head - sill, lit);
  const shade = scale(colour, 0.82), end = scale(colour, 0.7), under = scale(colour, 0.45);
  mesh.quad([side.at(at - half, 0.9, head), side.at(at + half, 0.9, head), side.at(at + half, 0.02, head + 0.6), side.at(at - half, 0.02, head + 0.6)], [shade, shade, colour, colour], 'trim',
    [[0, 0], [width, 0], [width, 1], [0, 1]], [outward[0], 1.5, outward[1]]);
  mesh.quad([side.at(at - half, 0.9, head - 0.18), side.at(at + half, 0.9, head - 0.18), side.at(at + half, 0.9, head), side.at(at - half, 0.9, head)], [shade, shade, colour, colour], 'trim',
    [[0, 0], [width, 0], [width, 0.18], [0, 0.18]], [outward[0], 0, outward[1]]);
  mesh.quad([side.at(at - half, 0.9, head - 0.02), side.at(at + half, 0.9, head - 0.02), side.at(at + half, 0.02, head + 0.56), side.at(at - half, 0.02, head + 0.56)], [under, under, under, under], 'trim',
    [[0, 0], [width, 0], [width, 1], [0, 1]], DOWN);
  for (const s of [-1, 1]) {
    mesh.tri(side.at(at + s * half, 0.02, head), side.at(at + s * half, 0.9, head), side.at(at + s * half, 0.02, head + 0.6), [end, end, end], 'trim', [[0, 0], [0.9, 0], [0, 0.6]], [dir[0] * s, 0, dir[1] * s]);
  }
}

function pierAt(side: Wall, u: number, base: number, top: number, colour: RGB, tile: KitTile): void {
  side.box([u - PIER / 2, u + PIER / 2], [0, PIER_OUT], [base, top], colour, tile);
}

/** An entrance: its middle along the wall, and the height its canopy reaches. */
interface Entrance { at: number; top: number }

/** A row of framed windows along a wall, on the floor at `level`, which is `room` high; taller where there's room. */
function windowRow(side: Wall, level: number, room: number, style: BlockStyle, random: () => number, door: Entrance | null = null, high?: number, buried?: (u: number, sill: number) => boolean): void {
  const { length } = side, [width, least] = WINDOW_SIZE[style], sill = level + 0.9;
  const height = high ?? Math.max(least, Math.min(least * 1.6, room - 2.1));
  const slots = Math.floor(length / WINDOW_EVERY[style]);
  for (let k = 0; k < slots; k++) {
    const u = ((k + 0.5) * length) / slots, lit = random() < LIT[style];
    if (u < width / 2 + 0.5 || length - u < width / 2 + 0.5 || buried?.(u, sill)) continue;
    // The doors and their canopy take the place of the windows there.
    if (door && Math.abs(u - door.at) < width / 2 + DOORS_WIDE / 2 + 0.75 && sill < door.top + 0.3) continue;
    side.window(u, width, sill, height, lit);
  }
}

/** Where an entrance goes: in the middle of its wall, or as near as there's a place for a window, at the ground there. */
function doorSpot(side: Wall, { style, ground, base, groundAt }: BlockSite): { at: number; foot: number } {
  const slots = Math.max(1, Math.floor(side.length / WINDOW_EVERY[style])), at = ((Math.floor(slots / 2) + 0.5) * side.length) / slots;
  const [x, , z] = side.at(at, 1, 0);
  return { at, foot: Math.max(base + 0.6, Math.min(ground, groundAt?.(x, z) ?? ground)) + 0.1 };
}

/** Glass double doors in a painted surround under a coloured canopy. */
function entrance(side: Wall, { at, foot }: { at: number; foot: number }, colour: RGB): Entrance {
  const { trim } = side;
  const half = DOORS_WIDE / 2, head = foot + DOORS_HIGH;
  side.box([at - half - 0.3, at + half + 0.3], [0, 1.5], [foot - 0.7, foot], FOOTING, 'stone');
  for (const s of [-1, 1]) side.box([at + s * (half + 0.16) - 0.16, at + s * (half + 0.16) + 0.16], [0, 0.22], [foot, head + 0.3], trim, 'trim');
  side.window(at, DOORS_WIDE, foot, DOORS_HIGH, true, 1);
  side.box([at - half - 0.7, at + half + 0.7], [0, 1.7], [head + 0.3, head + 0.62], colour, 'trim');
  side.box([at - half - 0.78, at + half + 0.78], [0, 1.78], [head + 0.62, head + 0.72], trim, 'trim');
  return { at, top: head + 0.72 };
}

/**
 * A shop's street side: big shop windows between narrow piers, a door in the middle, and a
 * striped awning above them (on a big store, over the entrance only).
 */
function shopFront(side: Wall, { ground, awning, random, windowTop = SHOP_TOP }: { ground: number; awning: RGB; random: () => number; windowTop?: number }): void {
  const { mesh, length, dir, outward } = side;
  const big = length > 40;
  // A big store's entrance: the middle 14 m. A small shop: the whole front.
  const from = big ? length / 2 - 7 : 0.6, to = big ? length / 2 + 7 : length - 0.6;
  const run = to - from;
  if (run < 2) return;
  const bays = Math.max(1, Math.round(run / 3));
  const bay = run / bays;
  const doorBay = Math.floor(bays / 2);
  for (let k = 0; k < bays; k++) {
    const u = from + (k + 0.5) * bay;
    if (k === doorBay) {
      side.window(u, 1.3, ground + 0.02, Math.min(2.3, windowTop), true, 0);
      continue;
    }
    // A painted board under the window, in the awning's colour.
    mesh.panel(side.point(u), dir, outward, 0.03, bay / 2 - 0.25, ground, ground + SHOP_SILL - 0.12, scale(awning, 0.9), 'trim');
    side.window(u, bay - 0.5, ground + SHOP_SILL, windowTop - SHOP_SILL, random() < 0.85, bay > 3.4 ? 2 : 1);
  }
  // The awning: sloping out and down from above the windows, in stripes, each ending in a point.
  const y1 = ground + windowTop + 0.55, y0 = ground + windowTop + 0.05, hang = 0.2;
  const stripes = Math.max(3, Math.round(run / 0.85) | 1), wide = run / stripes, out3: V3 = [outward[0], 0, outward[1]];
  for (let k = 0; k < stripes; k++) {
    const colour = k % 2 ? AWNING_CREAM : awning, lit = scale(colour, 1.05, 0.02), shade = scale(colour, 0.8);
    const u0 = from + k * wide, u1 = u0 + wide;
    mesh.quad([side.at(u0, AWNING_DEPTH, y0), side.at(u1, AWNING_DEPTH, y0), side.at(u1, 0.02, y1), side.at(u0, 0.02, y1)], [shade, shade, lit, lit], 'wood',
      [[0, 0], [wide * 0.5, 0], [wide * 0.5, 1.4], [0, 1.4]], [outward[0], 1.6, outward[1]]);
    mesh.quad([side.at(u0, AWNING_DEPTH, y0 - hang), side.at(u1, AWNING_DEPTH, y0 - hang), side.at(u1, AWNING_DEPTH, y0), side.at(u0, AWNING_DEPTH, y0)], [shade, shade, colour, colour], 'trim',
      [[0, 0], [wide, 0], [wide, hang], [0, hang]], out3);
    mesh.tri(side.at(u0, AWNING_DEPTH, y0 - hang), side.at(u1, AWNING_DEPTH, y0 - hang), side.at((u0 + u1) / 2, AWNING_DEPTH, y0 - hang - 0.16), [shade, shade, shade], 'trim',
      [[0, 0], [wide, 0], [wide / 2, 0.16]], out3);
  }
  const under = scale(awning, 0.45), end = scale(awning, 0.75);
  mesh.quad([side.at(from, AWNING_DEPTH, y0 - 0.04), side.at(to, AWNING_DEPTH, y0 - 0.04), side.at(to, 0.02, y1 - 0.04), side.at(from, 0.02, y1 - 0.04)], [under, under, under, under],
    'trim', [[0, 0], [run, 0], [run, 1.4], [0, 1.4]], DOWN);
  for (const [u, s] of [[from, -1], [to, 1]]) {
    mesh.tri(side.at(u, 0.02, y0), side.at(u, AWNING_DEPTH, y0), side.at(u, 0.02, y1), [end, end, end], 'trim', [[0, 0], [AWNING_DEPTH, 0], [0, 0.5]], [dir[0] * s, 0, dir[1] * s]);
  }
}

/** Framed panels in a row along the bare wall over a shop front with no name. */
function friezePanels(side: Wall, from: number, to: number, bottom: number, top: number, wall: RGB, tile: KitTile): void {
  if (top - bottom < 0.7) return;
  const { mesh, dir, outward, trim } = side, length = to - from;
  const count = Math.max(1, Math.round(length / 5.5)), half = length / count / 2 - 0.45;
  for (let k = 0; k < count; k++) {
    const centre = side.point(from + ((k + 0.5) * length) / count);
    mesh.panel(centre, dir, outward, 0.03, half, bottom, top, trim, 'trim');
    mesh.panel(centre, dir, outward, 0.05, half - 0.12, bottom + 0.12, top - 0.12, scale(wall, 0.9), tile);
  }
}

/** The middle of many one-floor shops' fronts stands up above the rest, with a cap of its own. */
function falseFront(side: Wall, seed: number, floors: number, top: number, wall: RGB, trim: RGB, tile: KitTile): void {
  const { length } = side;
  if (floors > 1 || length < 8 || seededRandom(seed ^ 0xfa15e)() > 0.7) return;
  const half = Math.min(length * 0.24, 7), middle = length / 2, high = top + 0.06 + Math.min(1.1, half * 0.35);
  side.box([middle - half, middle + half], [-0.3, 0.12], [top + 0.06, high], scale(wall, 1.04, 0.02), tile, true);
  side.box([middle - half - 0.14, middle + half + 0.14], [-0.4, 0.28], [high, high + 0.2], trim, 'trim', true);
}

/** What stands on a flat roof, squared up with the longest wall: air conditioning, skylights and vents. */
function roofClutter(mesh: Painter, ring: Point[], walls: readonly Wall[], roofY: number, area: number, random: () => number): void {
  const { dir } = longest(walls);
  // The biggest roofs have more on them, and bigger.
  const pieces = area < 150 ? 0 : Math.min(36, 2 + Math.floor(area / 350)), size = area > 2000 ? 1.45 : 1;
  const taken: Point[] = [];
  for (let k = 0; k < pieces; k++) {
    const spot = pointInside(ring, random), kind = k % 3;
    const w = (1.6 + random() * 1.4) * size, d = (1.2 + random() * 0.8) * size, h = (0.9 + random() * 0.6) * Math.sqrt(size);
    if (!spot || taken.some(([x, z]) => Math.hypot(x - spot[0], z - spot[1]) < 4 * size)) continue;
    taken.push(spot);
    // An air conditioner stands on a wider curb.
    if (kind === 0) roofBox(mesh, spot, dir, roofY, w + 0.7, d + 0.7, 0.22, scale(ROOFTOP_UNITS, 0.62));
    if (kind === 0) roofBox(mesh, spot, dir, roofY, w, d, h, ROOFTOP_UNITS);
    else if (kind === 1) roofBox(mesh, spot, dir, roofY, w * 1.2, d * 1.2, 0.35, AWNING_CREAM, SKYLIGHT);
    else roofBox(mesh, spot, dir, roofY, 0.45, 0.45, 0.8, scale(ROOFTOP_UNITS, 0.8));
  }
}

/** A box on the roof; with `glass`, a skylight. */
function roofBox(mesh: Painter, [x, z]: Point, dir: Point, roofY: number, w: number, d: number, h: number, colour: RGB, glass?: RGB): void {
  const c = (su: number, sv: number, y: number): V3 => [x + (dir[0] * su * w - dir[1] * sv * d) / 2, y, z + (dir[1] * su * w + dir[0] * sv * d) / 2];
  const low = scale(colour, 0.78), y = roofY + h;
  const corners: Point[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  corners.forEach(([au, av], i) => {
    const [bu, bv] = corners[(i + 1) % 4], u = (au + bu) / 2, v = (av + bv) / 2, across = u ? d : w;
    mesh.quad([c(au, av, roofY), c(bu, bv, roofY), c(bu, bv, y), c(au, av, y)], [low, low, colour, colour], 'iron',
      [[0, 0], [across, 0], [across, h], [0, h]], [dir[0] * u - dir[1] * v, 0, dir[1] * u + dir[0] * v]);
  });
  const lid = (k: number, at: number, shade: RGB) => mesh.quad([c(-k, -k, at), c(k, -k, at), c(k, k, at), c(-k, k, at)], [shade, shade, shade, shade], 'iron',
    [[0, 0], [w, 0], [w, d], [0, d]], UP);
  lid(1, y, colour);
  if (glass) lid(0.82, y + 0.03, glass);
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
