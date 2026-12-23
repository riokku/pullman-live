import type { MapRoad } from './data';
import { SpatialGrid } from './lines';

/**
 * Where a street's lines stop: short of each street it meets, and either side of a crosswalk
 * (decision 0223). At a T only the lines on the side street's own side stop, along with the centre
 * line: the far edge line runs on past.
 */

/** How far short of the other street's edge the paint stops (metres). */
const SHORT_OF_STREET = 1;
/** How far either side of a crosswalk's middle: half its 3 m, and a gap. */
const EITHER_SIDE = 2.7;
/** How far past the end of its line a side street still stops the paint: enough for both halves of a double centre line. */
const PAST_END = 0.5;
/** Paint is looked at every so often along its line, and pieces shorter than this are left out (metres). */
const STEP = 1, SHORTEST = 0.6;
/** A piece shorter than this with bare road at both ends, as between a crosswalk and the junction, is left out too (metres). */
const STRANDED = 6;
/** Two ends run on into each other if they bend by less than this (the cosine of 60°). */
const RUNS_ON = 0.5;

/** A patch of street no other street's lines cross: a straight strip, `reach` to each side, from `from` to `to` along it. */
interface Strip { road: MapRoad | null; x: number; z: number; dx: number; dz: number; from: number; to: number; reach: number }

export class JunctionPaint {
  private readonly grid = new SpatialGrid<Strip>(20);
  private readonly runsOn: Map<MapRoad, Set<MapRoad>>;

  /** `crosswalks` are the painted crossings' middles, with the direction and width of the street each is on. */
  constructor(roads: readonly MapRoad[], crosswalks: readonly { x: number; z: number; dx: number; dz: number; w: number }[]) {
    const streets = roads.filter((r) => (r.k === 'major' || r.k === 'minor') && r.b !== 1);
    this.runsOn = pairedEnds(streets);
    for (const road of streets) {
      const { p } = road;
      for (let i = 2; i < p.length; i += 2) {
        const len = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
        if (len < 0.1) continue;
        this.lay({ road, x: p[i - 2], z: p[i - 1], dx: (p[i] - p[i - 2]) / len, dz: (p[i + 1] - p[i - 1]) / len, from: -PAST_END, to: len + PAST_END, reach: road.w / 2 + SHORT_OF_STREET });
      }
    }
    for (const c of crosswalks) this.lay({ road: null, x: c.x, z: c.z, dx: c.dx, dz: c.dz, from: -EITHER_SIDE, to: EITHER_SIDE, reach: c.w / 2 });
  }

  private lay(s: Strip): void {
    const xs = [s.from, s.to].map((a) => s.x + s.dx * a), zs = [s.from, s.to].map((a) => s.z + s.dz * a);
    this.grid.add(Math.min(...xs) - s.reach, Math.min(...zs) - s.reach, Math.max(...xs) + s.reach, Math.max(...zs) + s.reach, s);
  }

  /** Whether one of `road`'s lines has no paint at a spot. */
  bare(x: number, z: number, road: MapRoad): boolean {
    for (const s of this.grid.at(x, z)) {
      if (s.road === road || (s.road && this.runsOn.get(road)?.has(s.road))) continue;
      const ox = x - s.x, oz = z - s.z, along = ox * s.dx + oz * s.dz;
      if (along >= s.from && along <= s.to && Math.abs(ox * s.dz - oz * s.dx) <= s.reach) return true;
    }
    return false;
  }

  /** The painted pieces of one of `road`'s lines, bare wherever `alsoBare` says too. */
  pieces(line: readonly number[], road: MapRoad, alsoBare: (x: number, z: number) => boolean = () => false): number[][] {
    const out: number[][] = [];
    let piece: number[] = [], long = 0, afterGap = false;
    const end = (atGap: boolean) => {
      if (piece.length >= 4 && long >= (afterGap && atGap ? STRANDED : SHORTEST)) out.push(piece);
      piece = [];
      long = 0;
      afterGap = true;
    };
    const visit = (x: number, z: number, corner: boolean) => {
      if (this.bare(x, z, road) || alsoBare(x, z)) return end(true);
      const n = piece.length;
      if (n) long += Math.hypot(x - tail[0], z - tail[1]);
      // Only the line's own corners and the two ends of a piece are kept.
      if (n >= 4 && !tailIsCorner) piece.splice(n - 2, 2);
      piece.push(x, z);
      tail = [x, z];
      tailIsCorner = corner || n === 0;
    };
    let tail: [number, number] = [0, 0], tailIsCorner = true;
    visit(line[0], line[1], true);
    for (let i = 2; i < line.length; i += 2) {
      const [x0, z0, x1, z1] = [line[i - 2], line[i - 1], line[i], line[i + 1]];
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / STEP));
      for (let s = 1; s <= steps; s++) visit(x0 + ((x1 - x0) * s) / steps, z0 + ((z1 - z0) * s) / steps, s === steps);
    }
    end(false);
    return out;
  }
}

/** The streets each street runs on into: at each place streets' ends meet, the pairs that go most nearly straight on. */
function pairedEnds(roads: readonly MapRoad[]): Map<MapRoad, Set<MapRoad>> {
  const meeting = new Map<string, { road: MapRoad; dx: number; dz: number }[]>();
  for (const road of roads) {
    const { p } = road, n = p.length;
    for (const last of [false, true]) {
      // (To the nearest half metre: `joinStreets` turns some ends by a hair. The way out is taken a little back from the end for the same reason.)
      const x = p[last ? n - 2 : 0], z = p[last ? n - 1 : 1];
      let bx = x, bz = z;
      for (let i = last ? n - 4 : 2; i >= 0 && i < n && Math.hypot(x - bx, z - bz) < 1; i += last ? -2 : 2) { bx = p[i]; bz = p[i + 1]; }
      const len = Math.hypot(x - bx, z - bz);
      if (len < 0.01) continue;
      const key = `${Math.round(x * 2)},${Math.round(z * 2)}`;
      (meeting.get(key) ?? meeting.set(key, []).get(key)!).push({ road, dx: (x - bx) / len, dz: (z - bz) / len });
    }
  }
  const out = new Map<MapRoad, Set<MapRoad>>();
  const pair = (a: MapRoad, b: MapRoad) => (out.get(a) ?? out.set(a, new Set()).get(a)!).add(b);
  for (const ends of meeting.values()) {
    const pairs = ends.flatMap((a, i) => ends.slice(i + 1).map((b) => ({ a, b, on: -(a.dx * b.dx + a.dz * b.dz) }))).filter((q) => q.on > RUNS_ON && q.a.road !== q.b.road).sort((q, r) => r.on - q.on);
    const taken = new Set<unknown>();
    for (const { a, b } of pairs) {
      if (taken.has(a) || taken.has(b)) continue;
      taken.add(a).add(b);
      pair(a.road, b.road);
      pair(b.road, a.road);
    }
  }
  return out;
}

