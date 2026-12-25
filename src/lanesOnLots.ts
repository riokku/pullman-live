import type { FlatPoints, MapArea, MapRoad } from './data';
import { distanceToSegment, stretchGrid } from './lines';
import { ringGrid } from './lotCurbs';
import { laneShapes } from './lotLanes';
import { insideRing, lotSurface } from './parkingLots';

/**
 * The service lanes across the shops', offices' and campus's lots, laid as part of the lot. In the
 * photos a lot and the lanes through it are one sheet of asphalt; drawn as roads, the lanes showed as
 * pale planks lying on it. See docs/decisions/0261-lots-and-leftovers.md. (`lotLanes.ts` does the same
 * for the lots traced between houses.)
 */
export interface LanesOnLots {
  /** Outlines of the paving that takes the lanes' place, to lay with the lots. */
  paving: number[][];
  /** What's left to draw as a road, for each lane that crosses a lot. */
  left: ReadonlyMap<MapRoad, number[][]>;
  /** Whether a point is on a stretch laid as part of a lot. */
  covers: (x: number, z: number) => boolean;
}

/** What a stretch of lane lies on: asphalt it can join, a lot of concrete or gravel, or no lot. */
type Under = 'asphalt' | 'other' | 'none';
interface Stretch { on: Under; p: number[]; long: number }

/** A stretch off the lots shorter than this, between two of them or out to the street, is the same asphalt (metres). */
const SHORT_LINK = 20;
/** Two lanes meet if their ends are this close (metres). */
const MEETS = 0.5;

/** A lane cut wherever it comes onto or off a lot, looked at every metre. */
function stretches({ p, w }: MapRoad, under: (x: number, z: number) => Under): Stretch[] {
  const found: Stretch[] = [];
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = p.slice(i, i + 4), length = Math.hypot(bx - ax, bz - az), steps = Math.ceil(length);
    // To each side, most of the way out to the lane's edge: a lane along the edge of a lot belongs to it too.
    const ox = (-(bz - az) / length) * w * 0.4, oz = ((bx - ax) / length) * w * 0.4;
    for (let s = 0; s < steps; s++) {
      const at = (f: number): [number, number] => [ax + ((bx - ax) * f) / steps, az + ((bz - az) * f) / steps];
      const [x, z] = at(s + 0.5), middle = under(x, z);
      const on = middle === 'none' && [1, -1].some((side) => under(x + ox * side, z + oz * side) === 'asphalt') ? 'asphalt' : middle;
      let last = found[found.length - 1];
      if (last?.on !== on) found.push(last = { on, p: at(s), long: 0 });
      // Along a straight piece only its end moves on, so it stays one piece.
      else if (s > 0) last.p.splice(-2);
      last.p.push(...at(s + 1));
      last.long += length / steps;
    }
  }
  return found;
}

/** Joins stretches next to each other that lie on the same thing. */
function joined(all: readonly Stretch[]): Stretch[] {
  const out: Stretch[] = [];
  for (const s of all) {
    const last = out[out.length - 1];
    if (last?.on === s.on) { last.p.push(...s.p.slice(2)); last.long += s.long; } else out.push({ ...s, p: [...s.p] });
  }
  return out;
}

export function lanesOnLots(roads: readonly MapRoad[], areas: readonly MapArea[]): LanesOnLots {
  const lots = areas.filter((a) => a.k === 'parking' && a.p.length >= 8);
  const asphalt = ringGrid(lots.filter((a) => lotSurface(a) === 'asphalt').map((a) => a.p));
  // Laid over the asphalt, so where they overlap it's these that show.
  const others = ringGrid(lots.filter((a) => lotSurface(a) !== 'asphalt').map((a) => a.p));
  const under = (x: number, z: number): Under =>
    others.at(x, z).some((ring) => insideRing(x, z, ring)) ? 'other' : asphalt.at(x, z).some((ring) => insideRing(x, z, ring)) ? 'asphalt' : 'none';

  const lanes = roads.filter((r) => r.k === 'service' && r.b !== 1).map((road) => ({ road, parts: stretches(road, under) }));
  for (const { parts } of lanes) if (parts.some((s) => s.on === 'asphalt')) for (const s of parts) if (s.on === 'none' && s.long < SHORT_LINK) s.on = 'asphalt';
  // A short lane of its own that carries on from one ending on a lot, such as the way in off the street.
  const ends = lanes.flatMap(({ parts }) => [parts[0]?.on === 'asphalt' ? parts[0].p.slice(0, 2) : [], parts.at(-1)?.on === 'asphalt' ? parts.at(-1)!.p.slice(-2) : []]).filter((e) => e.length);
  const meets = (x: number, z: number) => ends.some(([ex, ez]) => Math.hypot(ex - x, ez - z) < MEETS);
  for (const { road: { p }, parts } of lanes) {
    if (parts.length === 1 && parts[0].on === 'none' && parts[0].long < SHORT_LINK && (meets(p[0], p[1]) || meets(p[p.length - 2], p[p.length - 1]))) parts[0].on = 'asphalt';
  }

  const laid: { p: FlatPoints; w: number }[] = [], left = new Map<MapRoad, number[][]>();
  for (const { road, parts } of lanes) {
    if (!parts.some((s) => s.on === 'asphalt')) continue;
    // What lies on concrete, gravel or grass is still drawn as a road, in one piece.
    const whole = joined(parts.map((s) => (s.on === 'other' ? { ...s, on: 'none' } : s)));
    left.set(road, whole.filter((s) => s.on === 'none').map((s) => s.p));
    for (const s of whole) if (s.on === 'asphalt') laid.push({ p: s.p, w: road.w });
  }
  const near = stretchGrid(laid.map(({ p, w }, owner) => ({ p, half: w / 2, owner })));
  return {
    paving: laid.flatMap(({ p, w }) => laneShapes(p, w).map((s) => [...s.p, s.p[0], s.p[1]])),
    left,
    covers: (x, z) => near.at(x, z).some((s) => distanceToSegment(x, z, s.x0, s.z0, s.x1, s.z1) < s.half),
  };
}

/**
 * A walk's line without the parts under the lanes: in the photos it stops at a lane's edge and goes on
 * across it. Each new end is pulled back by `trim` metres, for walks that are drawn on past their ends.
 */
export function walkOffLanes(line: FlatPoints, covers: LanesOnLots['covers'], trim = 0): number[][] {
  const pieces: { p: number[]; cutStart: boolean; cutEnd: boolean }[] = [];
  let piece: number[] = [], wasOn = false, cut = false;
  const finish = (cutEnd: boolean) => { if (piece.length) pieces.push({ p: piece, cutStart: wasOn, cutEnd }); piece = []; };
  for (let i = 0; i + 3 < line.length; i += 2) {
    const [ax, az, bx, bz] = line.slice(i, i + 4), steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) * LOOKS));
    for (let s = i ? 1 : 0; s <= steps; s++) {
      const x = ax + ((bx - ax) * s) / steps, z = az + ((bz - az) * s) / steps;
      if (covers(x, z)) { finish(true); wasOn = cut = true; } else piece.push(x, z);
    }
  }
  finish(false);
  if (!cut) return [Array.from(line)];
  // Its points are so close together that whole ones can be left off.
  const off = Math.ceil(trim * LOOKS) * 2;
  return pieces.map(({ p, cutStart, cutEnd }) => p.slice(cutStart ? off : 0, p.length - (cutEnd ? off : 0))).filter((p) => p.length >= 4);
}

/** A walk is looked at this many times a metre. */
const LOOKS = 4;
