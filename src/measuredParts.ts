import { DOWN, FASCIA, Painter, UP, linear, lower, scale, type HouseMesh, type Point, type RGB, type V3 } from './houseKit';
import { FLAT_ROOF_MARK, flatRoofUv } from './flatRoofs';
import * as THREE from 'three';

/**
 * The plain parts of a building whose real shape was measured (decision 0260): walls up to its
 * real eaves under its real roof, whether flat, sloping one way, pitched or hipped, in the colours
 * of the aerial photo. Its walls are left plain, since the photo doesn't show them.
 */
export interface MeasuredPart {
  /** Its corners in order round it, as x, z, x, z… (metres). A pitched roof has four, and its ridge runs the way of the first side. */
  at: readonly number[];
  /** How high its roof's edge is above the building's floor, along the first side and the side across from it (metres). */
  eaves: readonly [number, number];
  /** How high its ridge is above the floor; without one the roof is flat, or slopes from one side to the other. */
  ridge?: number;
  /** How far across the ridge is, from the first side (0) to the side across from it (1); halfway by default. */
  ridgeAt?: number;
  /** Its ends slope in to the ridge as well. */
  hip?: true;
  /** The roof's colour, and that of its second slope if they differ. */
  roof: readonly [string, string?];
  wall?: string;
  /** Ribbed metal walls (default: plain painted ones). */
  ribbed?: true;
  /** Sides with a row of roll-up doors, one for each storage unit: the first side (0) or the one across from it (2). */
  units?: readonly (0 | 2)[];
  /** How many skylights each slope has. */
  skylights?: number;
  /** How high above the floor its walls start, for one standing on another part (default: on the ground). */
  from?: number;
  /** No walls: a roof on a post at each corner. */
  open?: true;
}

const PLAIN_WALL = '#e6e0d0';
const SKYLIGHT = linear('#8d9f9d');
const UNIT_DOOR = linear('#cfc8b6');
const POST = linear('#8a8378');
const UNDERSIDE = linear('#6a665c');
/** How far a pitched roof reaches past its walls (metres). */
const OVERHANG = 0.3;
/** A flat roof's edge stands this far up and out (metres). */
const EDGE = 0.22;
/** The darker foot of the walls (metres above the ground). */
const FOOT = 0.5;
/** One storage unit's width, and its door (metres). */
const UNIT_WIDTH = 3, UNIT_DOOR_SIZE = [2.3, 2.2] as const;

export interface PartsSite {
  /** The height of the building's floor, which the parts are measured from. */
  floor: number;
  seed: number;
  /** The colour of the walls that aren't given one. */
  wall?: string;
  groundAt: (x: number, z: number) => number;
}

/** Builds a building's measured parts into `out`. */
export function buildParts(out: HouseMesh, parts: readonly MeasuredPart[], site: PartsSite): void {
  const mesh = new Painter(out);
  for (const part of parts) {
    const corners = pairs(part.at);
    if (part.open) openRoof(mesh, part, corners, site);
    else {
      walls(mesh, part, corners, site);
      if (part.ridge === undefined) flatRoof(mesh, part, corners, site);
      else pitchedRoof(mesh, part, corners, site);
    }
  }
}

/** The corners of a flat list, wound so the first side stays first. */
export function pairs(at: readonly number[]): Point[] {
  return Array.from({ length: at.length / 2 }, (_, i): Point => [at[i * 2], at[i * 2 + 1]]);
}

const between = ([x0, z0]: Point, [x1, z1]: Point, t: number): Point => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
const up = ([x, z]: Point, y: number): V3 => [x, y, z];

/** How high the roof's edge is at each corner: the first side's two, then the far side's. */
function edgeHeights({ eaves }: MeasuredPart, corners: readonly Point[]): number[] {
  return corners.map((_, i) => (i < 2 ? eaves[0] : eaves[1]));
}

/** Points out of a side, away from the part's middle. */
function outwardOf(corners: readonly Point[], i: number): Point {
  const [x0, z0] = corners[i], [x1, z1] = corners[(i + 1) % corners.length], length = Math.hypot(x1 - x0, z1 - z0) || 1;
  const turn = Math.sign(corners.reduce((sum, [x, z], k) => { const [u, w] = corners[(k + 1) % corners.length]; return sum + x * w - u * z; }, 0)) || 1;
  return [((z1 - z0) / length) * turn, (-(x1 - x0) / length) * turn];
}

function walls(mesh: Painter, part: MeasuredPart, corners: Point[], site: PartsSite): void {
  const { floor, groundAt } = site, wall = linear(part.wall ?? site.wall ?? PLAIN_WALL), low = scale(wall, 0.84), high = scale(wall, 1.02, 0.02), foot = scale(wall, 0.68);
  const heights = edgeHeights(part, corners), tile = part.ribbed ? 'wood' : 'trim', across = part.ribbed ? 0.5 : 1;
  const peakAt = part.ridge !== undefined && !part.hip ? part.ridgeAt ?? 0.5 : null;
  corners.forEach((p, i) => {
    const j = (i + 1) % corners.length, q = corners[j], length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [nx, nz] = outwardOf(corners, i), out: V3 = [nx, 0, nz];
    const base = part.from !== undefined ? floor + part.from : Math.min(groundAt(...p), groundAt(...q), groundAt(...between(p, q, 0.5))) - 0.6;
    const [yp, yq] = [floor + heights[i], floor + heights[j]];
    mesh.quad([up(p, base), up(q, base), up(q, yq), up(p, yp)], [low, low, high, high], tile,
      [[0, -base], [length * across, -base], [length * across, -yq], [0, -yp]], out);
    // The wall under a gable: the second and fourth sides are the ends.
    if (peakAt !== null && i % 2 === 1) {
      const t = i === 1 ? peakAt : 1 - peakAt, peak = floor + part.ridge!;
      mesh.tri(up(p, yp), up(q, yq), up(between(p, q, t), peak), [high, high, high], tile,
        [[0, -yp], [length * across, -yq], [length * t * across, -peak]], out);
    }
    if (part.from !== undefined) return;
    // The foot follows the ground along the wall.
    const step = 0.04, a: Point = [p[0] + nx * step, p[1] + nz * step], b: Point = [q[0] + nx * step, q[1] + nz * step];
    const [ya, yb] = [Math.min(groundAt(...p) + FOOT, yp), Math.min(groundAt(...q) + FOOT, yq)];
    mesh.quad([up(a, base), up(b, base), up(b, yb), up(a, ya)], [foot, foot, foot, foot], 'trim', [[0, -base], [length, -base], [length, -yb], [0, -ya]], out);
    if (part.units?.includes(i as 0 | 2)) unitDoors(mesh, p, q, [nx, nz], groundAt);
  });
}

/** A roll-up door for each storage unit along a wall. */
function unitDoors(mesh: Painter, p: Point, q: Point, outward: Point, groundAt: PartsSite['groundAt']): void {
  const length = Math.hypot(q[0] - p[0], q[1] - p[1]), dir: Point = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
  const units = Math.max(1, Math.floor(length / UNIT_WIDTH)), [width, height] = UNIT_DOOR_SIZE;
  for (let k = 0; k < units; k++) {
    const spot = between(p, q, (k + 0.5) / units), ground = groundAt(spot[0] + outward[0], spot[1] + outward[1]);
    mesh.panel(spot, dir, outward, 0.06, width / 2 + 0.09, ground, ground + height + 0.1, scale(UNIT_DOOR, 0.55), 'trim');
    mesh.panel(spot, dir, outward, 0.08, width / 2, ground, ground + height, UNIT_DOOR, 'siding');
  }
}

/** A flat roof, or one that slopes from its first side to the other, with a thin edge round it. */
function flatRoof(mesh: Painter, part: MeasuredPart, corners: Point[], { floor, seed }: PartsSite): void {
  const roof = linear(part.roof[0]), edge = scale(roof, 0.8), heights = edgeHeights(part, corners).map((h) => floor + h);
  const [a, b] = corners, length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dir: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  topOf(mesh, corners, heights, roof, dir, seed);
  corners.forEach((p, i) => {
    const j = (i + 1) % corners.length, q = corners[j], [nx, nz] = outwardOf(corners, i), run = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const o = 0.1, pp: Point = [p[0] + nx * o, p[1] + nz * o], qq: Point = [q[0] + nx * o, q[1] + nz * o];
    mesh.quad([up(pp, heights[i] - EDGE), up(qq, heights[j] - EDGE), up(qq, heights[j] + 0.05), up(pp, heights[i] + 0.05)], [edge, edge, edge, edge], 'trim',
      [[0, 0], [run, 0], [run, EDGE], [0, EDGE]], [nx, 0, nz]);
    mesh.quad([up(p, heights[i] + 0.05), up(q, heights[j] + 0.05), up(qq, heights[j] + 0.05), up(pp, heights[i] + 0.05)], [edge, edge, edge, edge], 'trim',
      [[0, 0], [run, 0], [run, o], [0, o]], UP);
  });
}

function topOf(mesh: Painter, corners: Point[], heights: number[], colour: RGB, dir: Point, seed: number): void {
  const uv = (k: number) => flatRoofUv(corners[k], corners[0], dir, seed);
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(corners.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
    mesh.marked(up(corners[a], heights[a]), up(corners[b], heights[b]), up(corners[c], heights[c]), [colour, colour, colour], FLAT_ROOF_MARK, UP, [uv(a), uv(b), uv(c)]);
  }
}

/** A roof on posts, one at each corner. */
function openRoof(mesh: Painter, part: MeasuredPart, corners: Point[], site: PartsSite): void {
  const heights = edgeHeights(part, corners).map((h) => site.floor + h), colour = linear(part.roof[0]), edge = scale(colour, 0.86), deep = 0.3;
  topOf(mesh, corners, heights, colour, [1, 0], site.seed);
  const middle: Point = [corners.reduce((s, p) => s + p[0], 0) / corners.length, corners.reduce((s, p) => s + p[1], 0) / corners.length];
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(corners.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
    const at = (k: number) => up(corners[k], heights[k] - deep);
    mesh.tri(at(a), at(b), at(c), [UNDERSIDE, UNDERSIDE, UNDERSIDE], 'trim', [corners[a], corners[b], corners[c]], DOWN);
  }
  corners.forEach((p, i) => {
    const j = (i + 1) % corners.length, q = corners[j], [nx, nz] = outwardOf(corners, i), run = Math.hypot(q[0] - p[0], q[1] - p[1]);
    mesh.quad([up(p, heights[i] - deep), up(q, heights[j] - deep), up(q, heights[j]), up(p, heights[i])], [edge, edge, colour, colour], 'trim',
      [[0, 0], [run, 0], [run, deep], [0, deep]], [nx, 0, nz]);
    // Its post stands a little way in.
    const spot = between(p, middle, 0.5 / Math.max(1, Math.hypot(middle[0] - p[0], middle[1] - p[1]))), ground = site.groundAt(...spot);
    for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as Point[]) mesh.panel(spot, [-dz, dx], [dx, dz], 0.09, 0.09, ground - 0.3, heights[i] - deep, POST, 'trim');
  });
}

/** Two slopes of ribbed metal (four on a hipped roof), a little past the walls, with a board along their edges. */
function pitchedRoof(mesh: Painter, part: MeasuredPart, corners: Point[], site: PartsSite): void {
  const [a, b, , d] = corners, long = Math.hypot(b[0] - a[0], b[1] - a[1]), wide = Math.hypot(d[0] - a[0], d[1] - a[1]);
  const along: Point = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], over: Point = [(d[0] - a[0]) / wide, (d[1] - a[1]) / wide];
  const at = (l: number, w: number, y: number): V3 => [a[0] + along[0] * l + over[0] * w, y, a[1] + along[1] * l + over[1] * w];
  const ridgeW = wide * (part.ridgeAt ?? 0.5), ridge = site.floor + part.ridge! + 0.05, inset = part.hip ? Math.min(long / 2, wide / 2) : -OVERHANG;
  const ends = [at(inset, ridgeW, ridge), at(long - inset, ridgeW, ridge)] as const;
  const outs: V3[] = [[-over[0], 0, -over[1]], [over[0], 0, over[1]]];
  /** The roof's edge past the wall, carried on down its slope. */
  const drop = [0, 1].map((side) => { const run = side ? wide - ridgeW : ridgeW, eave = site.floor + part.eaves[side]; return eave - ((ridge - eave) * OVERHANG) / Math.max(run, 0.5) + 0.05; });
  const edgeW = [-OVERHANG, wide + OVERHANG];
  for (const side of [0, 1]) {
    const colour = linear(part.roof[side] ?? part.roof[0]), low = scale(colour, 0.9), high = scale(colour, 1.04, 0.02), board = scale(colour, 0.75);
    const e0 = at(-OVERHANG, edgeW[side], drop[side]), e1 = at(long + OVERHANG, edgeW[side], drop[side]), run = Math.hypot(ridgeW - edgeW[side], ridge - drop[side]);
    const u0 = part.hip ? inset : -OVERHANG, u1 = long - u0;
    mesh.quad([e0, e1, ends[1], ends[0]], [low, low, high, high], 'wood', [[-OVERHANG * 0.5, run], [(long + OVERHANG) * 0.5, run], [u1 * 0.5, 0], [u0 * 0.5, 0]], UP);
    mesh.quad([lower(e0, 0.08), lower(e1, 0.08), lower(ends[1], 0.08), lower(ends[0], 0.08)], [UNDERSIDE, UNDERSIDE, UNDERSIDE, UNDERSIDE], 'iron', [[0, run], [long, run], [long, 0], [0, 0]], DOWN);
    mesh.quad([e0, e1, lower(e1, FASCIA), lower(e0, FASCIA)], [board, board, board, board], 'trim', [[0, 0], [long, 0], [long, FASCIA], [0, FASCIA]], outs[side]);
    for (const [k, e] of [e0, e1].entries()) {
      if (part.hip) continue;
      const facing: V3 = [along[0] * (k ? 1 : -1), 0, along[1] * (k ? 1 : -1)];
      mesh.quad([e, ends[k], lower(ends[k], FASCIA), lower(e, FASCIA)], [board, board, board, board], 'trim', [[0, 0], [run, 0], [run, FASCIA], [0, FASCIA]], facing);
    }
    skylights(mesh, part.skylights ?? 0, (t, s) => at(long * t, edgeW[side] + (ridgeW - edgeW[side]) * s, drop[side] + (ridge - drop[side]) * s + 0.06), long, run);
  }
  if (!part.hip) return;
  const colour = linear(part.roof[0]), shade = scale(colour, 0.95), board = scale(colour, 0.75);
  for (const k of [0, 1]) {
    const l = k ? long + OVERHANG : -OVERHANG, facing: V3 = [along[0] * (k ? 1 : -1), 0, along[1] * (k ? 1 : -1)];
    const p = at(l, edgeW[0], drop[0]), q = at(l, edgeW[1], drop[1]);
    mesh.tri(p, q, ends[k], [shade, shade, scale(colour, 1.04, 0.02)], 'wood', [[0, wide / 2], [wide * 0.5, wide / 2], [wide * 0.25, 0]], UP);
    mesh.quad([p, q, lower(q, FASCIA), lower(p, FASCIA)], [board, board, board, board], 'trim', [[0, 0], [wide, 0], [wide, FASCIA], [0, FASCIA]], facing);
  }
}

/** Skylights evenly along a slope, halfway up it; `spot` gives a point so far along and up it (0 to 1). */
function skylights(mesh: Painter, count: number, spot: (t: number, s: number) => V3, long: number, run: number): void {
  const half = 0.9 / long, tall = 0.7 / run;
  for (let k = 0; k < count; k++) {
    const t = (k + 0.5) / count;
    mesh.quad([spot(t - half, 0.5 - tall), spot(t + half, 0.5 - tall), spot(t + half, 0.5 + tall), spot(t - half, 0.5 + tall)],
      [SKYLIGHT, SKYLIGHT, SKYLIGHT, SKYLIGHT], 'iron', [[0, 0], [1.8, 0], [1.8, 1.4], [0, 1.4]], UP);
  }
}
