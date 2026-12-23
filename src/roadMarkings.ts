import type { FlatPoints, MapCrossing, MapRoad } from './data';
import { JunctionPaint } from './junctionPaint';
import { offsetLine, SpatialGrid } from './lines';
import { EDGE_INSET, paintOf } from './roadPaint';
import type { CornerFinder } from './roundCorners';

/**
 * The paint on Pullman's streets, from OpenStreetMap (decision 0015): centre and lane
 * lines where a street has them, crosswalks where they're mapped as painted, and a stop
 * line at each stop sign. Which centre line and edge lines each street really has comes
 * from a survey of aerial photos (roadPaint.ts, decision 0038).
 */
export interface Marking {
  /** the line the paint runs along */
  p: number[];
  /** how wide the paint is, across that line (m) */
  w: number;
  colour: 'white' | 'yellow';
  /** the street is a bridge, drawn level */
  bridge: boolean;
  /** for the line along a street's edge: how far in from the edge it is (m) */
  inset?: number;
}

/** US dashes: 3 m of paint, 9 m gap. */
export const DASH = 3, GAP = 9;
const LINE = 0.2;
const DOUBLE_GAP = 0.18;

/** Whether a street carries painted lane lines: the main roads and the bigger collectors (tertiary). */
export function hasLaneLines(road: MapRoad): boolean {
  return road.k === 'major' || (road.k === 'minor' && road.w >= 9);
}

/** Centre, lane and edge lines along one street. */
export function laneMarkings(road: MapRoad): Marking[] {
  if (!hasLaneLines(road) || road.p.length < 4) return [];
  const out: Marking[] = [];
  const bridge = road.b === 1;
  const paint = paintOf(road);
  const lanes = paint.lanes ?? road.l ?? 2;
  const lane = road.w / lanes;
  const solid = (offset: number, colour: Marking['colour']) => out.push({ p: offset ? sideLine(road.p, offset) : [...road.p], w: LINE, colour, bridge });
  const dashes = (offset: number, colour: Marking['colour']) => {
    // (A bridge is drawn as one straight slope from end to end, so only whole-length lines go on it.)
    if (bridge) return;
    for (const p of dashed(offset ? sideLine(road.p, offset) : road.p, DASH, GAP)) out.push({ p, w: LINE, colour, bridge });
  };
  if (paint.centre === 'none') {
    // No lines down the street at all.
  } else if (road.o) {
    // One way: white dashes between its lanes.
    for (let k = 1; k < lanes; k++) dashes(-road.w / 2 + k * lane, 'white');
  } else {
    const centre = lanes % 2 === 1 && lanes >= 3;
    if (centre) {
      // A shared turning lane down the middle: solid yellow outside, dashed yellow inside, each side.
      for (const side of [-1, 1]) {
        solid(side * (lane / 2 + 0.15), 'yellow');
        dashes(side * (lane / 2 - 0.15), 'yellow');
      }
    } else if (paint.centre === 'dashed') {
      dashes(0, 'yellow');
    } else {
      solid(-(DOUBLE_GAP + LINE) / 2, 'yellow');
      solid((DOUBLE_GAP + LINE) / 2, 'yellow');
    }
    // White dashes between the lanes going the same way.
    const each = Math.floor(lanes / 2);
    const inner = centre ? lane / 2 : 0;
    for (let k = 1; k < each; k++) for (const side of [-1, 1]) dashes(side * (inner + k * lane), 'white');
  }
  // A white line along each edge: a fog line, or the line of a bike lane.
  if (paint.edges) for (const side of [-1, 1]) {
    const inset = EDGE_INSET[paint.edges];
    solid(side * (road.w / 2 - inset), 'white');
    out[out.length - 1].inset = inset;
  }
  return out;
}

/** The line `offset` metres to its right (negative: to its left). */
function sideLine(p: FlatPoints, offset: number): number[] {
  return offsetLine(p, Math.abs(offset), offset < 0 ? -1 : 1);
}

/** The pieces of a line drawn as dashes, `dash` long with `gap` between, starting with a dash. */
export function dashed(line: readonly number[], dash: number, gap: number): number[][] {
  const out: number[][] = [];
  let inDash = true, left = dash;
  let piece: number[] = [line[0], line[1]];
  for (let i = 2; i < line.length; i += 2) {
    let x0 = line[i - 2], z0 = line[i - 1];
    const x1 = line[i], z1 = line[i + 1];
    let len = Math.hypot(x1 - x0, z1 - z0);
    while (len > 1e-6) {
      const step = Math.min(left, len);
      const t = step / len;
      const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      if (inDash) piece.push(x, z);
      left -= step;
      len -= step;
      x0 = x; z0 = z;
      if (left <= 1e-6) {
        if (inDash && piece.length >= 4) out.push(piece);
        inDash = !inDash;
        left = inDash ? dash : gap;
        piece = [x, z];
      }
    }
  }
  if (inDash && piece.length >= 4) out.push(piece);
  return out;
}

/** Where a spot meets a street: which street, the way along it there, and how far along it is. */
export interface StreetSpot {
  road: MapRoad;
  /** the closest point on the street's line */
  x: number;
  z: number;
  /** unit direction along the street there */
  dx: number;
  dz: number;
  /** distance along the street from its start, and its whole length (m) */
  along: number;
  length: number;
  /** how far the spot is from the street's line */
  off: number;
}

/** Finds the street (not a path) under a spot on the map. */
export class StreetFinder {
  private readonly grid = new SpatialGrid<{ road: MapRoad; i: number; start: number; length: number }>(40);

  constructor(roads: readonly MapRoad[]) {
    for (const road of roads) {
      if (road.k === 'path') continue;
      let length = 0;
      for (let i = 2; i < road.p.length; i += 2) length += Math.hypot(road.p[i] - road.p[i - 2], road.p[i + 1] - road.p[i - 1]);
      let start = 0;
      for (let i = 2; i < road.p.length; i += 2) {
        const [x0, z0, x1, z1] = [road.p[i - 2], road.p[i - 1], road.p[i], road.p[i + 1]];
        const pad = road.w;
        this.grid.add(Math.min(x0, x1) - pad, Math.min(z0, z1) - pad, Math.max(x0, x1) + pad, Math.max(z0, z1) + pad, { road, i, start, length });
        start += Math.hypot(x1 - x0, z1 - z0);
      }
    }
  }

  /** The street whose surface (plus `margin`) covers the spot and whose line passes nearest it. */
  at(x: number, z: number, margin: number, skip?: MapRoad, prefer: 'bigger' | 'smaller' = 'bigger'): StreetSpot | null {
    let best: StreetSpot | null = null;
    for (const { road, i, start, length } of this.grid.at(x, z)) {
      if (road === skip) continue;
      const [x0, z0, x1, z1] = [road.p[i - 2], road.p[i - 1], road.p[i], road.p[i + 1]];
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (len * len)));
      const px = x0 + dx * t, pz = z0 + dz * t;
      const off = Math.hypot(x - px, z - pz);
      if (off > road.w / 2 + margin) continue;
      // The street whose line passes nearest wins; where two meet (within half a metre), the
      // bigger one, or the smaller one for `prefer: 'smaller'` (stop signs stand on the side street).
      if (best && best.off < off - 0.5) continue;
      if (best && Math.abs(best.off - off) <= 0.5) {
        const order = (rank(road) - rank(best.road)) * (prefer === 'smaller' ? -1 : 1);
        if (order < 0 || (order === 0 && best.off <= off)) continue;
      }
      best = { road, x: px, z: pz, dx: dx / len, dz: dz / len, along: start + len * t, length, off };
    }
    return best;
  }
}

const rank = (road: MapRoad) => ({ major: 3, minor: 2, service: 1, path: 0 })[road.k];

/** Crosswalk paint, across the street the crossing is on. */
export function crosswalkMarkings(crossing: MapCrossing, streets: StreetFinder, corners?: CornerFinder): Marking[] {
  const spot = streets.at(crossing.x, crossing.z, 1.5);
  if (!spot) return [];
  const { road, x, z, dx, dz } = spot;
  if (road.b === 1) return [];
  const bridge = false;
  // (nx, nz) points across the street, to its right.
  const nx = -dz, nz = dx;
  const span = road.w - 0.6;
  // How much further it reaches on a side (-1 left, +1 right), `a` metres along from its middle, where the street widens into a rounded corner.
  const wider = (side: -1 | 1, a: number) => corners?.widening(x + dx * a + nx * side * road.w / 2, z + dz * a + nz * side * road.w / 2, nx * side, nz * side) ?? 0;
  const out: Marking[] = [];
  if (crossing.s === 'l') {
    // Two white lines across the street, 3 m apart.
    for (const a of [-1.5, 1.5]) {
      const cx = x + dx * a, cz = z + dz * a;
      const left = span / 2 + wider(-1, a), right = span / 2 + wider(1, a);
      out.push({ p: [cx - nx * left, cz - nz * left, cx + nx * right, cz + nz * right], w: 0.3, colour: 'white', bridge });
    }
    return out;
  }
  // Bars along the street, 0.6 m wide with 0.6 m between, the crossing 3 m deep.
  const bars = Math.max(1, Math.floor((span + 0.6) / 1.2));
  const first = -((bars - 1) * 1.2) / 2;
  // (More bars on a side that widens, as far as the whole bar is on asphalt.)
  const more = (side: -1 | 1) => Math.floor(Math.min(wider(side, -1.5), wider(side, 1.5)) / 1.2);
  for (let k = -more(-1); k < bars + more(1); k++) {
    const o = first + k * 1.2;
    const cx = x + nx * o, cz = z + nz * o;
    out.push({ p: [cx - dx * 1.5, cz - dz * 1.5, cx + dx * 1.5, cz + dz * 1.5], w: 0.6, colour: 'white', bridge });
  }
  return out;
}

/** Where traffic stops at a stop sign: the street it's on, the middle of the stop line on that street's line, the way into the junction, and the street it meets. */
export interface StopApproach {
  road: MapRoad;
  x: number;
  z: number;
  /** unit direction heading into the junction */
  hx: number;
  hz: number;
  /** the street met at the junction, if one is found */
  across: StreetSpot | null;
}

/** The approach a stop sign mapped at (x, z) guards, or null where none fits (or it's on a bridge). */
export function stopApproach(x: number, z: number, streets: StreetFinder): StopApproach | null {
  const spot = streets.at(x, z, 2, undefined, 'smaller');
  if (!spot) return null;
  const { road, length } = spot;
  if (road.b === 1) return null;
  // The junction is at whichever end of the street the sign is nearer.
  const toEnd = spot.along > length / 2;
  const fromJunction = toEnd ? length - spot.along : spot.along;
  const end = toEnd ? road.p.slice(-2) : road.p.slice(0, 2);
  const across = streets.at(end[0], end[1], 1, road);
  const back = Math.max(fromJunction, (across ? across.road.w / 2 : 3) + 1.5);
  if (back > length * 0.45) return null;
  const at = pointAlong(road.p, toEnd ? length - back : back);
  if (!at) return null;
  return { road, x: at.x, z: at.z, hx: toEnd ? at.dx : -at.dx, hz: toEnd ? at.dz : -at.dz, across };
}

/**
 * The white line where traffic stops at a stop sign: across the lane heading into the junction
 * (the whole street, if it's one way), just short of the street it meets.
 */
export function stopLine(x: number, z: number, streets: StreetFinder, corners?: CornerFinder): Marking | null {
  const approach = stopApproach(x, z, streets);
  if (!approach) return null;
  const { road, hx, hz } = approach;
  // Traffic keeps right, so the lane is on the right.
  const rx = -hz, rz = hx;
  // (Out to the curb, where the street widens into a rounded corner.)
  const wider = (side: -1 | 1) => corners?.widening(approach.x + rx * side * road.w / 2, approach.z + rz * side * road.w / 2, rx * side, rz * side) ?? 0;
  const to = road.w / 2 - 0.3 + wider(1), from = road.o ? -road.w / 2 + 0.3 - wider(-1) : 0.15;
  return { p: [approach.x + rx * from, approach.z + rz * from, approach.x + rx * to, approach.z + rz * to], w: 0.45, colour: 'white', bridge: false };
}

/** The point `distance` metres along a line, and the way the line runs there. */
export function pointAlong(p: FlatPoints, distance: number): { x: number; z: number; dx: number; dz: number } | null {
  let left = distance;
  for (let i = 2; i < p.length; i += 2) {
    const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1];
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    if (left <= len) return { x: p[i - 2] + (dx * left) / len, z: p[i - 1] + (dz * left) / len, dx: dx / len, dz: dz / len };
    left -= len;
  }
  return null;
}

/** Every marking in town. */
export function allMarkings(roads: readonly MapRoad[], crossings: readonly MapCrossing[], stops: readonly number[], corners?: CornerFinder): Marking[] {
  const streets = new StreetFinder(roads);
  const out: Marking[] = [];
  // Lines stop short of the streets they meet and of crosswalks, as in aerial photos (decision 0223).
  const crosswalks = crossings.flatMap((c) => {
    const spot = streets.at(c.x, c.z, 1.5);
    return spot && spot.road.b !== 1 ? [{ x: spot.x, z: spot.z, dx: spot.dx, dz: spot.dz, w: spot.road.w }] : [];
  });
  const junctions = new JunctionPaint(roads, crosswalks);
  for (const road of roads) {
    for (const m of laneMarkings(road)) {
      // (A bridge is drawn as one straight slope from end to end, so its lines stay whole.)
      if (m.bridge) out.push(m);
      else {
        // (A line along the edge stops where the edge starts to curve away at a rounded corner.)
        const { inset } = m, curving = corners && inset !== undefined ? (x: number, z: number) => !!corners.at(x, z, 0, inset + 0.1) : undefined;
        for (const p of junctions.pieces(m.p, road, curving)) out.push({ ...m, p });
      }
    }
  }
  for (const crossing of crossings) out.push(...crosswalkMarkings(crossing, streets, corners));
  for (let i = 0; i + 1 < stops.length; i += 2) {
    const line = stopLine(stops[i], stops[i + 1], streets, corners);
    if (line) out.push(line);
  }
  return out;
}
