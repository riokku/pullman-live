import { type Driveway, DRIVEWAY_WIDTH } from './driveways';
import type { FlatPoints, MapRoad } from './data';
import { stretchGrid } from './lines';
import { insideRing } from './parkingLots';
import type { Paving } from './parkSurfaces';
import type { RealYards } from './realYards';
import type { Bulb } from './turningCircles';

/**
 * One asphalt for each traced lot. A lot between houses, a service lane the map runs across it and an
 * asphalt driveway off it are all one surface in the photos, but were drawn three ways: the lane
 * showed as a pale plank lying on the lot. Here the lanes and driveways that run on a traced asphalt
 * lot are picked out and laid as part of it. See docs/decisions/0256-yard-polish.md.
 */

/** A service lane belongs to a lot if at least this share of it runs over traced asphalt. */
const LANE_SHARE = 0.3;

/** The share of a lane `w` wide that runs over any of these outlines, or along the edge of one, looked at every metre. */
function shareOn(p: FlatPoints, w: number, lots: readonly FlatPoints[]): number {
  let on = 0, all = 0;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const length = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), steps = Math.max(1, Math.ceil(length));
    if (!length) continue;
    // To each side, most of the way out to the lane's edge.
    const ox = (-(p[i + 3] - p[i + 1]) / length) * w * 0.4, oz = ((p[i + 2] - p[i]) / length) * w * 0.4;
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps, x = p[i] + (p[i + 2] - p[i]) * t, z = p[i + 1] + (p[i + 3] - p[i + 1]) * t;
      all += length / steps;
      if (lots.some((ring) => [0, 1, -1].some((side) => insideRing(x + ox * side, z + oz * side, ring)))) on += length / steps;
    }
  }
  return all ? on / all : 0;
}

/** Outlines of the traced asphalt near a line. */
function lotsNear(p: FlatPoints, w: number, lots: readonly { p: FlatPoints; box: number[] }[]): FlatPoints[] {
  const [minX, minZ, maxX, maxZ] = boxOf(p);
  return lots.filter(({ box }) => box[0] < maxX + w && box[2] > minX - w && box[1] < maxZ + w && box[3] > minZ - w).map((l) => l.p);
}

function boxOf(p: FlatPoints): number[] {
  const xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2 === 1);
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
}

/** The service lanes and asphalt driveways that run on a traced asphalt lot, and so are laid as part of it. */
export interface LotLanes { roads: ReadonlySet<MapRoad>; driveways: ReadonlySet<Driveway> }

const lineOf = (d: Driveway): FlatPoints => d.line ?? [d.x0, d.z0, d.x1, d.z1];

export function lotLanes(yards: readonly RealYards[], roads: readonly MapRoad[], driveways: readonly Driveway[]): LotLanes {
  const lots = yards.flatMap((y) => y.ground).filter((g) => g.s === 'asphalt').map(({ p }) => ({ p, box: boxOf(p) }));
  const share = (p: FlatPoints, w: number) => shareOn(p, w, lotsNear(p, w, lots));
  return {
    roads: new Set(roads.filter((r) => r.k === 'service' && r.b !== 1 && share(r.p, r.w) >= LANE_SHARE)),
    driveways: new Set(driveways.filter((d) => d.surface === 'asphalt' && share(lineOf(d), d.width ?? DRIVEWAY_WIDTH) > 0)),
  };
}

/** A line of paving `w` wide: a straight piece for each stretch, and a round one to fill each bend. */
export function laneShapes(p: FlatPoints, w: number): Paving[] {
  const shapes: Paving[] = [], half = w / 2;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = p.slice(i, i + 4), length = Math.hypot(bx - ax, bz - az);
    if (length < 0.01) continue;
    const nx = (-(bz - az) / length) * half, nz = ((bx - ax) / length) * half;
    shapes.push({ p: [ax - nx, az - nz, bx - nx, bz - nz, bx + nx, bz + nz, ax + nx, az + nz], s: 'driveAsphalt' });
    if (i > 0) shapes.push({ p: Array.from({ length: 12 }, (_, k) => (k * Math.PI) / 6).flatMap((a) => [ax + Math.cos(a) * half, az + Math.sin(a) * half]), s: 'driveAsphalt' });
  }
  return shapes;
}

/** The paving that makes the lanes and driveways part of their lots. */
export function lanePaving({ roads, driveways }: LotLanes): Paving[] {
  return [...[...roads].flatMap((r) => laneShapes(r.p, r.w)), ...[...driveways].flatMap((d) => laneShapes(lineOf(d), d.width ?? DRIVEWAY_WIDTH))];
}

/** A lot's edge this near the street (metres), no longer than this and running along it within about 25° is where cars drive in. */
const MOUTH_GAP = 3.7, MOUTH_WIDTH = 12, MOUTH_ALONG = 0.9;

/**
 * The traced asphalt lots, each carried on to the curb where it opens onto the street. The map draws
 * its streets a little narrower than many really are, as with the driveways (`toCurb`).
 */
export function lotMouths(yards: readonly RealYards[], roads: readonly MapRoad[], bulbs: readonly Pick<Bulb, 'x' | 'z' | 'r'>[]): Paving[] {
  const streets = stretchGrid(roads.flatMap((r, owner) => (r.k === 'minor' || r.k === 'major' ? [{ p: r.p, half: r.w / 2 + MOUTH_GAP, owner }] : [])));
  /** How far (x, z) is from the nearest street's edge, and which way that is. */
  const toStreet = (x: number, z: number): { gap: number; ux: number; uz: number } | null => {
    let best: { gap: number; ux: number; uz: number } | null = null;
    const offer = (cx: number, cz: number, half: number) => {
      const away = Math.hypot(cx - x, cz - z), gap = away - half;
      if (gap < MOUTH_GAP && away > 0.01 && (!best || gap < best.gap)) best = { gap, ux: (cx - x) / away, uz: (cz - z) / away };
    };
    for (const s of streets.at(x, z)) {
      const dx = s.x1 - s.x0, dz = s.z1 - s.z0, t = Math.max(0, Math.min(1, ((x - s.x0) * dx + (z - s.z0) * dz) / (dx * dx + dz * dz || 1)));
      offer(s.x0 + dx * t, s.z0 + dz * t, s.half - MOUTH_GAP);
    }
    for (const b of bulbs) offer(b.x, b.z, b.r);
    return best;
  };
  const mouths: Paving[] = [];
  for (const { p, s } of yards.flatMap((y) => y.ground)) {
    if (s !== 'asphalt') continue;
    for (let i = 0; i + 1 < p.length; i += 2) {
      const [ax, az, bx, bz] = [p[i], p[i + 1], p[(i + 2) % p.length], p[(i + 3) % p.length]], length = Math.hypot(bx - ax, bz - az);
      if (length < 1.5 || length > MOUTH_WIDTH) continue;
      const a = toStreet(ax, az), b = toStreet(bx, bz);
      if (!a || !b || Math.max(a.gap, b.gap) < 0.1) continue;
      const alongside = ({ ux, uz }: { ux: number; uz: number }) => Math.abs((ux * (bz - az) - uz * (bx - ax)) / length);
      if (Math.min(alongside(a), alongside(b)) < MOUTH_ALONG) continue;
      const [ga, gb] = [Math.max(0, a.gap), Math.max(0, b.gap)];
      mouths.push({ p: [ax, az, bx, bz, bx + b.ux * gb, bz + b.uz * gb, ax + a.ux * ga, az + a.uz * ga], s: 'driveAsphalt' });
    }
  }
  return mouths;
}
