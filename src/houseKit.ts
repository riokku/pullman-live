import * as THREE from 'three';
import { SWATCH_BASE, SWATCHES, type Swatch } from './paintedSheet';
import { RAIL_HEIGHT, type Railing } from './railings';
import { seededRandom } from './random';
import { roofTileShift } from './roofTiles';
import type { HouseTrim } from './houseTrim';
import { Basement, drawFoundation, foundationFinish, type FootWall } from './foundations';

/**
 * Storybook houses built in code from their real outlines (decision 0012).
 *
 * Every house keeps its true shape and place. Its outline is split into a few overlapping
 * rectangles, and each gets its own pitched roof, so an L-shaped house gets a cross-gabled
 * roof and a T-shaped one a wing. The walls are lap siding on a masonry base (foundations.ts), the roofs
 * are shingles with deep eaves and a cream edge, and each house gets framed windows (some lit
 * at night), a front door facing the street, shutters or a chimney on some, and a little
 * wonkiness. Everything is painted with tiles of the shared sheet (decision 0011), with the
 * painted light carried in the vertex colours, like the hand-made landmarks.
 */

export type Point = [number, number];
export type V3 = [number, number, number];
/** A colour in the renderer's working (linear) space, as THREE.Color holds it. */
export type RGB = [number, number, number];

/**
 * Each tile's real size in metres (across, up), as `docs/painting/painted_sheet.py` paints it,
 * so a board or a shingle is the same size on every house.
 */
export const TILE_METRES: Record<'brick' | 'stone' | 'trim' | 'glass' | 'wood' | 'siding' | 'shingle' | 'flat_roof' | 'iron', [number, number]> = {
  brick: [2.7, 2.88],
  stone: [3.0, 1.5],
  trim: [3.0, 3.0],
  flat_roof: [6.0, 6.0],
  glass: [2.0, 2.0],
  wood: [1.6, 1.6],
  siding: [2.4, 2.4],
  shingle: [2.4, 2.4],
  iron: [2.0, 2.0],
};
export type KitTile = keyof typeof TILE_METRES;

/** How far the roof reaches past the long walls, and past a gable end (metres). */
export const EAVES_OVERHANG = 0.45;
export const GABLE_OVERHANG = 0.32;
/** How far a gable's underside reaches back in, past the wall it stands on (metres). */
const GABLE_UNDERSIDE = 0.6;
/** How deep the painted board along the roof's edge is (metres). */
export const FASCIA = 0.16;
/** How steep the roofs are: rise for each metre of the house's width, and the highest rise. */
const PITCH = 0.42;
const MAX_RISE = 3.4;

/** One rectangle of a house, with its own pitched roof running along its length. */
export interface RoofBlock {
  centre: Point;
  /** Unit direction of the ridge, and across it. */
  along: Point;
  across: Point;
  halfLength: number;
  halfWidth: number;
  rise: number;
  /** The roof's two ends (the -along end, then the +along end): a gable wall or a sloped hip. */
  ends: ['gable' | 'hip', 'gable' | 'hip'];
}

/** A house's roofs. With no blocks the house has a flat roof (an outline that isn't square-cornered and isn't convex). */
export interface RoofPlan {
  blocks: RoofBlock[];
  /** For an odd outline with no blocks: a pyramid roof up to its middle, if it is convex. */
  pyramid: boolean;
  /** The highest rise of any roof above the eaves. */
  rise: number;
}

/** Outline corners closer than this are treated as lined up (metres). */
const SNAP = 0.4;
/** A wall is square-cornered if it turns from the house's main direction by less than about 10°. */
const SQUARE_TOLERANCE = 0.17;
/** At most this many roof rectangles per house; smaller pieces left over get the flat ceiling. */
const MAX_BLOCKS = 4;
const MIN_BLOCK_AREA = 5;

/**
 * Splits a house's outline into a few overlapping rectangles, each to get its own pitched roof.
 * Each rectangle is the largest that still covers some of the house no roof covers yet. A roof
 * end gets a gable wall where it lies along an outside wall, and a hip (a sloped end) where it
 * runs into another rectangle's roof, so roofs meet without gable walls poking out of them.
 * `hipped` turns every end into a hip, for the houses that have hipped roofs.
 */
export function planRoof(ring: Point[], hipped = false): RoofPlan {
  const frame = mainDirection(ring);
  const local = ring.map(([x, z]): Point => [x * frame[0] + z * frame[1], -x * frame[1] + z * frame[0]]);
  if (!squareCornered(local)) {
    const pyramid = isConvex(ring);
    return { blocks: [], pyramid, rise: pyramid ? Math.min(narrowest(ring) * PITCH, MAX_RISE) : 0 };
  }
  const us = clusters(local.map((p) => p[0]));
  const ws = clusters(local.map((p) => p[1]));
  const snapped = local.map(([u, w]): Point => [nearest(us, u), nearest(ws, w)]);
  const nu = us.length - 1, nw = ws.length - 1;
  const inside: boolean[][] = [];
  for (let i = 0; i < nu; i++) {
    inside.push([]);
    for (let j = 0; j < nw; j++) inside[i].push(pointInRing([(us[i] + us[i + 1]) / 2, (ws[j] + ws[j + 1]) / 2], snapped));
  }
  const covered = inside.map((row) => row.map(() => false));
  const cellArea = (i: number, j: number) => (us[i + 1] - us[i]) * (ws[j + 1] - ws[j]);
  const rects: { i0: number; i1: number; j0: number; j1: number }[] = [];
  while (rects.length < MAX_BLOCKS) {
    let best: { i0: number; i1: number; j0: number; j1: number; fresh: number; area: number } | null = null;
    for (let i0 = 0; i0 < nu; i0++) for (let i1 = i0 + 1; i1 <= nu; i1++) {
      for (let j0 = 0; j0 < nw; j0++) {
        for (let j1 = j0 + 1; j1 <= nw; j1++) {
          let full = true, fresh = 0, area = 0;
          for (let i = i0; i < i1 && full; i++) for (let j = j0; j < j1; j++) {
            if (!inside[i][j]) { full = false; break; }
            area += cellArea(i, j);
            if (!covered[i][j]) fresh += cellArea(i, j);
          }
          if (!full) break; // a taller rectangle from the same corner can't be full either
          if (!best || fresh > best.fresh + 1e-6 || (Math.abs(fresh - best.fresh) <= 1e-6 && area > best.area)) {
            best = { i0, i1, j0, j1, fresh, area };
          }
        }
      }
    }
    if (!best || best.fresh < MIN_BLOCK_AREA) break;
    for (let i = best.i0; i < best.i1; i++) for (let j = best.j0; j < best.j1; j++) covered[i][j] = true;
    rects.push(best);
  }

  const toMap = (u: number, w: number): Point => [u * frame[0] - w * frame[1], u * frame[1] + w * frame[0]];
  const boxes = rects.map(({ i0, i1, j0, j1 }) => ({ u0: us[i0], u1: us[i1], w0: ws[j0], w1: ws[j1] }));
  const blocks = boxes.map((box, index): RoofBlock => {
    const du = box.u1 - box.u0, dw = box.w1 - box.w0;
    const longU = du >= dw;
    const halfLength = (longU ? du : dw) / 2, halfWidth = (longU ? dw : du) / 2;
    const cu = (box.u0 + box.u1) / 2, cw = (box.w0 + box.w1) / 2;
    const alongLocal: Point = longU ? [1, 0] : [0, 1];
    const acrossLocal: Point = longU ? [0, 1] : [-1, 0];
    const ends = ([-1, 1] as const).map((side) => {
      if (hipped) return 'hip' as const;
      const endU = cu + alongLocal[0] * halfLength * side, endW = cw + alongLocal[1] * halfLength * side;
      const corners: Point[] = [-1, 0, 1].map((k) => [endU + acrossLocal[0] * halfWidth * k, endW + acrossLocal[1] * halfWidth * k]);
      const onWall = corners.every((p) => distanceToRing(p, snapped) < 0.25);
      const step = Math.min(0.5, halfLength / 2);
      const within: Point = [endU - alongLocal[0] * step * side, endW - alongLocal[1] * step * side];
      const underAnother = boxes.some((other, o) => o !== index && within[0] > other.u0 + 0.05 && within[0] < other.u1 - 0.05 && within[1] > other.w0 + 0.05 && within[1] < other.w1 - 0.05);
      return onWall && !underAnother ? 'gable' as const : 'hip' as const;
    }) as RoofBlock['ends'];
    return {
      centre: toMap(cu, cw),
      along: toMap(alongLocal[0], alongLocal[1]),
      across: toMap(acrossLocal[0], acrossLocal[1]),
      halfLength,
      halfWidth,
      rise: Math.min(halfWidth * 2 * PITCH, MAX_RISE),
      ends,
    };
  });
  return { blocks, pyramid: false, rise: blocks.reduce((most, b) => Math.max(most, b.rise), 0) };
}

/** Where a house stands and how it is coloured. */
export interface HouseSite {
  /** The outline, anticlockwise seen from above (as `footprint` gives it). */
  ring: Point[];
  plan: RoofPlan;
  /** The bottom of the foundation (a little below the lowest ground), the ground floor, and the top of the walls. */
  base: number;
  floor: number;
  eaves: number;
  seed: number;
  wall: RGB;
  roof: RGB;
  /** The nearest point of a street, so the front door faces it (null: none nearby). */
  street: Point | null;
  /** The height of the ground, for the foot of the base, and so an apartment building's stairs reach it on a slope (default: level). */
  groundAt?: (x: number, z: number) => number;
  /** How many floors: more than one for an apartment building (a row of windows on each). Default 1. */
  storeys?: number;
  /** Where driveways run up to its garages, so the walls there are kept for the garage doors (see surveyedHouse.ts). */
  garages?: { x: number; z: number; width: number }[];
}

/** A house as triangles: three corners each, with colour, tile mark and tile position per corner. */
export interface HouseMesh {
  positions: number[];
  colours: number[];
  /** SWATCH_BASE plus the tile's number on the shared sheet, per corner. */
  painted: number[];
  /** Per corner, its place in the tile, counted in tiles. */
  paintedUv: number[];
  /** The middle of its chimney's top, if it has a chimney (smoke rises from it: see chimneySmoke.ts). */
  chimney?: V3;
  /** How high its outside wall is at a spot on the outline, for a garage door to fit under; null where a porch is open (surveyed houses only). */
  wallTop?: (x: number, z: number) => number | null;
  /** Where its solid woodwork goes, for when it's near the camera (see houseTrim.ts). */
  trim?: HouseTrim;
  /** An apartment building's railings, which are drawn on their own (see railings.ts). */
  railings?: Railing[];
  /** A block's woodwork, a stretch of wall at a time, as blocks can be far bigger than a house (see shopKit.ts). */
  trims?: HouseTrim[];
}

export const UP: V3 = [0, 1, 0];
export const DOWN: V3 = [0, -1, 0];

/**
 * Painted siding colours for the storybook houses: soft but clearly different from one house to
 * the next (the plain map's house colours are nearly all cream). The siding tile darkens them a
 * little with its board shadows.
 */
export const SIDING_COLOURS = [
  '#efe3c4', '#cfdcbc', '#bcd2dc', '#f0d295', '#e0ae98', '#aecaa6', '#e2c0b6',
  '#a9bdd0', '#f6f0e2', '#d2ad86', '#98b498', '#c47e72', '#d9cfe0', '#f2e2a8',
];

/** sRGB colours as the renderer's vertex colours. */
export function linear(hex: string): RGB {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}
export const TRIMS = ['#f4ecd8', '#f4ecd8', '#f4ecd8', '#fbf7ee', '#fbf7ee', '#6b4b36'].map(linear);
export const DOORS = ['#8f3a2c', '#2f5a4c', '#34506e', '#c49a35', '#5b3c2a', '#6f2f45', '#3d6b6b'].map(linear);
const CHIMNEYS = ['#a0523f', '#8c4a3c', '#9b958c'].map(linear);
const FLUE: RGB = [0.03, 0.03, 0.03];
/** Lit rooms in the usual teal glass, blue enough to glow at night (LIT_GLASS_BLUE); dark rooms a deeper teal. */
export const LIT_GLASS: RGB = [0.06, 0.16, 0.2];
const DARK_GLASS: RGB = [0.04, 0.09, 0.1];
/** How many rooms have their lights on after dark. */
export const LIT_SHARE = 0.6;
/** Painted wooden decks for apartment walkways, stairs and balconies. */
const DECK = linear('#9a7652');
/** How far an apartment walkway reaches out from its wall, and how wide its stairs are (metres). */
const WALKWAY_DEPTH = 1.5;
const STAIR_WIDTH = 1.0;
/** Those stairs' concrete treads and landings. */
const TREAD = linear('#b8ad9c');
/** How high a house's ground-floor window sills are above its floor (metres): a little low, as its eaves are. */
const SILL = 0.68;
/** How many houses have window boxes. */
const BOX_SHARE = 0.45;

export const scale = (c: RGB, k: number, warm = 0): RGB => [c[0] * k * (1 + warm), c[1] * k, c[2] * k * (1 - warm)];

/** Builds one storybook house. */
export function buildHouse(site: HouseSite): HouseMesh {
  const random = seededRandom(site.seed ^ 0x51f15e);
  const out: HouseMesh = { positions: [], colours: [], painted: [], paintedUv: [] };
  const mesh = new Painter(out);
  const trim = TRIMS[Math.floor(random() * TRIMS.length)];
  const door = DOORS[Math.floor(random() * DOORS.length)];
  const { ring, base, floor, eaves } = site;
  const storeys = Math.max(1, Math.round(site.storeys ?? 1));
  // Shutters on some houses (not on apartment buildings: they'd double the triangles of all those windows).
  const shutters = random() < 0.25 && storeys === 1;
  const area = Math.abs(signedArea(ring));
  const shed = area < 35 && storeys === 1;
  const wood: HouseTrim = { trim, door, roof: scale(site.roof, 0.9), centre: centroid(ring), windows: [], doors: [], walls: [], gables: [] };
  out.trim = wood;
  // The underside of the roof's overhang meets the walls here: a house's windows and door stop short of it.
  const soffit = site.plan.blocks.reduce((low, b) => Math.min(low, eaves - (b.rise * EAVES_OVERHANG) / b.halfWidth - FASCIA), eaves);

  // Walls: a masonry base, then lap siding up to the eaves, darker low down and warm at the top.
  let around = 0;
  const foundation = foundationFinish(site.wall, site.seed);
  const footWall = ([x0, z0]: Point, [x1, z1]: Point, length: number): FootWall => {
    const dir: Point = [(x1 - x0) / length, (z1 - z0) / length];
    return { start: [x0, z0], dir, outward: [-dir[1], dir[0]], length, floor, groundAt: site.groundAt ?? (() => base + 0.6) };
  };
  const wallLow = scale(site.wall, 0.84), wallHigh = scale(site.wall, 1.03, 0.02);
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    const length = Math.hypot(x1 - x0, z1 - z0);
    if (length < 1e-3) continue;
    const out3: V3 = [(z1 - z0) * -1, 0, x1 - x0];
    drawFoundation(mesh, footWall(ring[i], ring[(i + 1) % ring.length], length), base, foundation);
    mesh.quad(
      [[x0, floor, z0], [x1, floor, z1], [x1, eaves, z1], [x0, eaves, z0]],
      [wallLow, wallLow, wallHigh, wallHigh],
      'siding', [[around, -floor], [around + length, -floor], [around + length, -eaves], [around, -eaves]], out3,
    );
    around += length;
    wood.walls.push({
      x: x0, z: z0, dx: (x1 - x0) / length, dz: (z1 - z0) / length, length, floor, eaves,
      starts: length > 0.5 && outsideCorner(ring, i), ends: length > 0.5 && outsideCorner(ring, (i + 1) % ring.length),
    });
  }

  // A flat ceiling at the eaves, under the roofs: it fills any odd corner the roofs don't reach.
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
  const ceiling = scale(site.roof, 0.8);
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const corner = (k: number): V3 => [contour[k].x, eaves, contour[k].y];
    mesh.tri(corner(a), corner(b), corner(c), [ceiling, ceiling, ceiling], 'flat_roof',
      [[contour[a].x, contour[a].y], [contour[b].x, contour[b].y], [contour[c].x, contour[c].y]], UP);
  }

  const roofLow = scale(site.roof, 0.82), roofHigh = scale(site.roof, 1.06, 0.03);
  const shift = roofTileShift(site.seed);
  const gableEnds: { centre: Point; outward: Point; across: Point; rise: number }[] = [];
  site.plan.blocks.forEach((block) => {
    const wonk = () => (random() - 0.5) * 0.16;
    const ridgeLift: [number, number] = [wonk(), wonk()];
    const ridgeSide: [number, number] = [wonk() * 0.7, wonk() * 0.7];
    const { halfLength: hl, halfWidth: hw, rise } = block;
    const at = (l: number, s: number, y: number): V3 => [
      block.centre[0] + block.along[0] * l + block.across[0] * s, y,
      block.centre[1] + block.along[1] * l + block.across[1] * s,
    ];
    const drop = (rise * EAVES_OVERHANG) / hw;
    const edgeY = eaves - drop;
    const eaveL = block.ends.map((end, k) => (k === 0 ? -1 : 1) * (hl + (end === 'gable' ? GABLE_OVERHANG : EAVES_OVERHANG)));
    const ridgeL = block.ends.map((end, k) => (k === 0 ? -1 : 1) * (end === 'gable' ? hl + GABLE_OVERHANG : Math.max(hl - hw, 0)));
    if (ridgeL[0] > ridgeL[1]) ridgeL[0] = ridgeL[1] = 0;
    const ridge = (k: number): V3 => at(ridgeL[k], ridgeSide[k], eaves + rise + ridgeLift[k]);
    const r0 = ridge(0), r1 = ridge(1);
    const s0 = -hw - EAVES_OVERHANG, s1 = hw + EAVES_OVERHANG;
    const a0 = at(eaveL[0], s0, edgeY), a1 = at(eaveL[1], s0, edgeY);
    const b0 = at(eaveL[0], s1, edgeY), b1 = at(eaveL[1], s1, edgeY);
    const slope = Math.hypot(hw, rise) / rise; // metres along the roof for each metre down
    const down = (p: V3) => (eaves + rise - p[1]) * slope;
    const roofColour = (p: V3) => (p[1] > edgeY + 0.05 ? roofHigh : roofLow);
    const roofUv = (p: V3, l: number): Point => [shift + l, down(p)];
    // The two long slopes…
    mesh.quad([a0, a1, r1, r0], [a0, a1, r1, r0].map(roofColour), 'shingle',
      [roofUv(a0, eaveL[0]), roofUv(a1, eaveL[1]), roofUv(r1, ridgeL[1]), roofUv(r0, ridgeL[0])], UP);
    mesh.quad([b1, b0, r0, r1], [b1, b0, r0, r1].map(roofColour), 'shingle',
      [roofUv(b1, eaveL[1]), roofUv(b0, eaveL[0]), roofUv(r0, ridgeL[0]), roofUv(r1, ridgeL[1])], UP);
    // …the painted boards along their eaves, and the shadowed underside of the overhang.
    const fasciaColour = scale(trim, 0.95);
    const underside = scale(trim, 0.55);
    for (const [p, q, side] of [[a0, a1, -1], [b1, b0, 1]] as const) {
      const outward: V3 = [block.across[0] * side, 0, block.across[1] * side];
      mesh.quad([p, q, lower(q, FASCIA), lower(p, FASCIA)], [fasciaColour, fasciaColour, fasciaColour, fasciaColour], 'trim',
        [[0, -p[1]], [hl * 2, -q[1]], [hl * 2, -q[1] + FASCIA], [0, -p[1] + FASCIA]], outward);
      const wallP = at(eaveL[side < 0 ? 0 : 1], side * hw, edgeY - FASCIA), wallQ = at(eaveL[side < 0 ? 1 : 0], side * hw, edgeY - FASCIA);
      mesh.quad([lower(p, FASCIA), lower(q, FASCIA), wallQ, wallP], [underside, underside, underside, underside], 'trim',
        [[0, 0], [hl * 2, 0], [hl * 2, EAVES_OVERHANG], [0, EAVES_OVERHANG]], DOWN);
    }
    // The two ends: a gable wall with boards along the roof's edge, or a sloped hip.
    block.ends.forEach((end, k) => {
      const sign = k === 0 ? -1 : 1;
      const [ea, eb, r] = k === 0 ? [a0, b0, r0] : [a1, b1, r1];
      const outward: V3 = [block.along[0] * sign, 0, block.along[1] * sign];
      if (end === 'hip') {
        mesh.tri(ea, eb, r, [roofLow, roofLow, roofHigh], 'shingle', [roofUv(ea, s0), roofUv(eb, s1), roofUv(r, ridgeSide[k])], UP);
        mesh.quad([ea, eb, lower(eb, FASCIA), lower(ea, FASCIA)], [fasciaColour, fasciaColour, fasciaColour, fasciaColour], 'trim',
          [[s0, -ea[1]], [s1, -eb[1]], [s1, -eb[1] + FASCIA], [s0, -ea[1] + FASCIA]], outward);
        const inner = sign * hl;
        mesh.quad([lower(ea, FASCIA), lower(eb, FASCIA), at(inner, s1, edgeY - FASCIA), at(inner, s0, edgeY - FASCIA)],
          [underside, underside, underside, underside], 'trim', [[s0, 0], [s1, 0], [s1, EAVES_OVERHANG], [s0, EAVES_OVERHANG]], DOWN);
        return;
      }
      // Where the ridge crosses the gable wall (the ridge is a little crooked, so worked out along it).
      const wallL = sign * hl;
      const t = ridgeL[1] === ridgeL[0] ? 0 : (wallL - ridgeL[0]) / (ridgeL[1] - ridgeL[0]);
      const peak = at(wallL, ridgeSide[0] + (ridgeSide[1] - ridgeSide[0]) * t, r0[1] + (r1[1] - r0[1]) * t);
      const left = at(wallL, -hw, eaves), right = at(wallL, hw, eaves);
      mesh.tri(left, right, peak, [wallHigh, wallHigh, scale(site.wall, 1.06, 0.03)], 'siding',
        [[-hw, -eaves], [hw, -eaves], [0, -peak[1]]], outward);
      // The roof is squared up but real walls rarely are, so the gable can stand a little out from the wall
      // below: its underside reaches back past the wall, or the sky would show through the slit.
      const inner = sign * (hl - GABLE_UNDERSIDE), shade = scale(site.wall, 0.6);
      mesh.quad([left, right, at(inner, hw, eaves), at(inner, -hw, eaves)], [shade, shade, shade, shade], 'siding',
        [[-hw, 0], [hw, 0], [hw, GABLE_UNDERSIDE], [-hw, GABLE_UNDERSIDE]], DOWN);
      for (const e of [ea, eb]) {
        mesh.quad([e, r, lower(r, FASCIA), lower(e, FASCIA)], [fasciaColour, fasciaColour, fasciaColour, fasciaColour], 'trim',
          [[0, -e[1]], [hw, -r[1]], [hw, -r[1] + FASCIA], [0, -e[1] + FASCIA]], outward);
      }
      wood.gables.push({ feet: [ea, eb], peak: r, nx: outward[0], nz: outward[2] });
      gableEnds.push({
        centre: [block.centre[0] + block.along[0] * wallL, block.centre[1] + block.along[1] * wallL],
        outward: [outward[0], outward[2]],
        across: block.across,
        rise: peak[1] - eaves,
      });
    });
  });

  if (site.plan.pyramid) {
    const [cx, cz] = centroid(ring);
    const top: V3 = [cx, eaves + site.plan.rise, cz];
    for (let i = 0; i < ring.length; i++) {
      const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
      const length = Math.hypot(x1 - x0, z1 - z0);
      const slope = Math.hypot(site.plan.rise, Math.hypot(cx - x0, cz - z0));
      mesh.tri([x0, eaves, z0], [x1, eaves, z1], top, [roofLow, roofLow, roofHigh], 'shingle',
        [[shift, slope], [shift + length, slope], [shift + length / 2, 0]], UP);
    }
  }

  // Windows and the front door, on the outside walls.
  const doorWall = shed ? -1 : frontWall(ring, site.street);
  // Window boxes along the front of some houses (their own dice, so nothing else about the house changes).
  const boxes = storeys === 1 && !shed && seededRandom(site.seed ^ 0xb0c5)() < BOX_SHARE;
  const basement = new Basement(site.seed, storeys > 1);
  // An apartment building's floors: each its own height, with a painted band where they meet.
  const room = (eaves - floor) / storeys;
  const sills = storeys > 1
    ? Array.from({ length: storeys }, (_, k) => floor + k * room + 0.8)
    : room >= 5.4 ? [floor + SILL, floor + 3.6] : [floor + SILL];
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    const length = Math.hypot(x1 - x0, z1 - z0);
    if (length < 1.6) continue;
    const dir: Point = [(x1 - x0) / length, (z1 - z0) / length];
    const outward: Point = [-dir[1], dir[0]];
    if (shed && i !== longestWall(ring)) continue;
    // Houses have up to four windows a wall; an apartment building a window every few metres.
    const slots = shed ? 1 : storeys > 1 ? Math.max(1, Math.floor(length / 3.8)) : Math.min(4, Math.max(1, Math.floor(length / 3.4)));
    // A house has one front door; a long apartment building an entry every 16 metres or so.
    const doorSlots = new Set<number>();
    if (i === doorWall) {
      const doors = storeys > 1 ? Math.max(1, Math.round(length / 16)) : 1;
      for (let d = 0; d < doors; d++) doorSlots.add(nearestSlot(slots, length, doors === 1 ? 0.42 : (d + 0.5) / doors));
    }
    if (!shed) {
      // Where the base stands tall on a slope, a daylight basement (its own dice, so nothing above it changes).
      const along = (t: number): Point => [x0 + dir[0] * t, z0 + dir[1] * t];
      const { windows, door: back } = basement.openings(footWall(ring[i], ring[(i + 1) % ring.length], length), slots,
        i === doorWall ? [...doorSlots].map((k) => ((k + 0.5) * length) / slots) : null);
      for (const { at, width, bottom, height, lit } of windows) {
        const [x, z] = along(at);
        mesh.window([x, z], dir, outward, width, bottom, height, trim, lit);
        wood.windows.push({ x, z, nx: outward[0], nz: outward[1], width, bottom, height, shutters: false });
      }
      if (back) {
        const [x, z] = along(back.at), { width, bottom, height } = back;
        // Its frame runs down into the ground, which may slope a little across it.
        mesh.panel([x, z], dir, outward, 0.03, width / 2 + 0.14, bottom - 0.4, bottom + height + 0.16, trim, 'trim');
        mesh.panel([x, z], dir, outward, 0.055, width / 2, bottom, bottom + height, door, 'wood');
        wood.backDoor = { x, z, nx: outward[0], nz: outward[1], width, bottom, height, hood: false };
      }
    }
    const mid: Point = [(x0 + x1) / 2, (z0 + z1) / 2];
    for (let k = 1; k < storeys; k++) {
      const y = floor + k * room;
      mesh.panel(mid, dir, outward, 0.02, length / 2, y - 0.09, y + 0.09, scale(trim, 0.92), 'trim');
    }
    // An apartment building's street side: walkways along the upper floors, reached by outside stairs.
    const wall = new WallFrame(mesh, [x0, z0], dir, outward, out.railings ??= [], wood.boards ??= []);
    const walkways = i === doorWall && storeys > 1 && addWalkways(wall, length, base, floor, room, storeys, trim, site.groundAt);
    // Its other long walls: balconies on the upper floors, at every third window.
    const balconies = i !== doorWall && storeys > 1 && length >= 8;
    for (let k = 0; k < slots; k++) {
      const t = ((k + 0.5) * length) / slots + (random() - 0.5) * 0.12;
      let windowSills = sills;
      if (doorSlots.has(k)) {
        if (t < 0.75 || length - t < 0.75) continue;
        const height = Math.min(2.1, room - 0.3, storeys === 1 ? Math.max(soffit - floor - 0.18, 1.7) : Infinity);
        if (height < 1.6) continue;
        const centre: Point = [x0 + dir[0] * t, z0 + dir[1] * t];
        for (let f = 0; f < (walkways ? storeys : 1); f++) {   // with walkways, a front door on every floor
          const y = floor + f * room;
          mesh.panel(centre, dir, outward, 0.03, 0.62, y, Math.min(y + height + 0.22, floor + (f + 1) * room - 0.06), trim, 'trim');
          mesh.panel(centre, dir, outward, 0.055, 0.48, y, y + height, door, 'wood');
          wood.doors.push({ x: centre[0], z: centre[1], nx: outward[0], nz: outward[1], width: 0.96, bottom: y, height, hood: storeys === 1 && soffit - floor - height > 1.1 });
        }
        if (storeys === 1 || walkways) continue;
        windowSills = sills.slice(1); // the stairs' landings above an entry still have windows
      }
      if (t < 0.8 || length - t < 0.8) continue;
      const width = length / slots < 2 ? 0.75 : 1.05;
      const balcony = balconies && k % 3 === 1 && t > 1.6 && length - t > 1.6;
      for (const sill of windowSills) {
        const level = sill - 0.8;   // the floor this window is on
        if (balcony && level > floor + 0.1) {
          // A glass door out onto a little balcony with a railing.
          wall.balcony(t, level, trim);
          mesh.window([x0 + dir[0] * t, z0 + dir[1] * t], dir, outward, 1.05, level + 0.1, Math.min(2.0, room - 0.45), trim, random() < LIT_SHARE);
          continue;
        }
        const height = Math.min(1.35, storeys > 1 ? room - 1.1 : soffit - 0.24 - sill);
        if (height < 0.7) continue;
        const wobble = (random() - 0.5) * 0.06;
        const centre: Point = [x0 + dir[0] * t, z0 + dir[1] * t];
        mesh.window(centre, dir, outward, width, sill + wobble, height, trim, random() < LIT_SHARE);
        wood.windows.push({ x: centre[0], z: centre[1], nx: outward[0], nz: outward[1], width, bottom: sill + wobble, height, shutters, box: boxes && i === doorWall });
        if (shutters) {
          for (const side of [-1, 1]) {
            const c: Point = [centre[0] + dir[0] * side * (width / 2 + 0.1 + width * 0.22), centre[1] + dir[1] * side * (width / 2 + 0.1 + width * 0.22)];
            mesh.panel(c, dir, outward, 0.045, width * 0.22, sill + wobble - 0.02, sill + wobble + height + 0.02, door, 'wood');
          }
        }
      }
    }
  }

  // A small attic window in the tall gables.
  for (const gable of gableEnds) {
    if (gable.rise < 1.9 || shed) continue;
    const height = Math.min(0.8, gable.rise - 1.1);
    mesh.window(gable.centre, gable.across, gable.outward, 0.62, eaves + 0.3, height, trim, random() < LIT_SHARE * 0.6);
    wood.windows.push({ x: gable.centre[0], z: gable.centre[1], nx: gable.outward[0], nz: gable.outward[1], width: 0.62, bottom: eaves + 0.3, height, shutters: false });
  }

  // A brick chimney on some houses, poking up through the roof near one end.
  const main = site.plan.blocks[0];
  if (main && !shed && storeys === 1 && main.halfWidth >= 2 && random() < 0.45) {
    const l = (random() < 0.5 ? -1 : 1) * main.halfLength * (0.45 + random() * 0.25);
    const s = (random() < 0.5 ? -1 : 1) * main.halfWidth * (0.1 + random() * 0.3);
    const roofY = eaves + main.rise * (1 - Math.abs(s) / main.halfWidth);
    const cx = main.centre[0] + main.along[0] * l + main.across[0] * s;
    const cz = main.centre[1] + main.along[1] * l + main.across[1] * s;
    const lean: Point = [(random() - 0.5) * 0.1, (random() - 0.5) * 0.1];
    const top = roofY + 0.9 + random() * 0.3;
    out.chimney = [cx + lean[0], top, cz + lean[1]];
    mesh.chimney([cx, cz], main.along, main.across, top, eaves, lean, CHIMNEYS[Math.floor(random() * CHIMNEYS.length)]);
  }
  return out;
}

/**
 * Walkways along the upper floors of an apartment building's street side, each with a railing, on
 * posts down to the ground, and outside stairs up to them just beyond the walkways. The stairs turn
 * back on themselves at a landing halfway up each storey, so they stay at one end of the wall
 * (decision 0231). False (nothing built) if the wall is too short.
 */
function addWalkways(wall: WallFrame, length: number, base: number, floor: number, room: number, storeys: number, trim: RGB, groundAt?: HouseSite['groundAt']): boolean {
  const start = 0.6, steep = 1.25, landing = 1.05;   // `steep`: each flight's length along the wall for its height, a comfortable slope
  if (length < 10 || start + (storeys - 1) * (room * steep + 0.4) > length - 0.6) return false;
  const top = floor + (storeys - 1) * room, foot = start + landing;
  const near: [number, number] = [WALKWAY_DEPTH, WALKWAY_DEPTH + STAIR_WIDTH], far: [number, number] = [near[1], near[1] + STAIR_WIDTH];
  // Where the ground drops away from the front doors, the ground floor has a walkway too, with stairs down.
  const [x, , z] = wall.at(foot, near[1], 0), ground = Math.max(base, groundAt?.(x, z) ?? floor);
  const raised = floor - ground > 0.7;
  let from = raised ? ground : Math.min(floor, ground);
  for (let k = raised ? 0 : 1; k < storeys; k++) {
    const y = floor + k * room;
    wall.ledge([0.15, length - 0.15], [0, WALKWAY_DEPTH], [y - 0.22, y], DECK);
    wall.railing(0.15, start, WALKWAY_DEPTH - 0.06, y, trim);
    wall.railing(foot, length - 0.15, WALKWAY_DEPTH - 0.06, y, trim);
    // The landing the stairs arrive on, level with the walkway, open to it and to the flight up.
    wall.ledge([start, foot], [near[0], far[1]], [y - 0.16, y], TREAD);
    wall.side(start + 0.05, near[0], far[1] - 0.05, y, trim);
    wall.railing(start, foot, far[1] - 0.05, y, trim);
    if (k === storeys - 1) wall.side(foot, near[1], far[1] - 0.05, y, trim);
    if (y - from < 1.6) {
      // A few steps up from the ground.
      wall.flight(foot + (y - from) * steep, foot, near, from, y, trim);
    } else {
      const half = (from + y) / 2, turn = foot + (half - from) * steep;
      wall.flight(foot, turn, far, from, half, trim);
      wall.ledge([turn, turn + landing], [near[0], far[1]], [half - 0.16, half], TREAD);
      wall.railing(turn, turn + landing, far[1] - 0.05, half, trim);
      wall.side(turn + landing - 0.05, near[0], far[1] - 0.05, half, trim);
      wall.flight(turn, foot, near, half, y, trim);
      for (const n of [near[0] + 0.12, far[1] - 0.12]) wall.post(turn + landing - 0.12, n, base, half - 0.16, trim);
    }
    from = y;
  }
  wall.post(start + 0.12, far[1] - 0.12, base, top - 0.16, trim);
  // Posts under the walkways' outer edge, about every 6 metres.
  const posts = Math.max(2, Math.round(length / 6) + 1);
  for (let p = 0; p < posts; p++) {
    const u = 0.35 + ((length - 0.7) * p) / (posts - 1);
    wall.post(u, WALKWAY_DEPTH - 0.2, base, top - 0.22, trim);
  }
  return true;
}

/** Draws pieces standing out from one wall: `u` metres along it, `n` out from it, `y` up. */
class WallFrame {
  constructor(private readonly mesh: Painter, private readonly origin: Point, private readonly dir: Point, private readonly outward: Point,
    private readonly railings: Railing[], private readonly boards: NonNullable<HouseTrim['boards']>) {}

  at(u: number, n: number, y: number): V3 {
    return [this.origin[0] + this.dir[0] * u + this.outward[0] * n, y, this.origin[1] + this.dir[1] * u + this.outward[1] * n];
  }

  /** A deck slab from the wall out to `n[1]`: top, front, ends and underside (not the side against the wall). */
  ledge([u0, u1]: [number, number], [n0, n1]: [number, number], [y0, y1]: [number, number], colour: RGB): void {
    const p = (u: number, n: number, y: number) => this.at(u, n, y);
    const out: V3 = [this.outward[0], 0, this.outward[1]], along: V3 = [this.dir[0], 0, this.dir[1]];
    const side = scale(colour, 0.85), under = scale(colour, 0.55);
    this.mesh.quad([p(u0, n0, y1), p(u1, n0, y1), p(u1, n1, y1), p(u0, n1, y1)], [colour, colour, colour, colour], 'wood',
      [[u0, n0], [u1, n0], [u1, n1], [u0, n1]], UP);
    this.mesh.quad([p(u0, n1, y0), p(u1, n1, y0), p(u1, n1, y1), p(u0, n1, y1)], [side, side, side, side], 'wood',
      [[u0, -y0], [u1, -y0], [u1, -y1], [u0, -y1]], out);
    this.mesh.quad([p(u0, n0, y0), p(u1, n0, y0), p(u1, n1, y0), p(u0, n1, y0)], [under, under, under, under], 'wood',
      [[u0, n0], [u1, n0], [u1, n1], [u0, n1]], DOWN);
    for (const [u, sign] of [[u0, -1], [u1, 1]] as const) {
      this.mesh.quad([p(u, n0, y0), p(u, n1, y0), p(u, n1, y1), p(u, n0, y1)], [side, side, side, side], 'wood',
        [[n0, -y0], [n1, -y0], [n1, -y1], [n0, -y1]], [along[0] * sign, 0, along[2] * sign]);
    }
  }

  /** A railing along the wall, `n` metres out, from `u0` to `u1`, standing on a deck at `y`: seen from both sides. */
  railing(u0: number, u1: number, n: number, y: number, colour: RGB): void {
    if (u1 - u0 < 0.3) return;
    this.rail([u0, n, y], [u1, n, y], colour);
  }

  /** A railing out from the wall, `u` along it, from `n0` to `n1`, standing on a deck at `y`. */
  side(u: number, n0: number, n1: number, y: number, colour: RGB): void {
    this.rail([u, n0, y], [u, n1, y], colour);
  }

  /** A railing from one spot to another, each `u` along the wall, `n` out and at height `y`: its panel, and a solid handrail along the top. */
  private rail(from: V3, to: V3, colour: RGB): void {
    this.railings.push({ from: this.at(...from), to: this.at(...to), colour });
    const wide = 0.05, deep = 0.08, low = scale(colour, 0.85);
    // Across the rail: out from the wall, or along it for a balcony's sides.
    const across: Point = Math.abs(to[0] - from[0]) > 0.01 ? [0, wide] : [wide, 0];
    const p = ([u, n, y]: V3, side: number, down: number) => this.at(u + across[0] * side, n + across[1] * side, y + RAIL_HEIGHT + 0.03 - down);
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const uv: Point[] = [[0, 0], [length, 0], [length, deep], [0, deep]];
    this.mesh.quad([p(from, -1, 0), p(to, -1, 0), p(to, 1, 0), p(from, 1, 0)], [colour, colour, colour, colour], 'trim', uv, UP);
    for (const side of [-1, 1]) {
      const x = this.dir[0] * across[0] + this.outward[0] * across[1], z = this.dir[1] * across[0] + this.outward[1] * across[1];
      this.mesh.quad([p(from, side, deep), p(to, side, deep), p(to, side, 0), p(from, side, 0)], [low, low, colour, colour], 'trim', uv, [x * side, 0, z * side]);
    }
  }

  /** A flight of outside stairs from `n0` to `n1` out from the wall, climbing along it from `y0` at `u0` to `y1` at `u1` (either way): concrete treads between painted metal sides, with a railing on its outer side. */
  flight(u0: number, u1: number, [n0, n1]: [number, number], y0: number, y1: number, colour: RGB): void {
    const thick = 0.25;
    const p = (u: number, n: number, y: number) => this.at(u, n, y);
    const slope = Math.hypot(u1 - u0, y1 - y0);
    const out: V3 = [this.outward[0], 0, this.outward[1]], back: V3 = [-out[0], 0, -out[2]];
    const side = scale(colour, 0.75), under = scale(TREAD, 0.55);
    this.mesh.quad([p(u0, n0, y0), p(u1, n0, y1), p(u1, n1, y1), p(u0, n1, y0)], [TREAD, TREAD, TREAD, TREAD], 'trim',
      [[n0, 0], [n0, slope], [n1, slope], [n1, 0]], UP);
    this.mesh.quad([p(u0, n0, y0 - thick), p(u1, n0, y1 - thick), p(u1, n1, y1 - thick), p(u0, n1, y0 - thick)], [under, under, under, under], 'trim',
      [[n0, 0], [n0, slope], [n1, slope], [n1, 0]], DOWN);
    for (const [n, facing] of [[n1, out], [n0, back]] as const) {
      this.mesh.quad([p(u0, n, y0 - thick), p(u1, n, y1 - thick), p(u1, n, y1), p(u0, n, y0)], [side, side, side, side], 'trim',
        [[u0, -y0 + thick], [u1, -y1 + thick], [u1, -y1], [u0, -y0]], facing);
    }
    this.rail([u0, n1 - 0.06, y0], [u1, n1 - 0.06, y1], colour);
    // Real steps, for when the camera is near.
    const steps = Math.max(1, Math.round((y1 - y0) / 0.19)), tread = (u1 - u0) / steps, rise = (y1 - y0) / steps;
    for (let k = 0; k < steps; k++) {
      const y = y0 + (k + 1) * rise, [a, b] = [u0 + k * tread, u0 + (k + 1) * tread].sort((s, t) => s - t);
      this.boards.push({ from: this.at(a, 0, y), to: this.at(b, 0, y), tall: rise + 0.03, nx: this.outward[0], nz: this.outward[1], near: n0, far: n1 - 0.12, colour: k % 2 ? TREAD : scale(TREAD, 0.94) });
    }
  }

  /** A square post `n` metres out from the wall, from `y0` up to `y1`. */
  post(u: number, n: number, y0: number, y1: number, colour: RGB): void {
    const h = 0.1;
    const p = (du: number, dn: number, y: number) => this.at(u + du, n + dn, y);
    const low = scale(colour, 0.7);
    const faces: [[number, number], [number, number], V3][] = [
      [[-h, h], [h, h], [this.outward[0], 0, this.outward[1]]],
      [[h, -h], [-h, -h], [-this.outward[0], 0, -this.outward[1]]],
      [[-h, -h], [-h, h], [-this.dir[0], 0, -this.dir[1]]],
      [[h, h], [h, -h], [this.dir[0], 0, this.dir[1]]],
    ];
    for (const [[ua, na], [ub, nb], facing] of faces) {
      this.mesh.quad([p(ua, na, y0), p(ub, nb, y0), p(ub, nb, y1), p(ua, na, y1)], [low, low, colour, colour], 'trim',
        [[0, -y0], [0.2, -y0], [0.2, -y1], [0, -y1]], facing);
    }
  }

  /** A little balcony on the floor at `y`, centred `u` metres along the wall: a deck and a railing round its three open sides. */
  balcony(u: number, y: number, trim: RGB): void {
    const half = 1.15, depth = 1.15;
    this.ledge([u - half, u + half], [0, depth], [y - 0.2, y], DECK);
    this.railing(u - half, u + half, depth - 0.04, y, trim);
    for (const sign of [-1, 1]) this.rail([u + sign * (half - 0.05), 0, y], [u + sign * (half - 0.05), depth - 0.04, y], trim);
  }
}

/** Lowered by `by` metres. */
export function lower(p: V3, by: number): V3 {
  return [p[0], p[1] - by, p[2]];
}

/** Writes painted triangles. */
export class Painter {
  constructor(private readonly out: HouseMesh) {}

  /** A triangle, wound to face `facing`, painted with `tile`; `uv` in metres across and up the tile. */
  tri(p: V3, q: V3, r: V3, colours: RGB[], tile: KitTile, uv: Point[], facing: V3): void {
    const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const size = Math.hypot(n[0], n[1], n[2]);
    if (size < 1e-6) return; // no area: nothing to draw
    const order = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] < 0 ? [0, 2, 1] : [0, 1, 2];
    const corners = [p, q, r];
    const [tw, th] = TILE_METRES[tile];
    const mark = SWATCH_BASE + SWATCHES.indexOf(tile as Swatch);
    for (const k of order) {
      this.out.positions.push(...corners[k]);
      this.out.colours.push(...colours[k]);
      this.out.painted.push(mark);
      this.out.paintedUv.push(uv[k][0] / tw, uv[k][1] / th);
    }
  }

  /**
   * A plain triangle in its colours with no tile, marked `mark` in the `painted` attribute (LAMP in
   * paintedAtlas.ts glows after dark), wound to face `facing`. `uv` goes to the shader as it is.
   */
  marked(p: V3, q: V3, r: V3, colours: RGB[], mark: number, facing: V3, uv: Point[] = [[0, 0], [0, 0], [0, 0]]): void {
    const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (Math.hypot(n[0], n[1], n[2]) < 1e-6) return;
    const order = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] < 0 ? [0, 2, 1] : [0, 1, 2];
    const corners = [p, q, r];
    for (const k of order) {
      this.out.positions.push(...corners[k]);
      this.out.colours.push(...colours[k]);
      this.out.painted.push(mark);
      this.out.paintedUv.push(...uv[k]);
    }
  }

  /** Four corners in order round the edge, as two triangles. */
  quad(corners: [V3, V3, V3, V3], colours: RGB[], tile: KitTile, uv: Point[], facing: V3): void {
    this.tri(corners[0], corners[1], corners[2], [colours[0], colours[1], colours[2]], tile, [uv[0], uv[1], uv[2]], facing);
    this.tri(corners[0], corners[2], corners[3], [colours[0], colours[2], colours[3]], tile, [uv[0], uv[2], uv[3]], facing);
  }

  /** A flat panel standing `off` metres out from a wall: `half` metres either side of `centre`, from `bottom` to `top`. */
  panel(centre: Point, dir: Point, outward: Point, off: number, half: number, bottom: number, top: number, colour: RGB, tile: KitTile): void {
    const x = centre[0] + outward[0] * off, z = centre[1] + outward[1] * off;
    const a: V3 = [x - dir[0] * half, bottom, z - dir[1] * half];
    const b: V3 = [x + dir[0] * half, bottom, z + dir[1] * half];
    const lowColour = scale(colour, 0.9);
    this.quad([a, b, [b[0], top, b[2]], [a[0], top, a[2]]], [lowColour, lowColour, colour, colour], tile,
      [[-half, -bottom], [half, -bottom], [half, -top], [-half, -top]], [outward[0], 0, outward[1]]);
  }

  /** A framed window: a painted frame and sill, and glass in front of it (lit or dark at night). */
  window(centre: Point, dir: Point, outward: Point, width: number, sill: number, height: number, trim: RGB, lit: boolean): void {
    this.panel(centre, dir, outward, 0.03, width / 2 + 0.09, sill - 0.12, sill + height + 0.08, trim, 'trim');
    this.panel(centre, dir, outward, 0.055, width / 2, sill, sill + height, lit ? LIT_GLASS : DARK_GLASS, 'glass');
  }

  /** A chimney: four brick sides from inside the roof up to `top`, leaning a little, with a dark flue on top. */
  chimney(centre: Point, along: Point, across: Point, top: number, bottom: number, lean: Point, colour: RGB): void {
    const half = [0.34, 0.3];
    const corner = (i: number, y: number, tilt: number): V3 => {
      const sa = i === 0 || i === 3 ? -1 : 1, sb = i < 2 ? -1 : 1;
      return [
        centre[0] + along[0] * sa * half[0] + across[0] * sb * half[1] + lean[0] * tilt, y,
        centre[1] + along[1] * sa * half[0] + across[1] * sb * half[1] + lean[1] * tilt,
      ];
    };
    const low = scale(colour, 0.8), high = scale(colour, 1.02, 0.02);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const p = corner(i, bottom, 0), q = corner(j, bottom, 0);
      const mid: Point = [(p[0] + q[0]) / 2 - centre[0], (p[2] + q[2]) / 2 - centre[1]];
      const w = Math.hypot(q[0] - p[0], q[2] - p[2]);
      this.quad([p, q, corner(j, top, 1), corner(i, top, 1)], [low, low, high, high], 'brick',
        [[0, -bottom], [w, -bottom], [w, -top], [0, -top]], [mid[0], 0, mid[1]]);
    }
    const t = [0, 1, 2, 3].map((i) => corner(i, top, 1));
    this.quad([t[0], t[1], t[2], t[3]], [FLUE, FLUE, FLUE, FLUE], 'flat_roof', [[0, 0], [0.6, 0], [0.6, 0.6], [0, 0.6]], UP);
  }
}

/**
 * The wall whose outside faces the street most squarely (the front door goes there), or the longest
 * wall; only walls at least `shortest` metres long.
 */
export function frontWall(ring: Point[], street: Point | null, shortest = 2.2): number {
  let best = -1, bestScore = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    const length = Math.hypot(x1 - x0, z1 - z0);
    if (length < shortest) continue;
    let score = length * 0.01;
    if (street) {
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      const toStreet = Math.hypot(street[0] - mx, street[1] - mz) || 1;
      score += (-(z1 - z0) * (street[0] - mx) + (x1 - x0) * (street[1] - mz)) / length / toStreet;
    }
    if (score > bestScore) { bestScore = score; best = i; }
  }
  return best;
}

export function longestWall(ring: Point[]): number {
  let best = 0, longest = -1;
  ring.forEach(([x0, z0], i) => {
    const [x1, z1] = ring[(i + 1) % ring.length];
    const length = Math.hypot(x1 - x0, z1 - z0);
    if (length > longest) { longest = length; best = i; }
  });
  return best;
}

/** Where a one-storey house's front door is: on the wall facing the street, a little before its middle. */
export interface FrontDoor { x: number; z: number; nx: number; nz: number }

/**
 * A one-storey house's front door, where `buildHouse` puts it (give the same street spot), less
 * its few centimetres of random wobble; null where the house has none (a shed, or a wall too short).
 * The ring runs anticlockwise seen from above, as `footprint` gives it.
 */
export function frontDoor(ring: Point[], street: Point | null): FrontDoor | null {
  if (Math.abs(signedArea(ring)) < 35) return null;   // a shed (see `shed` in buildHouse)
  const i = frontWall(ring, street);
  if (i < 0) return null;
  const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
  const length = Math.hypot(x1 - x0, z1 - z0);
  if (length < 1.6) return null;
  const { slots, door } = houseSlots(length);
  const t = ((door + 0.5) * length) / slots;
  if (t < 0.81 || length - t < 0.81) return null;   // buildHouse skips a door this near a corner
  const dx = (x1 - x0) / length, dz = (z1 - z0) / length;
  return { x: x0 + dx * t, z: z0 + dz * t, nx: -dz, nz: dx };
}

/**
 * A one-storey house's wall of this length: how many evenly spaced places it has for windows
 * (each centred in its share of the wall), and which of them holds the door on the front wall.
 */
export function houseSlots(length: number): { slots: number; door: number } {
  const slots = Math.min(4, Math.max(1, Math.floor(length / 3.4)));
  return { slots, door: nearestSlot(slots, length, 0.42) };
}

function nearestSlot(slots: number, length: number, at: number): number {
  return Math.min(slots - 1, Math.max(0, Math.round((at * length) / (length / slots) - 0.5)));
}

/** Unit direction of the house's longest wall. */
export function mainDirection(ring: Point[]): Point {
  let best: Point = [1, 0], longest = -1;
  ring.forEach(([x0, z0], i) => {
    const [x1, z1] = ring[(i + 1) % ring.length];
    const length = Math.hypot(x1 - x0, z1 - z0);
    if (length > longest) { longest = length; best = [(x1 - x0) / length, (z1 - z0) / length]; }
  });
  return best;
}

/** Whether every wall (longer than a step) runs along or across the house's main direction. */
function squareCornered(local: Point[]): boolean {
  return local.every(([u0, w0], i) => {
    const [u1, w1] = local[(i + 1) % local.length];
    const length = Math.hypot(u1 - u0, w1 - w0);
    return length < 0.8 || Math.min(Math.abs(u1 - u0), Math.abs(w1 - w0)) / length < SQUARE_TOLERANCE;
  });
}

/** The distinct values, with ones closer than SNAP merged into their average. */
function clusters(values: number[]): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const groups: number[][] = [];
  for (const v of sorted) {
    const last = groups[groups.length - 1];
    if (last && v - last[last.length - 1] < SNAP) last.push(v);
    else groups.push([v]);
  }
  return groups.map((g) => g.reduce((s, v) => s + v, 0) / g.length);
}

function nearest(values: number[], v: number): number {
  return values.reduce((best, x) => (Math.abs(x - v) < Math.abs(best - v) ? x : best), values[0]);
}

export function pointInRing([x, z]: Point, ring: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < xi + ((z - zi) * (xj - xi)) / (zj - zi)) inside = !inside;
  }
  return inside;
}

export function distanceToRing([x, z]: Point, ring: Point[]): number {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    const dx = x1 - x0, dz = z1 - z0;
    const t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t)));
  }
  return best;
}

export function signedArea(ring: Point[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    sum += x0 * z1 - x1 * z0;
  }
  return sum / 2;
}

/** Whether two walls meet pointing outwards at corner `i` (the ring runs anticlockwise from above). */
export function outsideCorner(ring: Point[], i: number): boolean {
  const [x0, z0] = ring[(i + ring.length - 1) % ring.length], [x1, z1] = ring[i], [x2, z2] = ring[(i + 1) % ring.length];
  return (x1 - x0) * (z2 - z1) - (z1 - z0) * (x2 - x1) < -0.2 * Math.hypot(x1 - x0, z1 - z0) * Math.hypot(x2 - x1, z2 - z1);
}

export function centroid(ring: Point[]): Point {
  return [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
}

function isConvex(ring: Point[]): boolean {
  let sign = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length], [x2, z2] = ring[(i + 2) % ring.length];
    const cross = (x1 - x0) * (z2 - z1) - (z1 - z0) * (x2 - x1);
    if (Math.abs(cross) < 1e-6) continue;
    if (sign === 0) sign = Math.sign(cross);
    else if (Math.sign(cross) !== sign) return false;
  }
  return true;
}

/** The narrowest the outline is across, roughly: twice its area over its longest span. */
function narrowest(ring: Point[]): number {
  let span = 0;
  for (const p of ring) for (const q of ring) span = Math.max(span, Math.hypot(q[0] - p[0], q[1] - p[1]));
  return span > 0 ? (2 * Math.abs(signedArea(ring))) / span : 0;
}

/**
 * Finds the nearest point of a street to a spot, within `reach` metres (null if none), from the
 * streets' centre lines (flat x, z lists). Points along them are kept in a coarse grid, so asking
 * for a thousand houses stays quick.
 */
export function streetFinder(lines: readonly (readonly number[])[], reach = 60): (spot: Point) => Point | null {
  const cell = reach;
  const grid = new Map<string, Point[]>();
  const key = (x: number, z: number) => `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
  for (const line of lines) {
    for (let i = 0; i + 3 < line.length; i += 2) {
      const [x0, z0, x1, z1] = [line[i], line[i + 1], line[i + 2], line[i + 3]];
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 3));
      for (let s = 0; s <= steps; s++) {
        const p: Point = [x0 + ((x1 - x0) * s) / steps, z0 + ((z1 - z0) * s) / steps];
        const k = key(p[0], p[1]);
        const list = grid.get(k);
        if (list) list.push(p);
        else grid.set(k, [p]);
      }
    }
  }
  return ([x, z]) => {
    let best: Point | null = null, bestDistance = reach;
    const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
      for (const p of grid.get(`${i},${j}`) ?? []) {
        const d = Math.hypot(p[0] - x, p[1] - z);
        if (d < bestDistance) { bestDistance = d; best = p; }
      }
    }
    return best;
  };
}

/**
 * Pioneer Hill (Chris's pick for the first storybook houses): east of Grand Avenue, south of
 * Main Street, and inside Bishop Boulevard. Traced along those streets in the map's own
 * coordinates (x east, z south, metres).
 */
export const PIONEER_HILL: readonly Point[] = [
  [-370, 141], [-650, 571], [-667, 603], [-674, 645], [-639, 843], [-577, 1116], [-437, 1590], [-413, 1689], [-409, 1732],
  [-273, 1727], [-240, 1731], [-70, 1802], [103, 1836], [293, 1891], [444, 1922], [757, 1972], [807, 1969], [853, 1950],
  [898, 1908], [912, 1881], [924, 1838], [921, 1785], [869, 1657], [871, 1611], [927, 1482], [942, 1398], [982, 1319],
  [993, 1257], [984, 1137], [952, 985], [894, 892], [906, 866], [930, 858], [900, 753], [866, 696], [735, 548], [592, 405],
  [244, 167], [187, 151], [55, 167],
];

/**
 * Sunnyside Hill, Pioneer Hill's neighbour across Grand Avenue: south of West Main Street and
 * SW Old Wawawai Road, inside Grand Avenue as it curves round the south and west of town.
 * The west edge is a straight line from the end of Old Wawawai Road to the end of Grand.
 */
export const SUNNYSIDE_HILL: readonly Point[] = [
  [-370, 141], [-553, 29], [-707, 58], [-770, 57], [-846, 67], [-867, 59], [-912, 24], [-979, -4], [-1047, 22],
  [-1105, 32], [-1247, 32], [-1262, 26], [-1308, 98], [-1355, 154], [-1422, 215], [-1498, 266], [-2057, 493], [-2293, 617],
  [-2370, 641], [-2009, 2513], [-1922, 2374], [-1830, 2275], [-1703, 2180], [-1569, 2115], [-1431, 2077], [-1299, 2064], [-785, 2092],
  [-714, 2091], [-631, 2070], [-574, 2042], [-521, 2001], [-468, 1939], [-441, 1891], [-418, 1822], [-410, 1755], [-413, 1689],
  [-437, 1590], [-577, 1116], [-639, 843], [-674, 645], [-667, 603], [-650, 571],
];

/**
 * College Hill, between downtown and the WSU campus: east of North Grand Avenue, inside NE
 * Stadium Way, north of downtown's blocks (NE Olsen and Palouse Streets) and East Main Street.
 * Its campus side follows NE Cougar Way, NE B Street and NE Spokane Street, so the campus's own
 * buildings stay out, and the Greek houses along B, C and D Streets are in.
 */
export const COLLEGE_HILL: readonly Point[] = [
  [-266, -25], [-228, -83], [-194, -171], [-178, -199], [0, -426], [95, -535], [118, -568], [320, -969], [1012, -625],
  [1071, -606], [1192, -580], [1233, -567], [1286, -537], [1333, -486], [1270, -408], [1157, -301], [1140, -287], [1098, -267],
  [1035, -257], [696, -276], [690, -153], [696, -125], [656, -119], [622, 329], [624, 346], [632, 363], [746, 447],
  [761, 471], [765, 485], [701, 513], [592, 405], [258, 174], [227, 160], [187, 151], [153, 152], [60, 166],
  [60, -25],
];

/**
 * Military Hill, north of downtown and west of North Grand Avenue, up to the north edge of town.
 * Its south edge is NW Davis Way. The north and west edges are straight lines past the last
 * streets of houses (the west line crosses only a thin row of homes along Davis Way).
 */
export const MILITARY_HILL: readonly Point[] = [
  [-1647, -2700], [520, -2700], [503, -2475], [483, -2376], [444, -2234], [364, -2016], [343, -1904], [344, -1840], [357, -1754],
  [443, -1513], [463, -1436], [467, -1348], [448, -1244], [425, -1183], [370, -1068], [118, -568], [-178, -199], [-194, -171],
  [-228, -83], [-304, 34], [-369, -82], [-388, -100], [-420, -115], [-456, -120], [-482, -116], [-713, -54], [-771, -49],
  [-835, -53], [-941, -80], [-1017, -121], [-1173, -221], [-1249, -256], [-1320, -280], [-1445, -302], [-1647, -304],
];

/**
 * West Pullman, the newer streets on the west side of town: between NW Davis Way and West Main
 * Street / SW Old Wawawai Road from SW Church Street west (Park West, Sunrise, Parkwood, Lancer,
 * Golden Hills), the few streets just north of Davis Way past Military Hill's west line, and the
 * streets south of Old Wawawai Road past Sunnyside Hill's west line (Casey Court, Barclay Ridge).
 * Its west, north and south edges are straight lines past the last houses.
 */
export const WEST_PULLMAN: readonly Point[] = [
  [-2800, -600], [-1647, -600], [-1647, -304], [-1445, -302], [-1320, -280], [-1249, -256], [-1173, -221], [-1017, -121], [-941, -80],
  [-835, -53], [-771, -49], [-713, -54], [-553, -97], [-553, 29], [-707, 58], [-770, 57], [-846, 67], [-867, 59],
  [-912, 24], [-979, -4], [-1047, 22], [-1105, 32], [-1247, 32], [-1262, 26], [-1308, 98], [-1355, 154], [-1422, 215],
  [-1498, 266], [-2057, 493], [-2293, 617], [-2370, 641], [-2282, 1100], [-2800, 1100],
];

/**
 * North of College Hill, two pockets of houses east of North Grand Avenue. The first is across
 * NE Stadium Way from College Hill: Valley Road, Upper and Lower Drive, Hillside, Wheatland,
 * Orchard and Juniper. The apartment complexes beside it (Emerald Downs, Providence Court,
 * Pimlico) and the shops along Grand stay out.
 */
export const VALLEY_ROAD: readonly Point[] = [
  [930, -1045], [1700, -1045], [1700, -640], [1350, -620], [1286, -537], [1233, -567], [1192, -580], [1071, -606], [1012, -625],
  [700, -786], [700, -880], [930, -880],
];

/** The second pocket, further north off Terre View Drive: NE Skyview Drive, Andrus Drive, Henley Court and NE Merman Drive. */
export const SKYVIEW_DRIVE: readonly Point[] = [
  [1360, -2060], [1910, -2060], [1910, -1790], [1360, -1790],
];

/**
 * Beyond Bishop Boulevard, across it from Pioneer Hill: the scattered homes on SE Johnson Road,
 * Bleasner Drive and Old Moscow Road. Its west edge is Bishop and then a line just east of the
 * cinema, so the shops along Bishop (Walmart and its neighbours) and the Riverview Apartments
 * stay out; its north edge keeps out WSU's Chinook and Yakama Villages.
 */
export const BEYOND_BISHOP: readonly Point[] = [
  [982, 1319], [1600, 1319], [1600, 2450], [1010, 2450], [1010, 1830], [921, 1785], [869, 1657], [871, 1611], [927, 1482],
  [942, 1398],
];

/** The neighbourhoods whose houses are built as storybook houses. */
const STORYBOOK_STREETS: readonly (readonly Point[])[] = [
  PIONEER_HILL, SUNNYSIDE_HILL, COLLEGE_HILL, MILITARY_HILL, WEST_PULLMAN, VALLEY_ROAD, SKYVIEW_DRIVE, BEYOND_BISHOP,
];

/** Each neighbourhood's bounds (west, north, east, south), to rule out most of the town quickly. */
const STREET_BOUNDS = STORYBOOK_STREETS.map((area) => [
  Math.min(...area.map((p) => p[0])), Math.min(...area.map((p) => p[1])),
  Math.max(...area.map((p) => p[0])), Math.max(...area.map((p) => p[1])),
]);

/** Whether a house (by its outline) stands in a neighbourhood that gets storybook houses. */
export function inStorybookStreets(ring: Point[]): boolean {
  const [x, z] = centroid(ring);
  return STORYBOOK_STREETS.some((area, i) => {
    const [w, n, e, s] = STREET_BOUNDS[i];
    return x >= w && x <= e && z >= n && z <= s && pointInRing([x, z], area as Point[]);
  });
}
