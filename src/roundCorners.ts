import type { MapData, MapRoad } from './data';
import { CURB_WIDTH, type StreetSides } from './curbs';
import { distanceToSegment, SpatialGrid } from './lines';
import { BEHIND_CURB_WIDTH, inDowntown } from './neighbourhoodSidewalks';

/**
 * Street corners, rounded. Streets are drawn as straight-edged strips, so where two met the corner
 * between them came out square. Here, for every two neighbouring streets round every junction, a
 * circle is found that touches both their edges, as big as a real corner of that kind and as the
 * ground between them leaves room for. From this one list come the asphalt between the old corner
 * and the curve (`roads.ts`), the curved curb (`curbs.ts`) and the sidewalk behind it
 * (`neighbourhoodSidewalks.ts`). See docs/decisions/0226-rounded-corners.md.
 */

/** One rounded corner: a circle in the land between two streets, touching the edge of each. */
export interface RoundCorner {
  /** the circle's middle, and its radius (metres) */
  x: number;
  z: number;
  r: number;
  /** the two streets, the second clockwise from the first round the junction (seen from above) */
  a: CornerStreet;
  b: CornerStreet;
  curb: boolean;
  /** whether a sidewalk runs round behind the curb */
  walk: boolean;
}

/** One of a corner's two streets. */
export interface CornerStreet {
  /** its place in the list of roads */
  road: number;
  /** the way out from the circle's middle to the street, square to its edge (unit) */
  ux: number;
  uz: number;
  /** which side of the street's own line the corner is on (-1 left, +1 right) */
  side: 1 | -1;
}

/**
 * The curve's radius (metres), measured on aerial photos of Pullman's corners: small downtown,
 * bigger the busier the streets.
 */
export const RADIUS = { downtown: 4, homes: 5.5, collector: 7, main: 10 } as const;
/** A side street at least this wide is a collector (metres). */
const COLLECTOR_WIDTH = 9;
/** Where the full curve doesn't fit, smaller ones are tried, down to this (metres); if none does, the corner stays square. */
const SMALLEST = 1.2;
const SMALLER_BY = 0.85;
/** Streets that turn less than this from one to the next have no corner between them; past the other they double back (radians). */
const LEAST_TURN = 0.45, MOST_TURN = 2.7;
/** The curve starts at most this far from the old corner (metres). */
const FURTHEST_START = 16;
/** Each street is followed this far from the junction (metres). */
const FOLLOW = 45;
/** The most a street's own bend may take its edge off the straight line the corner is drawn along (metres). */
const EDGE_OFF = 0.35;
/** It may bend away by less near the old corner, where a sliver of land with the old curb on it would be left in the street (metres). */
const LAND_LEFT = 0.2;
/** Room kept behind the curve, past the curb: to a wall, and to a trunk or anything standing (metres). */
const CLEAR_OF_WALL = 0.4, CLEAR_OF_TRUNK = 0.4;
/** The middle of the sidewalk is this far behind the street's edge (metres), and the inside of its curve at least this big. */
const WALK_MIDDLE = CURB_WIDTH + BEHIND_CURB_WIDTH / 2, WALK_INSIDE = 0.4;
/** A corner's ground is taken to reach this far onto its streets (metres), so lines right along their edges are in it. */
const ONTO_STREET = 0.5;
/** Corners are filed by the ground this much further round them (metres). */
const FILED_PAST = 2;

/** One way out of a junction along a street, on through the stretches it runs on into. */
interface Arm { pieces: { road: number; p: number[]; half: number; forward: boolean }[]; angle: number }

/** What a corner must keep clear of, besides streets. */
export interface InTheWay {
  buildings: MapData['buildings'];
  /** trunks, lamp posts and the like */
  posts?: readonly { x: number; z: number }[];
  /** ground the corners leave alone: bulb-outs, dead ends' bulbs, islands */
  zones?: readonly { x: number; z: number; r: number }[];
}

/** The two rounded corners either side of a street where it comes into a junction. */
export type Mouth = readonly [first: RoundCorner, second: RoundCorner];

/** The rounded corners, the mouths of the streets with one on both sides, and how many corners had no room and stayed square. */
export function roundCorners(roads: readonly MapRoad[], sides: readonly (StreetSides | null)[], inTheWay: InTheWay): { corners: RoundCorner[]; mouths: Mouth[]; square: number } {
  const streets = streetGrid(roads), clear = clearance(inTheWay);
  const corners: RoundCorner[] = [], mouths: Mouth[] = [];
  let square = 0;
  for (const arms of junctions(roads)) {
    // Each corner lies between a way out and the next one round.
    const round: (RoundCorner | null)[] = arms.map(() => null);
    for (let i = 0; i < arms.length; i++) {
      const a = arms[i], b = arms[(i + 1) % arms.length];
      const between = (b.angle - a.angle + Math.PI * 2) % (Math.PI * 2), turn = Math.PI - between;
      if (arms.length < 2 || turn < LEAST_TURN) continue;
      const corner = turn > MOST_TURN ? null : fitCorner(a, b, wantedRadius(roads[a.pieces[0].road], roads[b.pieces[0].road], a.pieces[0].p), roads, sides, streets, clear);
      round[i] = corner;
      if (corner) corners.push(corner);
      else square++;
    }
    round.forEach((first, i) => {
      const second = round[(i + 1) % round.length];
      if (first && second && first !== second) mouths.push([first, second]);
    });
  }
  return { corners, mouths, square };
}

function wantedRadius(a: MapRoad, b: MapRoad, at: readonly number[]): number {
  if (inDowntown(at[0], at[1])) return RADIUS.downtown;
  const majors = Number(a.k === 'major') + Number(b.k === 'major');
  if (majors === 2) return RADIUS.main;
  return majors === 1 || Math.max(a.w, b.w) >= COLLECTOR_WIDTH ? RADIUS.collector : RADIUS.homes;
}

/** The biggest curve that fits between two streets, up to `wanted`, or null. */
function fitCorner(a: Arm, b: Arm, wanted: number, roads: readonly MapRoad[], sides: readonly (StreetSides | null)[], streets: StreetGrid, clear: Clearance): RoundCorner | null {
  for (let r = wanted; r >= SMALLEST; r *= SMALLER_BY) {
    const at = touching(a, b, r);
    if (!at || !roomForCircle(at, r, streets)) continue;
    const sideA = sideOf(roads, sides, at.a), sideB = sideOf(roads, sides, at.b);
    const curb = sideA !== 'n' || sideB !== 'n';
    const corner: RoundCorner = { x: at.x, z: at.z, r, a: at.a, b: at.b, curb, walk: sideA === 'y' && sideB === 'y' && r >= WALK_MIDDLE + BEHIND_CURB_WIDTH / 2 + WALK_INSIDE && !inDowntown(at.x, at.z) };
    if (meetsEdges(corner, streets) && clear(corner)) return corner;
  }
  return null;
}

/** What's along the corner's side of a street. */
function sideOf(roads: readonly MapRoad[], sides: readonly (StreetSides | null)[], street: CornerStreet): 'y' | 's' | 'n' {
  const s = sides[street.road];
  if (!s || roads[street.road].b === 1) return 'n';
  return street.side > 0 ? s.right : s.left;
}

/** The circle of radius `r` touching the right-hand edge of `a` and the left-hand edge of `b`, both going out from the junction. */
function touching(a: Arm, b: Arm, r: number): { x: number; z: number; a: CornerStreet; b: CornerStreet } | null {
  for (const one of beside(a, 1, r)) {
    for (const two of beside(b, -1, r)) {
      const across = one.dx * two.dz - one.dz * two.dx;
      if (Math.abs(across) < 0.2) continue;
      const ex = two.x - one.x, ez = two.z - one.z;
      const along = (ex * two.dz - ez * two.dx) / across, alongB = (ex * one.dz - ez * one.dx) / across;
      if (along < -EDGE_OFF || along > one.length + EDGE_OFF || alongB < -EDGE_OFF || alongB > two.length + EDGE_OFF) continue;
      // (Out from the circle's middle to each street is back across the way it was moved.)
      return {
        x: one.x + one.dx * along, z: one.z + one.dz * along,
        a: { road: one.road, ux: one.dz, uz: -one.dx, side: one.forward ? 1 : -1 },
        b: { road: two.road, ux: -two.dz, uz: two.dx, side: two.forward ? -1 : 1 },
      };
    }
  }
  return null;
}

/** A way out's stretches, moved over to `r` past its edge on one side: where a touching circle's middle could be. */
function beside(arm: Arm, side: 1 | -1, r: number): { road: number; x: number; z: number; dx: number; dz: number; length: number; forward: boolean }[] {
  const out = [];
  for (const { road, p, half, forward } of arm.pieces) {
    for (let i = 2; i < p.length; i += 2) {
      const length = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      if (length < 0.05) continue;
      const dx = (p[i] - p[i - 2]) / length, dz = (p[i + 1] - p[i - 1]) / length, off = (half + r) * side;
      out.push({ road, x: p[i - 2] - dz * off, z: p[i - 1] + dx * off, dx, dz, length, forward });
    }
  }
  return out;
}

/** The ways out of each place where streets meet, in order round it (clockwise from above). Bridges are left out, with any junction they're in. */
function junctions(roads: readonly MapRoad[]): Arm[][] {
  const meeting = new Map<string, { road: number; i: number }[]>();
  roads.forEach((road, r) => {
    if (road.k !== 'major' && road.k !== 'minor') return;
    for (let i = 0; i < road.p.length; i += 2) {
      const key = `${road.p[i]},${road.p[i + 1]}`, here = meeting.get(key);
      if (here) here.push({ road: r, i });
      else meeting.set(key, [{ road: r, i }]);
    }
  });
  const out: Arm[][] = [];
  for (const here of meeting.values()) {
    if (here.length < 2 || here.some(({ road }) => roads[road].b === 1)) continue;
    const arms: Arm[] = [];
    for (const { road, i } of here) for (const forward of [true, false]) {
      const arm = wayOut(roads, meeting, road, i, forward);
      if (arm) arms.push(arm);
    }
    out.push(arms.sort((a, b) => a.angle - b.angle));
  }
  return out;
}

/** The way out along a road from its point `i`, and on through the stretches of the same width it runs on into. */
function wayOut(roads: readonly MapRoad[], meeting: ReadonlyMap<string, readonly { road: number; i: number }[]>, road: number, i: number, forward: boolean): Arm | null {
  const pieces: Arm['pieces'] = [];
  let length = 0;
  for (let hops = 0; hops < 6 && length < FOLLOW; hops++) {
    const { p: line, w } = roads[road], p: number[] = [];
    for (let k = i; k >= 0 && k < line.length; k += forward ? 2 : -2) {
      const n = p.length;
      if (n) length += Math.hypot(line[k] - p[n - 2], line[k + 1] - p[n - 1]);
      p.push(line[k], line[k + 1]);
      if (length >= FOLLOW) break;
    }
    if (p.length < 4) break;
    pieces.push({ road, p, half: w / 2, forward });
    // On into the next stretch, where just one more street of the same width ends here.
    const n = p.length, next = (meeting.get(`${p[n - 2]},${p[n - 1]}`) ?? []).filter((q) => q.road !== road);
    if (next.length !== 1 || roads[next[0].road].w !== w || roads[next[0].road].b === 1) break;
    const end = next[0].i, last = roads[next[0].road].p.length - 2;
    if (end !== 0 && end !== last) break;
    road = next[0].road; i = end; forward = end === 0;
  }
  if (!pieces.length) return null;
  const { p } = pieces[0];
  return { pieces, angle: Math.atan2(p[3] - p[1], p[2] - p[0]) };
}

interface StreetPiece { x0: number; z0: number; x1: number; z1: number; half: number; road: number }
type StreetGrid = SpatialGrid<StreetPiece>;

/** Every street, alley and driveway, filed in every square within reach of a corner's circle. */
function streetGrid(roads: readonly MapRoad[]): StreetGrid {
  const grid = new SpatialGrid<StreetPiece>(25), reach = RADIUS.main + 1;
  roads.forEach(({ k, p, w }, road) => {
    if (k === 'path') return;
    const pad = w / 2 + reach;
    for (let i = 2; i < p.length; i += 2) {
      const [x0, z0, x1, z1] = [p[i - 2], p[i - 1], p[i], p[i + 1]];
      grid.add(Math.min(x0, x1) - pad, Math.min(z0, z1) - pad, Math.max(x0, x1) + pad, Math.max(z0, z1) + pad, { x0, z0, x1, z1, half: w / 2, road });
    }
  });
  return grid;
}

/** How far (x, z) is past the nearest street's edge, or one street's. */
function pastEdge(x: number, z: number, streets: StreetGrid, road?: number): number {
  let nearest = Infinity;
  for (const s of streets.at(x, z)) if (road === undefined || s.road === road) nearest = Math.min(nearest, distanceToSegment(x, z, s.x0, s.z0, s.x1, s.z1) - s.half);
  return nearest;
}

/** Whether the whole circle is on land: only touching the two streets, with no other street or driveway in it. */
function roomForCircle(at: { x: number; z: number }, r: number, streets: StreetGrid): boolean {
  return pastEdge(at.x, at.z, streets) > r - 0.05;
}

/** Whether both streets' edges run straight enough from where the curve touches them to the old corner, and it isn't too far. */
function meetsEdges(c: RoundCorner, streets: StreetGrid): boolean {
  const old = oldCorner(c);
  for (const s of [c.a, c.b]) {
    const x = c.x + s.ux * c.r, z = c.z + s.uz * c.r;
    if (Math.hypot(old.x - x, old.z - z) > FURTHEST_START) return false;
    for (const t of [0, 0.5, 0.8, 0.9, 1]) {
      const past = pastEdge(x + (old.x - x) * t, z + (old.z - z) * t, streets);
      if (past < -EDGE_OFF || past > (t > 0.5 ? LAND_LEFT : EDGE_OFF)) return false;
    }
  }
  return true;
}

/** Where the two streets' edges met before (or, `onto` metres in from the edges, onto each street). */
export function oldCorner(c: RoundCorner, ontoA = 0, ontoB = ontoA): { x: number; z: number } {
  // The point this far out along both ways from the middle.
  const out = { a: c.r + ontoA, b: c.r + ontoB }, det = c.a.ux * c.b.uz - c.a.uz * c.b.ux;
  return { x: c.x + (out.a * c.b.uz - out.b * c.a.uz) / det, z: c.z + (out.b * c.a.ux - out.a * c.b.ux) / det };
}

/** Posts are filed in squares this big (metres). */
const POST_SQUARE = 8;

type Clearance = (c: RoundCorner) => boolean;

/** A test for whether a corner's new asphalt, curb and sidewalk keep off buildings, posts and the zones to leave alone. */
function clearance({ buildings, posts = [], zones = [] }: InTheWay): Clearance {
  const walls = new SpatialGrid<{ p: readonly number[]; i: number }>(25), standing = new SpatialGrid<{ x: number; z: number }>(POST_SQUARE);
  const pad = CLEAR_OF_WALL;
  for (const { p } of buildings) for (let i = 0; i + 1 < p.length; i += 2) {
    const j = (i + 2) % p.length;
    walls.add(Math.min(p[i], p[j]) - pad, Math.min(p[i + 1], p[j + 1]) - pad, Math.max(p[i], p[j]) + pad, Math.max(p[i + 1], p[j + 1]) + pad, { p, i });
  }
  for (const t of posts) standing.add(t.x, t.z, t.x, t.z, t);
  return (c) => {
    const old = oldCorner(c), curve = arc(c, c.r);
    if (zones.some((o) => Math.hypot(old.x - o.x, old.z - o.z) < o.r + FURTHEST_START && ([old, ...curve].some(({ x, z }) => Math.hypot(x - o.x, z - o.z) < o.r) || onCorner(c, o.x, o.z)))) return false;
    // (Every square from the old corner back to the curve.)
    const xs = [old.x, ...curve.map((p) => p.x)], zs = [old.z, ...curve.map((p) => p.z)], room = CURB_WIDTH + CLEAR_OF_TRUNK;
    for (let x = Math.min(...xs) - room; x < Math.max(...xs) + room + POST_SQUARE; x += POST_SQUARE) {
      for (let z = Math.min(...zs) - room; z < Math.max(...zs) + room + POST_SQUARE; z += POST_SQUARE) {
        if (standing.at(x, z).some((t) => onCorner(c, t.x, t.z, room))) return false;
      }
    }
    const back = Math.max(0, c.r - (c.walk ? CURB_WIDTH + BEHIND_CURB_WIDTH : c.curb ? CURB_WIDTH : 0));
    const spots = [old, ...curve, ...arc(c, back)];
    return !spots.some(({ x, z }) => walls.at(x, z).some(({ p, i }) => {
      const j = (i + 2) % p.length;
      return distanceToSegment(x, z, p[i], p[i + 1], p[j], p[j + 1]) < pad;
    }));
  };
}

/** How far apart the points round a curve are (metres), and the fewest pieces it's drawn in. */
const ARC_STEP = 1.5, FEWEST = 4;

/** Points round a circle about the corner's middle, `radius` out, from square on to its first street to square on to its second. */
export function arc(c: RoundCorner, radius: number, pieces = arcPieces(c)): { x: number; z: number; ux: number; uz: number }[] {
  const from = Math.atan2(c.a.uz, c.a.ux), sweep = sweepOf(c);
  return Array.from({ length: pieces + 1 }, (_, i) => {
    const angle = from + (sweep * i) / pieces, ux = Math.cos(angle), uz = Math.sin(angle);
    return { x: c.x + ux * radius, z: c.z + uz * radius, ux, uz };
  });
}

/** How many pieces a corner's curve is drawn in: an even number, so one joint is in the middle. */
export function arcPieces(c: RoundCorner): number {
  return Math.max(FEWEST, Math.ceil((Math.abs(sweepOf(c)) * c.r) / ARC_STEP / 2) * 2);
}

/** The angle from the first street's touch to the second's (radians, less than half a turn either way). */
function sweepOf(c: RoundCorner): number {
  return Math.atan2(c.a.ux * c.b.uz - c.a.uz * c.b.ux, c.a.ux * c.b.ux + c.a.uz * c.b.uz);
}

/** Whether (x, z) is on a corner's new asphalt, or within `margin` behind its curve, or `onto` metres onto its streets. */
export function onCorner(c: RoundCorner, x: number, z: number, margin = 0, onto = ONTO_STREET): boolean {
  const px = x - c.x, pz = z - c.z;
  if (px * c.a.ux + pz * c.a.uz > c.r + onto || px * c.b.ux + pz * c.b.uz > c.r + onto) return false;
  if (px * px + pz * pz < Math.max(0, c.r - margin) ** 2) return false;
  // Between the two ways out to where the curve touches each street.
  const turn = Math.sign(sweepOf(c));
  return (c.a.ux * pz - c.a.uz * px) * turn > 0 && (px * c.b.uz - pz * c.b.ux) * turn > 0;
}

/** The corners filed by place, for everything drawn or standing round them. */
export class CornerFinder {
  private readonly grid = new SpatialGrid<RoundCorner>(10);

  constructor(readonly corners: readonly RoundCorner[], readonly mouths: readonly Mouth[] = []) {
    for (const c of corners) {
      const old = oldCorner(c, ONTO_STREET), pad = FILED_PAST, reach = c.r;
      const xs = [old.x, c.x - reach, c.x + reach], zs = [old.z, c.z - reach, c.z + reach];
      this.grid.add(Math.min(...xs) - pad, Math.min(...zs) - pad, Math.max(...xs) + pad, Math.max(...zs) + pad, c);
    }
  }

  /** Points round a corner's curve, `radius` out from its middle, from one street to the other. */
  readonly curve = arc;

  /** The corner whose new asphalt (or `margin` behind it, or `onto` metres onto its streets) (x, z) is on. */
  at(x: number, z: number, margin = 0, onto = ONTO_STREET): RoundCorner | null {
    return this.grid.at(x, z).find((c) => onCorner(c, x, z, margin, onto)) ?? null;
  }

  /** How much further the asphalt reaches from a spot on a street's edge, going out from the street (unit nx, nz). */
  widening(x: number, z: number, nx: number, nz: number): number {
    const c = this.at(x, z, 0.02);
    if (!c) return 0;
    const px = x - c.x, pz = z - c.z, along = px * nx + pz * nz, inside = along * along - (px * px + pz * pz - c.r * c.r);
    return along < 0 && inside > 0 ? Math.max(0, -along - Math.sqrt(inside)) : 0;
  }

  /** Something that stood at a spot, moved straight back from the curve if it's within `margin` of its asphalt. */
  stepBack<T extends { x: number; z: number }>(spot: T, margin: number): T {
    const c = this.at(spot.x, spot.z, margin);
    if (!c) return spot;
    const away = Math.hypot(spot.x - c.x, spot.z - c.z), to = Math.max(0, c.r - margin) / away;
    return { ...spot, x: c.x + (spot.x - c.x) * to, z: c.z + (spot.z - c.z) * to };
  }

  /** The pieces of a sidewalk's middle line that aren't on a corner whose own sidewalk takes over. */
  walksUpTo(line: readonly number[]): number[][] {
    const taken = (x: number, z: number) => !!this.at(x, z, WALK_MIDDLE + 0.1)?.walk;
    const pieces: number[][] = [];
    let piece: number[] = [], x0 = line[0], z0 = line[1], was = taken(x0, z0);
    const finish = () => { if (piece.length >= 4) pieces.push(piece); piece = []; };
    if (!was) piece.push(x0, z0);
    for (let i = 2; i < line.length; i += 2) {
      const [ax, az, bx, bz] = [line[i - 2], line[i - 1], line[i], line[i + 1]];
      const parts = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
      for (let k = 1; k <= parts; k++) {
        const x = ax + ((bx - ax) * k) / parts, z = az + ((bz - az) * k) / parts, now = taken(x, z);
        if (now !== was) {
          // Halve the way to where it changes until it's within a centimetre.
          let lo = 0, hi = 1;
          for (let n = 0; n < 7; n++) {
            const t = (lo + hi) / 2;
            if (taken(x0 + (x - x0) * t, z0 + (z - z0) * t) === was) lo = t;
            else hi = t;
          }
          piece.push(x0 + (x - x0) * lo, z0 + (z - z0) * lo);
          if (now) finish();
        }
        was = now; x0 = x; z0 = z;
        if (!now && k === parts) piece.push(x, z);
      }
    }
    finish();
    return pieces;
  }

  /** The middle lines of the corners' own sidewalks, each end carried on a hair so it's cut square to its street. */
  walks(): number[][] {
    return this.corners.filter((c) => c.walk).map((c) => {
      const turn = Math.sign(sweepOf(c)) * 0.03, points = arc(c, c.r - WALK_MIDDLE), last = points[points.length - 1];
      return [
        points[0].x + c.a.uz * turn, points[0].z - c.a.ux * turn,
        ...points.flatMap(({ x, z }) => [x, z]),
        last.x - c.b.uz * turn, last.z + c.b.ux * turn,
      ];
    });
  }
}
