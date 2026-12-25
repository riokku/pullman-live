import type { HouseTrim } from './houseTrim';
import { Basement, drawFoundation, foundationFinish, type FootWall } from './foundations';
import {
  centroid, distanceToRing, DOORS, DOWN, EAVES_OVERHANG, FASCIA, frontWall, GABLE_OVERHANG, houseSlots, type HouseMesh, type HouseSite, linear, LIT_SHARE,
  longestWall, lower, mainDirection, outsideCorner, Painter, type Point, pointInRing, scale, signedArea, TRIMS, UP, type V3,
} from './houseKit';
import type { HouseSurvey, RoofKind, RoofPart } from './houseSurvey';
import { distanceToSegment } from './lines';
import { seededRandom } from './random';
import { roofTileShift } from './roofTiles';

/**
 * Builds a storybook house whose real shape is known (decision 0248), from the same painted pieces as
 * `buildHouse` makes the rest from: its outline is filled with roofs at their measured heights, and the walls
 * run up to whatever roof is over them. So a gable, a lean-to, a dormer and the wall where a tall part
 * stands over a low one all come out of the same few rules.
 *
 * A house is worked out in its own directions: `u` along its longest wall and `w` across it, from the
 * middle of its corners.
 */

/** The ground floor's window sills over the floor, and one floor over the next (metres). */
const SILL = 0.68;
const STOREY = 2.8;
/** Walls stop this far under the top of the roof, inside the thickness of its edge. */
const TUCK = 0.08;
/** A front porch is a low roof along the front, no deeper or bigger than this, with nothing but posts under it. */
const PORCH = { deepest: 3.4, largest: 48, lowest: 1.9, highest: 3.7, narrowest: 1.5 } as const;
/** Porch posts stand about this far apart, this far in from the roof's edge, and this thick (metres, half). */
const POSTS = { apart: 2.9, inset: 0.18, half: 0.09 } as const;
/** A gable or hip flatter than this (metres up for each metre in) is a mobile home's: smooth sheet, not tiles, hardly past the walls. */
const SHALLOW = { pitch: 0.17, overhang: 0.16 } as const;
const DECK = linear('#a08464');
const CHIMNEY_BRICK = linear('#a0523f');
/** The paint on the siding tile, or the brick or plaster a house is really faced with. */
const FINISH_TILE = { siding: 'siding', brick: 'brick', stucco: 'trim' } as const;

/** One of a house's roofs, with its heights on the map. */
interface Block extends RoofPart {
  /** The height of its lower edge at the wall. */
  low: number;
  /** A front porch: posts and no walls. */
  open: boolean;
  dormer: boolean;
}

/** How far up its slope a roof is over a spot: 0 at the eaves, 1 at the ridge. */
export function roofShare(kind: RoofKind, off: number, { u0, u1, w0, w1 }: Pick<RoofPart, 'u0' | 'u1' | 'w0' | 'w1'>, u: number, w: number): number {
  const a = (u1 - u0) / 2, b = (w1 - w0) / 2, du = u - (u0 + u1) / 2, dw = w - (w0 + w1) / 2;
  const gable = (d: number, half: number) => 1 - (d > off * half ? (d - off * half) / (1 - off) : (off * half - d) / (1 + off)) / half;
  const share = kind === 'flat' ? 0 : kind === 'gu' ? gable(dw, b) : kind === 'gw' ? gable(du, a)
    : kind === 'hip' ? Math.min(1, (a - Math.abs(du)) / Math.min(a, b), (b - Math.abs(dw)) / Math.min(a, b))
      : kind === 'su+' ? (u - u0) / (2 * a) : kind === 'su-' ? (u1 - u) / (2 * a) : kind === 'sw+' ? (w - w0) / (2 * b) : (w1 - w) / (2 * b);
  return Math.min(1, Math.max(0, share));
}

/** A house's roofs over its outline: how high the topmost one is anywhere, and where that changes. */
class Roofs {
  constructor(readonly blocks: readonly Block[]) {}

  static height(b: Block, u: number, w: number): number {
    return b.low + b.rise * roofShare(b.kind, b.off, b, Math.min(b.u1, Math.max(b.u0, u)), Math.min(b.w1, Math.max(b.w0, w)));
  }

  static covers(b: Block, u: number, w: number, by = 0): boolean {
    return u > b.u0 - by && u < b.u1 + by && w > b.w0 - by && w < b.w1 + by;
  }

  /** The topmost roof over a spot, leaving out `but`; null where there's none. */
  over(u: number, w: number, but?: Block): { y: number; block: Block } | null {
    let best: { y: number; block: Block } | null = null;
    for (const block of this.blocks) {
      if (block === but || !Roofs.covers(block, u, w)) continue;
      const y = Roofs.height(block, u, w);
      if (!best || y > best.y) best = { y, block };
    }
    return best;
  }

  /** The topmost roof over a spot, or else the nearest one (outlines are never quite square). */
  overOrNear(u: number, w: number): { y: number; block: Block } {
    const over = this.over(u, w);
    if (over) return over;
    let block = this.blocks[0], least = Infinity;
    for (const b of this.blocks) {
      const away = Math.hypot(Math.max(b.u0 - u, u - b.u1, 0), Math.max(b.w0 - w, w - b.w1, 0));
      if (away < least) { least = away; block = b; }
    }
    return { y: Roofs.height(block, u, w), block };
  }

  /** Every place (0 to 1) where the roofs over a straight line may bend or change. */
  bends([u0, w0]: Point, [u1, w1]: Point): number[] {
    const cuts = [0, 1], du = u1 - u0, dw = w1 - w0;
    for (const b of this.blocks) {
      const narrow = Math.min(b.u1 - b.u0, b.w1 - b.w0) / 2, hip = b.kind === 'hip';
      const us = [b.u0, b.u1, ...(b.kind === 'gw' ? [ridgeOf(b.u0, b.u1, b.off)] : hip ? [b.u0 + narrow, b.u1 - narrow] : [])];
      const ws = [b.w0, b.w1, ...(b.kind === 'gu' ? [ridgeOf(b.w0, b.w1, b.off)] : hip ? [b.w0 + narrow, b.w1 - narrow] : [])];
      if (Math.abs(du) > 0.5) for (const u of us) cuts.push((u - u0) / du);
      if (Math.abs(dw) > 0.5) for (const w of ws) cuts.push((w - w0) / dw);
    }
    const length = Math.hypot(du, dw) || 1;
    return cuts.filter((t) => t >= 0 && t <= 1).sort((a, b) => a - b).filter((t, i, all) => i === 0 || (t - all[i - 1]) * length > 0.04);
  }
}

const ridgeOf = (from: number, to: number, off: number) => (from + to) / 2 + (off * (to - from)) / 2;

/** How steeply a roof falls to its eaves: metres down for each metre out. */
function pitch({ kind, u0, u1, w0, w1, rise }: RoofPart): number {
  const a = u1 - u0, b = w1 - w0;
  return kind === 'flat' ? 0 : rise / (kind === 'gu' ? b / 2 : kind === 'gw' ? a / 2 : kind === 'hip' ? Math.min(a, b) / 2 : kind[1] === 'u' ? a : b);
}

/** Whether a roof is a mobile home's shallow one, of sheet instead of tiles. */
const isSheet = (block: Block) => !block.dormer && (block.kind === 'gu' || block.kind === 'gw' || block.kind === 'hip') && pitch(block) < SHALLOW.pitch;

/** How high a roof is right over an outside wall, which may stand a little outside its measured edge, under the overhang. */
function overEdge(block: Block, u: number, w: number): number {
  const { kind, u0, u1, w0, w1 } = block, alongU = ['gw', 'hip', 'su+', 'su-'].includes(kind), alongW = ['gu', 'hip', 'sw+', 'sw-'].includes(kind);
  const out = Math.max(0, alongU && kind !== 'su+' ? u - u1 : 0, alongU && kind !== 'su-' ? u0 - u : 0, alongW && kind !== 'sw+' ? w - w1 : 0, alongW && kind !== 'sw-' ? w0 - w : 0);
  return Roofs.height(block, u, w) - pitch(block) * Math.min(out, 0.4);
}

/** The underside of a roof's overhang, a little out from the wall, where woodwork on the wall has to stop. */
const soffit = (block: Block) => block.low - pitch(block) * 0.22 - FASCIA - 0.02;

/** How high things on a wall may go: under the eaves, or up to a gable end's own eaves. */
const underRoof = (y: number, block: Block) => (y > block.low + 0.3 ? block.low + 0.3 : soffit(block));

/** Whether a roof is a front porch: low, shallow and along the front wall, with the house behind it. */
function isPorch(part: RoofPart, all: readonly RoofPart[], from: Point, to: Point, floorUp: number): boolean {
  const alongU = Math.abs(to[0] - from[0]) > Math.abs(to[1] - from[1]);
  const [near, deep, wide] = alongU
    ? [Math.min(Math.abs(part.w0 - from[1]), Math.abs(part.w1 - from[1])), part.w1 - part.w0, part.u1 - part.u0]
    : [Math.min(Math.abs(part.u0 - from[0]), Math.abs(part.u1 - from[0])), part.u1 - part.u0, part.w1 - part.w0];
  const [a, b] = alongU ? [from[0], to[0]].sort((p, q) => p - q) : [from[1], to[1]].sort((p, q) => p - q);
  const middle = alongU ? (part.u0 + part.u1) / 2 : (part.w0 + part.w1) / 2;
  const up = part.eaves - floorUp;
  return near < 0.5 && middle > a && middle < b && deep <= PORCH.deepest && deep > 1.1 && wide >= PORCH.narrowest && deep * wide <= PORCH.largest
    && up >= PORCH.lowest && up <= PORCH.highest && all.some((other) => other !== part && other.eaves + other.rise > part.eaves + 0.6);
}

/** Builds a house from its survey, whose heights are counted from `level`. `site.eaves` and `site.plan` are not used: the survey has its own. */
export function buildSurveyedHouse(site: HouseSite, survey: HouseSurvey, level: number): HouseMesh {
  const random = seededRandom(site.seed ^ 0x51f15e);
  const out: HouseMesh = { positions: [], colours: [], painted: [], paintedUv: [] };
  const mesh = new Painter(out);
  const guessedTrim = TRIMS[Math.floor(random() * TRIMS.length)], guessedDoor = DOORS[Math.floor(random() * DOORS.length)];
  const trim = survey.trim ? linear(survey.trim) : guessedTrim, door = survey.door ? linear(survey.door) : guessedDoor;
  const { ring, base, floor } = site;
  const wallPaint = survey.wall ? linear(survey.wall) : site.wall, roofPaint = survey.roof ? linear(survey.roof) : site.roof;
  const tile = FINISH_TILE[survey.finish ?? 'siding'];
  const small = Math.abs(signedArea(ring)) < 35;
  const wood: HouseTrim = { trim, door, roof: scale(roofPaint, 0.9), centre: centroid(ring), windows: [], doors: [], walls: [], gables: [] };
  out.trim = wood;

  const frame = mainDirection(ring), middle = centroid(ring);
  const local = ([x, z]: Point): Point => [(x - middle[0]) * frame[0] + (z - middle[1]) * frame[1], -(x - middle[0]) * frame[1] + (z - middle[1]) * frame[0]];
  const onMap = (u: number, w: number): Point => [middle[0] + u * frame[0] - w * frame[1], middle[1] + u * frame[1] + w * frame[0]];
  const spot = (u: number, w: number, y: number): V3 => { const [x, z] = onMap(u, w); return [x, y, z]; };
  const facing = (du: number, dw: number): V3 => [du * frame[0] - dw * frame[1], 0, du * frame[1] + dw * frame[0]];

  const front = small ? -1 : frontWall(ring, site.street);
  const frontFrom = front < 0 ? null : local(ring[front]), frontTo = front < 0 ? null : local(ring[(front + 1) % ring.length]);
  /** Whether a driveway runs up to a garage under this roof, which then has walls: the garage door goes in one. */
  const hasGarage = (part: RoofPart) => !!site.garages?.some(({ x, z, width }) => Roofs.covers(part as Block, ...local([x, z]), Math.max(1.3, width / 2)));
  const blocks: Block[] = [
    ...survey.roofs.map((part) => ({
      ...part, low: level + part.eaves, dormer: false,
      open: !survey.closedPorch && !!frontFrom && !!frontTo && isPorch(part, survey.roofs, frontFrom, frontTo, floor - level) && !hasGarage(part),
    })),
    ...survey.dormers.map((part) => ({ ...part, low: level + part.eaves, dormer: true, open: false })),
  ];
  const roofs = new Roofs(blocks);

  const wallLow = scale(wallPaint, 0.84), wallHigh = scale(wallPaint, 1.03, 0.02);
  const foundation = foundationFinish(wallPaint, site.seed);
  const footWall = ([x0, z0]: Point, [x1, z1]: Point, length: number): FootWall => {
    const dir: Point = [(x1 - x0) / length, (z1 - z0) / length];
    return { start: [x0, z0], dir, outward: [-dir[1], dir[0]], length, floor, groundAt: site.groundAt ?? (() => base + 0.6) };
  };
  /** A stretch of wall between two spots, from one height up to another at each end. */
  const wall = (p: Point, q: Point, from: [number, number], to: [number, number], along: number, outward: V3) => {
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (length < 0.03 || (to[0] - from[0] < 0.02 && to[1] - from[1] < 0.02)) return;
    const tone = (y: number) => (y < floor + 0.5 ? wallLow : wallHigh);
    const tops: [number, number] = [Math.max(to[0], from[0]), Math.max(to[1], from[1])];
    mesh.quad([[p[0], from[0], p[1]], [q[0], from[1], q[1]], [q[0], tops[1], q[1]], [p[0], tops[0], p[1]]],
      [tone(from[0]), tone(from[1]), wallHigh, wallHigh], tile, [[along, -from[0]], [along + length, -from[1]], [along + length, -tops[1]], [along, -tops[0]]], outward);
  };

  // The outside walls, each up to the roofs over it (none where there's an open porch).
  let around = 0;
  /** What's over each outside wall: the roof a little way in from it, at its height over the wall. */
  const overWall = (i: number) => {
    const a = local(ring[i]), b = local(ring[(i + 1) % ring.length]), length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const inward: Point = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
    const at = (t: number) => {
      const u = a[0] + (b[0] - a[0]) * t, w = a[1] + (b[1] - a[1]) * t, { block } = roofs.overOrNear(u + inward[0] * 0.25, w + inward[1] * 0.25);
      return { y: overEdge(block, u, w), block };
    };
    return { a, b, at };
  };
  out.wallTop = (x, z) => {
    const at = local([x, z]), i = ring.findIndex((p, k) => distanceToSegment(x, z, ...p, ...ring[(k + 1) % ring.length]) < 0.05);
    if (i < 0) return null;
    const { a, b, at: over } = overWall(i), along = Math.hypot(at[0] - a[0], at[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]), { y, block } = over(along);
    return block.open ? null : underRoof(y, block);
  };
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length], length = Math.hypot(x1 - x0, z1 - z0);
    if (length < 1e-3) continue;
    const outward: V3 = [-(z1 - z0) / length, 0, (x1 - x0) / length];
    drawFoundation(mesh, footWall(ring[i], ring[(i + 1) % ring.length], length), base, foundation);
    const { a, b, at } = overWall(i), on = (t: number): Point => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
    let lowest = Infinity, porch = false;
    for (const [t0, t1] of pieces(roofs.bends(a, b), (t) => at(t).block, (t) => at(t).y, length)) {
      const over = at((t0 + t1) / 2);
      if (over.block.open) { porch = true; continue; }
      const edge = Math.min(0.02 / length, (t1 - t0) / 4), from = at(t0 + edge).y - TUCK, to = at(t1 - edge).y - TUCK;
      lowest = Math.min(lowest, from, to, soffit(over.block));
      wall(on(t0), on(t1), [floor, floor], [from, to], around + t0 * length, outward);
    }
    around += length;
    if (!porch && lowest - floor > 1.2) {
      wood.walls.push({
        x: x0, z: z0, dx: (x1 - x0) / length, dz: (z1 - z0) / length, length, floor, eaves: lowest,
        starts: length > 0.5 && outsideCorner(ring, i), ends: length > 0.5 && outsideCorner(ring, (i + 1) % ring.length),
      });
    }
  }

  // The walls inside the outline, where one roof stands over a lower one or a porch, and round the dormers.
  for (const block of blocks) {
    if (block.open) continue;
    const { u0, u1, w0, w1 } = block;
    const sides: { from: Point; to: Point; out: Point }[] = [
      { from: [u0, w1], to: [u1, w1], out: [0, 1] }, { from: [u1, w0], to: [u0, w0], out: [0, -1] },
      { from: [u1, w1], to: [u1, w0], out: [1, 0] }, { from: [u0, w0], to: [u0, w1], out: [-1, 0] },
    ];
    let best: { side: (typeof sides)[number]; shows: number } | null = null;
    for (const side of sides) {
      const { from, to, out: [du, dw] } = side, length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const on = (t: number, n = 0): Point => [from[0] + (to[0] - from[0]) * t + du * n, from[1] + (to[1] - from[1]) * t + dw * n];
      const own = (t: number) => Roofs.height(block, ...on(t)) - TUCK;
      /** How high the next roof is (the floor, over a porch); null outside the house. */
      const beside = (t: number): number | null => {
        const p = on(t, 0.12), next = roofs.over(...p, block);
        if (next) return next.block.open ? floor : next.y - TUCK - 0.12;
        return pointInRing(onMap(...p), ring) && distanceToRing(onMap(...p), ring) > 0.3 ? floor : null;
      };
      let seen = 0;
      for (const [t0, t1] of pieces(roofs.bends(on(0, 0.12), on(1, 0.12)), (t) => roofs.over(...on(t, 0.12), block)?.block, (t) => own(t) - (beside(t) ?? 0), length)) {
        const edge = Math.min(0.02 / length, (t1 - t0) / 4), a = beside(t0 + edge), b = beside(t1 - edge);
        if (a === null || b === null) continue;
        const tops: [number, number] = [own(t0 + edge), own(t1 - edge)];
        if (tops[0] <= a + 0.02 && tops[1] <= b + 0.02) continue;
        wall(onMap(...on(t0)), onMap(...on(t1)), [a, b], tops, t0 * length, facing(du, dw));
        seen += ((tops[0] - a + tops[1] - b) / 2) * (t1 - t0);
        if (!block.dormer && a > floor + 1.5 && b > floor + 1.5) upstairs(side, t0, t1, Math.max(a, b), Math.min(...tops), pitch(block) * 0.22);
      }
      if (seen > (best?.shows ?? 0.45)) best = { side, shows: seen };
    }
    if (block.dormer && best) dormerWindows(block, best.side);
  }

  /** Puts a window flat on a wall, and its woodwork where the camera can come near. */
  function window(centre: Point, dir: Point, outward: Point, width: number, sill: number, height: number, share: number): void {
    mesh.window(centre, dir, outward, width, sill, height, trim, random() < share);
    wood.windows.push({ x: centre[0], z: centre[1], nx: outward[0], nz: outward[1], width, bottom: sill, height, shutters: false });
  }

  /** The map directions along and out of an inside wall. */
  function sideways({ out: [du, dw] }: { out: Point }): { dir: Point; outward: Point } {
    const [x, , z] = facing(du, dw);
    return { dir: [z, -x], outward: [x, z] };
  }

  /** Upstairs windows, in the wall over a lower roof. */
  function upstairs(side: { from: Point; to: Point; out: Point }, t0: number, t1: number, low: number, high: number, fall: number): void {
    const { from, to } = side, length = Math.hypot(to[0] - from[0], to[1] - from[1]), wide = (t1 - t0) * length;
    const sill = low + 0.4, height = Math.min(1.25, high - 0.55 - fall - sill);
    if (wide < 1.7 || height < 0.6) return;
    const count = Math.max(1, Math.floor(wide / 3)), { dir, outward } = sideways(side);
    for (let k = 0; k < count; k++) {
      const t = t0 + ((k + 0.5) / count) * (t1 - t0);
      window(onMap(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t), dir, outward, 0.95, sill, height, LIT_SHARE);
    }
  }

  /** A dormer's windows, on the side of it that shows most. */
  function dormerWindows(block: Block, side: { from: Point; to: Point; out: Point }): void {
    const { from, to, out: [du, dw] } = side, length = Math.hypot(to[0] - from[0], to[1] - from[1]), { dir, outward } = sideways(side);
    const count = Math.max(1, Math.floor(length / 1.7)), width = Math.min(0.9, length / count - 0.6);
    if (width < 0.4) return;
    for (let k = 0; k < count; k++) {
      const at = (t: number, n = 0): Point => [from[0] + (to[0] - from[0]) * t + du * n, from[1] + (to[1] - from[1]) * t + dw * n];
      const t = (k + 0.5) / count, reach = width / 2 / length;
      const below = Math.max(...[t - reach, t + reach].map((s) => roofs.over(...at(s, 0.12), block)?.y ?? floor + SILL + STOREY - 0.25));
      const above = Math.min(...[t - reach, t + reach].map((s) => Roofs.height(block, ...at(s))));
      const sill = below + 0.22, height = Math.min(1.15, above - 0.36 - (above < block.low + 0.1 ? pitch(block) * 0.2 : 0) - sill);
      if (height > 0.4) window(onMap(...at(t)), dir, outward, width, sill, height, LIT_SHARE);
    }
  }

  const shift = roofTileShift(site.seed);
  for (const block of blocks) drawRoof(block);

  /** One roof: its slopes, the painted boards along their edges, and the shadowed underside. */
  function drawRoof(block: Block): void {
    const { kind, u0, u1, w0, w1, low, rise } = block;
    // The slopes are laid out along the ridge (`l`) and across it (`s`).
    const turned = kind === 'gw' || kind === 'su+' || kind === 'su-' || (kind === 'hip' && w1 - w0 > u1 - u0);
    const cu = (u0 + u1) / 2, cw = (w0 + w1) / 2, hl = (turned ? w1 - w0 : u1 - u0) / 2, hs = (turned ? u1 - u0 : w1 - w0) / 2;
    const at = (l: number, s: number, y: number): V3 => (turned ? spot(cu + s, cw + l, y) : spot(cu + l, cw + s, y));
    const way = (l: number, s: number): V3 => (turned ? facing(s, l) : facing(l, s));
    const sheet = isSheet(block), overE = sheet ? SHALLOW.overhang : block.dormer ? 0.22 : EAVES_OVERHANG, overG = sheet ? SHALLOW.overhang : block.dormer ? 0.18 : GABLE_OVERHANG;
    const roofLow = scale(roofPaint, 0.82), roofHigh = scale(roofPaint, 1.06, 0.03), board = scale(trim, 0.95), under = scale(trim, block.open ? 0.8 : 0.55);
    const top = low + rise;
    /** One face, from its corners as [l, s, y]; `edges` are the corners each painted board starts from. */
    const face = (corners: [number, number, number][], steep: number, edges: number[], cover: 'shingle' | 'trim' = sheet ? 'trim' : 'shingle') => {
      const p = corners.map((c) => at(...c)), tones = p.map(([, y]) => (kind === 'flat' ? scale(roofPaint, 0.95) : y > low + 0.05 ? roofHigh : sheet ? scale(roofPaint, 0.9) : roofLow));
      const uv = corners.map(([l, s, y]): Point => (cover === 'trim' ? [l, s] : [shift + (Math.abs(steep) === 2 ? s : l), (top - y) * slant]));
      for (let k = 1; k + 1 < p.length; k++) {
        mesh.tri(p[0], p[k], p[k + 1], [tones[0], tones[k], tones[k + 1]], cover, [uv[0], uv[k], uv[k + 1]], UP);
        mesh.tri(lower(p[0], FASCIA), lower(p[k], FASCIA), lower(p[k + 1], FASCIA), [under, under, under], 'trim', [uv[0], uv[k], uv[k + 1]], DOWN);
      }
      for (const k of edges) {
        const a = p[k], b = p[(k + 1) % p.length], [la, sa] = corners[k], [lb, sb] = corners[(k + 1) % p.length];
        const middleL = (la + lb) / 2, middleS = (sa + sb) / 2, alongRidge = Math.abs(lb - la) > Math.abs(sb - sa);
        const outward = alongRidge ? way(0, Math.sign(middleS)) : way(Math.sign(middleL), 0), run = Math.hypot(b[0] - a[0], b[2] - a[2]);
        mesh.quad([a, b, lower(b, FASCIA), lower(a, FASCIA)], [board, board, board, board], 'trim', [[0, -a[1]], [run, -b[1]], [run, FASCIA - b[1]], [0, FASCIA - a[1]]], outward);
      }
    };
    let slant = 1;
    if (kind === 'flat') {
      const y = low + 0.1, l = hl + overG, s = hs + overG;
      face([[-l, -s, y], [l, -s, y], [l, s, y], [-l, s, y]], 0, [0, 1, 2, 3], 'trim');
      return;
    }
    if (kind[0] === 's') {
      // One slope, rising towards +s or -s.
      const up = kind[2] === '+' ? 1 : -1, steep = rise / (2 * hs), l = hl + overG;
      slant = Math.hypot(1, steep) / Math.max(steep, 0.05);
      const lowS = -up * (hs + overE), highS = up * (hs + overG), lowY = low - steep * overE, highY = top + steep * overG;
      face([[-l, lowS, lowY], [l, lowS, lowY], [l, highS, highY], [-l, highS, highY]], 1, [0, 1, 2, 3]);
      return;
    }
    if (kind === 'hip') {
      const steep = rise / hs, l = hl + overE, s = hs + overE, y = low - steep * overE, r = Math.max(hl - hs, 0);
      slant = Math.hypot(1, steep) / Math.max(steep, 0.05);
      face([[-l, -s, y], [l, -s, y], [r, 0, top], [-r, 0, top]], 1, [0]);
      face([[l, s, y], [-l, s, y], [-r, 0, top], [r, 0, top]], 1, [0]);
      face([[-l, s, y], [-l, -s, y], [-r, 0, top]], 2, [0]);
      face([[l, -s, y], [l, s, y], [r, 0, top]], 2, [0]);
      return;
    }
    // A gable roof, its ridge perhaps off the middle, and a touch out of true.
    const ridge = block.off * hs, l = hl + overG, wonk = block.dormer ? 0 : 0.05;
    const crest = [top + (random() - 0.5) * wonk, top + (random() - 0.5) * wonk];
    const feet = [-1, 1].map((side) => {
      const run = hs - side * ridge, steep = rise / run;
      slant = Math.hypot(1, steep) / Math.max(steep, 0.05);
      const s = side * (hs + overE), y = low - steep * overE;
      if (side < 0) face([[-l, s, y], [l, s, y], [l, ridge, crest[1]], [-l, ridge, crest[0]]], 1, [0, 1, 3]);
      else face([[l, s, y], [-l, s, y], [-l, ridge, crest[0]], [l, ridge, crest[1]]], 1, [0, 1, 3]);
      return [s, y];
    });
    for (const end of [0, 1]) {
      const sign = end ? 1 : -1, [x, , z] = at(sign * hl, ridge, 0), [nx, , nz] = way(sign, 0);
      if (distanceToRing([x, z], ring) > 0.5) continue;
      wood.gables.push({ feet: [at(sign * l, feet[0][0], feet[0][1]), at(sign * l, feet[1][0], feet[1][1])], peak: at(sign * l, ridge, crest[end]), nx, nz });
      if (block.open || small || rise < 1.9) continue;
      // An attic window or two in a tall gable.
      const height = Math.min(1.1, rise - 1.15), pair = hs > 3.4 && rise > 2.8 ? [-0.65, 0.65] : [0];
      for (const off of pair) {
        const [px, , pz] = at(sign * hl, ridge + off, 0), wallAt = ontoRing([px, pz], ring);
        window(wallAt, [nz, -nx], [nx, nz], pair.length > 1 ? 0.85 : 0.75, low + 0.4, height, LIT_SHARE * 0.6);
      }
    }
  }

  // Porch floors, and posts along their open sides.
  for (const block of blocks) {
    if (!block.open) continue;
    const { u0, u1, w0, w1, low } = block, corners: Point[] = [[u0, w0], [u1, w0], [u1, w1], [u0, w1]];
    mesh.quad([spot(u0, w0, floor), spot(u1, w0, floor), spot(u1, w1, floor), spot(u0, w1, floor)], [DECK, DECK, DECK, DECK], 'wood',
      [[u0, w0], [u1, w0], [u1, w1], [u0, w1]], UP);
    const outside = (p: Point) => distanceToRing(onMap(...p), ring) < 0.6;
    const stood = new Set<string>();
    corners.forEach((p, k) => {
      const q = corners[(k + 1) % 4], length = Math.hypot(q[0] - p[0], q[1] - p[1]), half: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (!outside(half)) return;
      const count = Math.max(1, Math.round(length / POSTS.apart));
      for (let n = 0; n <= count; n++) {
        const inset = (v: number, a: number, b: number) => Math.min(b - POSTS.inset, Math.max(a + POSTS.inset, v));
        const u = inset(p[0] + ((q[0] - p[0]) * n) / count, u0, u1), w = inset(p[1] + ((q[1] - p[1]) * n) / count, w0, w1), key = `${u.toFixed(1)},${w.toFixed(1)}`;
        if (stood.has(key) || !outside([u, w]) || inDoorway(onMap(u, w))) continue;
        stood.add(key);
        post(u, w, low + block.rise * roofShare(block.kind, block.off, block, u, w) - FASCIA);
      }
    });
  }

  function post(u: number, w: number, top: number): void {
    const h = POSTS.half, dark = scale(trim, 0.72);
    for (const [du, dw] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const a: Point = [u + du * h - dw * h, w + dw * h + du * h], b: Point = [u + du * h + dw * h, w + dw * h - du * h];
      mesh.quad([spot(...a, floor), spot(...b, floor), spot(...b, top), spot(...a, top)], [dark, dark, trim, trim], 'trim',
        [[0, -floor], [h * 2, -floor], [h * 2, -top], [0, -top]], facing(du, dw));
    }
  }

  /** Whether a spot is right in front of the front door, where the steps come up. */
  function inDoorway([x, z]: Point): boolean {
    if (front < 0) return false;
    const [x0, z0] = ring[front], [x1, z1] = ring[(front + 1) % ring.length], length = Math.hypot(x1 - x0, z1 - z0), { slots, door: slot } = houseSlots(length);
    const t = ((slot + 0.5) * length) / slots, along = ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / length;
    return Math.abs(along - t) < 0.7;
  }

  // Windows on every floor under each roof's eaves, and the front door (at the back of the porch, if there's one).
  const basement = new Basement(site.seed, false);
  const longest = longestWall(ring);
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length], length = Math.hypot(x1 - x0, z1 - z0);
    if (length < 1.6 || (small && i !== longest)) continue;
    const dir: Point = [(x1 - x0) / length, (z1 - z0) / length], outward: Point = [-dir[1], dir[0]];
    const { a, b, at } = overWall(i), { slots, door: doorSlot } = small ? { slots: 1, door: -1 } : houseSlots(length);
    if (!small) {
      const { windows, door: back } = basement.openings(footWall(ring[i], ring[(i + 1) % ring.length], length), slots, i === front ? [((doorSlot + 0.5) * length) / slots] : null);
      for (const { at: along, width, bottom, height, lit } of windows) {
        const x = x0 + dir[0] * along, z = z0 + dir[1] * along;
        mesh.window([x, z], dir, outward, width, bottom, height, trim, lit);
        wood.windows.push({ x, z, nx: outward[0], nz: outward[1], width, bottom, height, shutters: false });
      }
      if (back) {
        const x = x0 + dir[0] * back.at, z = z0 + dir[1] * back.at, { width, bottom, height } = back;
        mesh.panel([x, z], dir, outward, 0.03, width / 2 + 0.14, bottom - 0.4, bottom + height + 0.16, trim, 'trim');
        mesh.panel([x, z], dir, outward, 0.055, width / 2, bottom, bottom + height, door, 'wood');
        wood.backDoor = { x, z, nx: outward[0], nz: outward[1], width, bottom, height, hood: false };
      }
    }
    const crowded = length / slots < 2;
    for (let k = 0; k < slots; k++) {
      const along = ((k + 0.5) * length) / slots, isDoor = i === front && k === doorSlot;
      if (along < 0.8 || length - along < 0.8) continue;
      let centre: Point = [x0 + dir[0] * along, z0 + dir[1] * along];
      const width = crowded ? 0.75 : 1.05, reach = (width / 2 + 0.05) / length;
      const over = [-reach, 0, reach].map((d) => at(along / length + d));
      let top = Math.min(...over.map(({ y, block }) => underRoof(y, block)));
      const porch = over[1].block;
      if (porch.open) {
        // Back through the porch to the house's own wall.
        const [u, w] = [a[0] + ((b[0] - a[0]) * along) / length, a[1] + ((b[1] - a[1]) * along) / length], acrossU = Math.abs(b[0] - a[0]) < Math.abs(b[1] - a[1]);
        const [un, wn] = [outward[0] * frame[0] + outward[1] * frame[1], -outward[0] * frame[1] + outward[1] * frame[0]];
        const back: Point = acrossU ? [un > 0 ? porch.u0 : porch.u1, w] : [u, wn > 0 ? porch.w0 : porch.w1];
        const behind = roofs.over(back[0] - (acrossU ? Math.sign(un) * 0.2 : 0), back[1] - (acrossU ? 0 : Math.sign(wn) * 0.2), porch);
        if (!behind || behind.block.open) continue;
        centre = onMap(...back);
        top = Math.min(porch.low, behind.block.low) - 0.05;
      }
      if (isDoor) {
        const height = Math.min(2.1, Math.max(top - floor - 0.22, 1.6));
        mesh.panel(centre, dir, outward, 0.03, 0.62, floor, floor + height + 0.18, trim, 'trim');
        mesh.panel(centre, dir, outward, 0.055, 0.48, floor, floor + height, door, 'wood');
        wood.doors.push({ x: centre[0], z: centre[1], nx: outward[0], nz: outward[1], width: 0.96, bottom: floor, height, hood: !porch.open && top - floor - height > 1.1 });
      }
      for (let level = isDoor ? 1 : 0; level < 6; level++) {
        // Under low eaves a window sits a little lower, and is shorter.
        const usual = floor + level * STOREY + SILL, sill = Math.max(usual - 0.35, Math.min(usual, top - 0.24 - 1.2)), height = Math.min(1.35, top - 0.24 - sill);
        if (height < 0.6) break;
        window(centre, dir, outward, width, sill + (random() - 0.5) * 0.06, height, LIT_SHARE);
      }
    }
  }

  for (const { u, w, up } of survey.chimneys) {
    const roof = roofs.overOrNear(u, w), centre = onMap(u, w), along = facing(1, 0), across = facing(0, 1);
    const top = roof.y + up, lean: Point = [(random() - 0.5) * 0.06, (random() - 0.5) * 0.06];
    out.chimney ??= [centre[0] + lean[0], top, centre[1] + lean[1]];
    // One at the edge of the house stands against the outside of the wall, all the way down.
    const bottom = distanceToRing(centre, ring) < 0.6 ? base : roof.block.low;
    mesh.chimney(centre, [along[0], along[2]], [across[0], across[2]], top, bottom, lean, survey.chimney ? linear(survey.chimney) : CHIMNEY_BRICK);
  }
  return out;
}

/** The nearest spot on the outline. */
function ontoRing([x, z]: Point, ring: readonly Point[]): Point {
  let best: Point = [x, z], least = Infinity;
  ring.forEach(([x0, z0], i) => {
    const [x1, z1] = ring[(i + 1) % ring.length], dx = x1 - x0, dz = z1 - z0;
    const t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))), p: Point = [x0 + dx * t, z0 + dz * t];
    const away = Math.hypot(p[0] - x, p[1] - z);
    if (away < least) { least = away; best = p; }
  });
  return best;
}

/**
 * Splits a line at its bends so that each piece lies under one roof and is straight along the top: where
 * the roof over it changes between two bends, or the height crosses nothing, the change is found by halving.
 */
function pieces(bends: readonly number[], owner: (t: number) => unknown, height: (t: number) => number, length: number): [number, number][] {
  const found: [number, number][] = [];
  for (let k = 0; k + 1 < bends.length; k++) {
    const t0 = bends[k], t1 = bends[k + 1], edge = Math.min(0.02 / length, (t1 - t0) / 4);
    let a = t0 + edge, b = t1 - edge;
    const same = (t: number) => owner(t) === owner(t0 + edge) && height(t) > 0 === height(t0 + edge) > 0;
    if (same(b)) { found.push([t0, t1]); continue; }
    for (let step = 0; step < 12; step++) {
      const half = (a + b) / 2;
      if (same(half)) a = half; else b = half;
    }
    found.push([t0, a], [a, t1]);
  }
  return found;
}

/** How high a surveyed house's roof edge is along each of its outside walls (for its holiday lights), over `level`. */
export function surveyedEaves(ring: Point[], survey: HouseSurvey, level: number): number[] {
  const frame = mainDirection(ring), middle = centroid(ring);
  const roofs = new Roofs(survey.roofs.map((part) => ({ ...part, low: level + part.eaves, open: false, dormer: false })));
  return ring.map(([x0, z0], i) => {
    const [x1, z1] = ring[(i + 1) % ring.length], length = Math.hypot(x1 - x0, z1 - z0) || 1;
    const x = (x0 + x1) / 2 + ((z1 - z0) / length) * 0.25 - middle[0], z = (z0 + z1) / 2 - ((x1 - x0) / length) * 0.25 - middle[1];
    return roofs.overOrNear(x * frame[0] + z * frame[1], -x * frame[1] + z * frame[0]).block.low - FASCIA - 0.05;
  });
}
