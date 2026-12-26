import * as THREE from 'three';
import type { FlatPoints, MapArea, MapBarrier, MapData, MapRoad } from './data';
import { type BedPlant, buildBedGrass } from './lotBeds';
import { distanceToSegment } from './lines';
import { insideRing } from './parkingLots';
import { type Bed, buildParkFlowers, type Hedge, hedgeGeometry, leafyFinish, plantParkBed, type ShrubMound, shrubMounds } from './parkPlanting';
import { type Basin, basinGeometry, basinWater, buildPaving, type LowWall, type Paving, wallGeometry } from './parkSurfaces';
import { buildThings, reachOf, type Thing } from './parkThings';
import type { PlayPiece } from './playgrounds';
import type { Season } from './seasons';
import type { Terrain } from './terrain';

/**
 * The town's parks as current photos show them (decision 0217): what OpenStreetMap leaves out or
 * has wrong, one file for each park in `src/parks/`. Traced by eye over aerial photos and checked
 * against photos taken on the ground (both looked at, never copied). A park first puts the map's
 * own data right, before anything is built from it: walks, ponds, playgrounds and outlines that
 * aren't there. Then it adds what the map has no word for: paving, flower beds, clipped hedges,
 * low walls, basins, and its own structures, such as Reaney Park's bandstand.
 */
export interface Park {
  /** The park, for people reading. */
  name: string;
  /** What to take off the map: buildings (built here instead) by a spot inside them, areas by kind and a spot inside, playgrounds by a spot inside, walks and streams by a spot along them. */
  without?: { buildings?: Spot[]; areas?: { k: MapArea['k']; at: Spot }[]; walks?: Spot[]; streams?: Spot[]; playgrounds?: Spot[] };
  /** Walks whose surface (or width) the map has wrong, found by a spot along them that no other walk runs through. */
  resurfaced?: { at: Spot; s: NonNullable<MapRoad['s']>; w?: number }[];
  /** Ball fields and courts, by a spot in each, whose lines are laid out here instead: the map's own shape is left as plain grass. */
  regrassed?: Spot[];
  /** Parking lots, by a spot in each, that have been paved with asphalt since they were mapped. */
  paved?: Spot[];
  /** Walks the map leaves out. */
  walks?: Pick<MapRoad, 'p' | 'w' | 's' | 'st'>[];
  /** Ponds the map leaves out. */
  ponds?: FlatPoints[];
  /** Ponds, by a spot in each, whose shore is made level so the water fills it from bank to bank. */
  levelled?: Spot[];
  /** Floors that lie level in the ground, such as a skate park's: made level inside this outline. */
  flat?: FlatPoints[];
  /** Where what the survey took for bushes is something else (reeds, a shade sail), so none are planted. */
  bushless?: FlatPoints[];
  /** Playgrounds (by a spot inside) whose real equipment is known, in place of the made-up set; and their true outline, if the map's is off (or `fresh`: it has none there). */
  playgrounds?: { at: Spot; p?: FlatPoints; fresh?: true; pieces: Omit<PlayPiece, 'colour'>[] }[];
  fences?: MapBarrier[];
  /** Paving and soil under the walks, and over them. Later ones cover earlier ones. */
  under?: Paving[];
  over?: Paving[];
  beds?: Bed[];
  hedges?: Hedge[];
  shrubs?: ShrubMound[];
  grasses?: BedPlant[];
  walls?: LowWall[];
  basins?: Basin[];
  things?: Thing[];
}

export type Spot = [number, number];

const files = import.meta.glob<{ park: Park }>('./parks/*.ts', { eager: true });

/** Every park put right, from `src/parks/`. */
export const PARKS: readonly Park[] = Object.keys(files).sort().map((f) => files[f].park);

const closed = (p: FlatPoints): FlatPoints => (p[0] === p[p.length - 2] && p[1] === p[p.length - 1] ? p : [...p, p[0], p[1]]);

/** Whether a line runs through a spot (within half a metre). */
const runsThrough = (p: FlatPoints, [x, z]: Spot) => toOutline(x, z, p) < 0.5;

/** Puts the map's data right for the parks. Run it before anything else reads the map. */
export function fixParks(map: MapData, parks: readonly Park[] = PARKS): void {
  for (const park of parks) {
    const { buildings = [], areas = [], walks = [], streams = [], playgrounds = [] } = park.without ?? {};
    const isPath = (r: MapRoad) => r.k === 'path';
    map.buildings = map.buildings.filter((b) => !buildings.some(([x, z]) => insideRing(x, z, b.p)));
    map.areas = map.areas.filter((a) => !areas.some(({ k, at }) => a.k === k && insideRing(at[0], at[1], a.p)));
    map.roads = map.roads.filter((r) => !isPath(r) || !walks.some((at) => runsThrough(r.p, at)));
    map.waterways = map.waterways.filter((w) => !streams.some((at) => runsThrough(w.p, at)));
    if (playgrounds.length) map.playgrounds = map.playgrounds?.filter((p) => !playgrounds.some(([x, z]) => insideRing(x, z, p)));
    for (const area of map.areas) if (area.k === 'parking' && park.paved?.some(([x, z]) => insideRing(x, z, area.p))) delete area.m;
    for (const { at, s, w } of park.resurfaced ?? []) {
      for (const road of map.roads) if (isPath(road) && runsThrough(road.p, at)) Object.assign(road, { s }, w && { w });
    }
    for (const area of map.areas) if (area.k === 'pitch' && park.regrassed?.some(([x, z]) => insideRing(x, z, area.p))) area.s = 'grass';
    for (const walk of park.walks ?? []) map.roads.push({ k: 'path', ...walk });
    for (const p of park.ponds ?? []) map.areas.push({ k: 'water', p: closed(p) });
    for (const { at, p, fresh } of park.playgrounds ?? []) {
      if (!p) continue;
      if (fresh) (map.playgrounds ??= []).push(closed(p));
      const same = (o: FlatPoints) => insideRing(at[0], at[1], o);
      map.playgrounds = (map.playgrounds ?? []).map((o) => (same(o) ? closed(p) : o));
    }
    (map.barriers ??= []).push(...(park.fences ?? []));
  }
}

/** How far past a pond's shore the ground is made level: a grid square's diagonal, so no slope of the coarse ground cuts through the water. */
const shoreMargin = (terrain: Pick<Terrain, 'step'>) => terrain.step * 1.42;

/** A pond whose shore rises and falls more than this (metres, from near its lowest point to well up its shore) lies on a slope the map drew too wide: its ground is left alone. */
const UNEVEN_SHORE = 1.5;

/** Makes the ground level under the ponds, at the height of their shores, and under the parks' level floors. Run it before anything is placed on the ground. */
export function levelPonds(map: Pick<MapData, 'areas'>, terrain: Terrain, parks: readonly Park[] = PARKS): void {
  const water = map.areas.filter((a) => a.k === 'water').map((a) => a.p);
  const inParks = parks.flatMap((p) => p.levelled ?? []).map(([x, z]) => water.find((p) => insideRing(x, z, p)));
  const ponds = [...water.filter((p) => !inParks.includes(p) && isEven(p, terrain)), ...inParks];
  const shores = new Map(ponds.map((p) => [p, p && shoreHeights(p, terrain)]));
  for (const [k, p] of [ponds, parks.flatMap((park) => park.flat ?? [])].flatMap((all, kind) => all.map((ring) => [kind, ring] as const))) {
    if (!p) continue;
    const xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2 === 1), margin = shoreMargin(terrain);
    const shore = shores.get(p) ?? shoreHeights(p, terrain), level = shore[Math.floor(shore.length * (k ? 0.5 : 0.3))];
    terrain.levelTo(Math.min(...xs) - margin, Math.min(...zs) - margin, Math.max(...xs) + margin, Math.max(...zs) + margin,
      (gx, gz) => {
        if (insideRing(gx, gz, p)) return level;
        const off = toOutline(gx, gz, p);
        // Between two ponds, the ground goes with the nearer one.
        return off < margin && !water.some((o) => o !== p && (insideRing(gx, gz, o) || toOutline(gx, gz, o) < off)) ? level : null;
      });
  }
}

/** The ground's heights at an outline's corners, lowest first. */
function shoreHeights(p: FlatPoints, terrain: Pick<Terrain, 'heightAt'>): number[] {
  return p.filter((_, i) => i % 2 === 0).map((x, i) => terrain.heightAt(x, p[i * 2 + 1])).sort((a, b) => a - b);
}

function isEven(pond: FlatPoints, terrain: Pick<Terrain, 'heightAt'>): boolean {
  const shore = shoreHeights(pond, terrain);
  return shore[Math.floor(shore.length * 0.75)] - shore[Math.floor(shore.length * 0.1)] < UNEVEN_SHORE;
}

function toOutline(x: number, z: number, p: FlatPoints): number {
  let near = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) near = Math.min(near, distanceToSegment(x, z, p[i], p[i + 1], p[i + 2], p[i + 3]));
  return near;
}

/** The playgrounds' equipment with the parks' real pieces in place of the made-up ones. */
export function realPieces(pieces: readonly PlayPiece[], playgrounds: readonly FlatPoints[], parks: readonly Park[] = PARKS): PlayPiece[] {
  const known = parks.flatMap((p) => p.playgrounds ?? []);
  const outlines = playgrounds.filter((o) => known.some(({ at }) => insideRing(at[0], at[1], o)));
  return [
    ...pieces.filter((p) => !outlines.some((o) => insideRing(p.x, p.z, o))),
    ...known.flatMap(({ pieces: real }) => real.map((p, i) => ({ ...p, colour: i % 4 }))),
  ];
}

/** Whether a bush the survey found there still has room: it's not on a park's paving, in its beds or basins, or in a structure (which the survey takes for a bush). */
export function clearOfParks(parks: readonly Park[] = PARKS): (x: number, z: number, r: number) => boolean {
  const boxed = parks.map((park) => {
    const rings = [...(park.over ?? []), ...(park.under ?? []), ...(park.beds ?? []), ...(park.basins ?? [])].map((a) => a.p).concat(park.ponds ?? [], park.bushless ?? []);
    // (The survey takes long fences for rows of bushes, too.)
    const lines = [...(park.hedges ?? []).map((h) => ({ p: h.p, half: h.w / 2 })), ...(park.fences ?? []).map((f) => ({ p: f.p, half: 1 }))], circles = [...(park.things ?? []).map((t) => ({ x: t.x, z: t.z, r: reachOf(t) })), ...(park.shrubs ?? [])];
    const all = [...rings.flat(), ...lines.flatMap((l) => l.p), ...circles.flatMap((c) => [c.x, c.z])];
    const xs = all.filter((_, i) => i % 2 === 0), zs = all.filter((_, i) => i % 2 === 1);
    return { rings, lines, circles, x0: Math.min(...xs) - 5, x1: Math.max(...xs) + 5, z0: Math.min(...zs) - 5, z1: Math.max(...zs) + 5 };
  });
  return (x, z, r) => boxed.every((b) => x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1 || (
    !b.rings.some((ring) => insideRing(x, z, ring))
    && !b.lines.some((l) => toOutline(x, z, l.p) < l.half + r)
    && !b.circles.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r)));
}

/** The box round everything of a park's that a trunk could be in the way of, worked out once. */
const trunkBoxes = new WeakMap<Park, { x0: number; x1: number; z0: number; z1: number }>();
function nearPark(x: number, z: number, park: Park): boolean {
  let box = trunkBoxes.get(park);
  if (!box) {
    const points = [...(park.basins ?? []).map((b) => b.p), ...(park.ponds ?? []), ...(park.things ?? []).flatMap((t) => (t.ring ? [t.ring] : []))].flat();
    const round = (park.things ?? []).filter((t) => !t.ring).map((t) => ({ x: t.x, z: t.z, r: reachOf(t) + 0.3 }));
    const xs = [...points.filter((_, i) => i % 2 === 0), ...round.flatMap((c) => [c.x - c.r, c.x + c.r])], zs = [...points.filter((_, i) => i % 2 === 1), ...round.flatMap((c) => [c.z - c.r, c.z + c.r])];
    box = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
    trunkBoxes.set(park, box);
  }
  return x >= box.x0 && x <= box.x1 && z >= box.z0 && z <= box.z1;
}

/** Whether a tree's trunk stands clear of the parks' ponds, buildings and structures (the survey took some of them for trees). */
export function trunkClearOfParks(x: number, z: number, parks: readonly Park[] = PARKS): boolean {
  return parks.every((park) => !nearPark(x, z, park) || ![...(park.basins ?? []).map((b) => b.p), ...(park.ponds ?? [])].some((p) => insideRing(x, z, p))
    && !(park.things ?? []).some((t) => (t.ring ? insideRing(x, z, t.ring) : reachOf(t) >= 1 && Math.hypot(t.x - x, t.z - z) < reachOf(t) + 0.3)));
}

/** What the car bumps into in drive mode: the parks' structures, walls, hedges and basins. */
export function parkCircles(parks: readonly Park[] = PARKS): { x: number; z: number; r: number }[] {
  const along = (p: FlatPoints, r: number) => {
    const out: { x: number; z: number; r: number }[] = [];
    for (let i = 0; i + 3 < p.length; i += 2) {
      const steps = Math.max(1, Math.ceil(Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) / 1.2));
      for (let s = 0; s <= steps; s++) out.push({ x: p[i] + ((p[i + 2] - p[i]) * s) / steps, z: p[i + 1] + ((p[i + 3] - p[i + 1]) * s) / steps, r });
    }
    return out;
  };
  return parks.flatMap((park) => [
    ...(park.things ?? []).flatMap((t) => (t.ring ? along(closed(t.ring), 0.6) : [])),
    ...(park.things ?? []).filter((t) => reachOf(t) > 0).map((t) => ({ x: t.x, z: t.z, r: reachOf(t) })),
    ...(park.walls ?? []).flatMap((w) => along(w.p, w.w / 2 + 0.1)),
    ...(park.hedges ?? []).flatMap((h) => along(h.p, h.w / 2)),
    ...(park.basins ?? []).flatMap((b) => along(closed(b.p), 0.4)),
    ...(park.shrubs ?? []).map(({ x, z, r }) => ({ x, z, r: r * 0.8 })),
  ]);
}

/** The ball fields' floodlights: where each one's lamps are (`up` metres above its foot), and the middle of the patch of field it lights. */
export function parkFloodlights(parks: readonly Park[] = PARKS): { x: number; z: number; up: number; field: { x: number; z: number } }[] {
  return parks.flatMap((p) => p.things ?? []).filter((t) => t.kind === 'fieldLight').map(({ x, z, heading = 0, h = 17 }) => {
    const out = (metres: number) => ({ x: x + Math.sin(heading) * metres, z: z + Math.cos(heading) * metres });
    return { ...out(0.6), up: h - 0.4, field: out(24) };
  });
}

export interface BuiltParks {
  /** Laid on the ground, so no grass grows through it. */
  laid: THREE.Group;
  /** Standing on it. */
  standing: THREE.Group;
  setSeason: (season: Season, snow: boolean) => void;
}

/** Everything these parks add. `plants` (0 to 1) is how many of the flowers are drawn, for slower devices. */
export function buildParks(map: Pick<MapData, 'roads'>, terrain: Terrain, trunks: readonly { x: number; z: number }[], plants = 1, parks: readonly Park[] = PARKS): BuiltParks {
  const groundAt = (x: number, z: number) => terrain.heightAt(x, z);
  const laid = new THREE.Group(), standing = new THREE.Group();
  laid.name = 'park-paving';
  standing.name = 'parks';
  const soil = (park: Park, over: boolean): Paving[] => (park.beds ?? []).filter((b) => b.soil !== false && !!b.over === over).map((b) => ({ p: b.p, s: 'earth' }));
  laid.add(buildPaving(parks.flatMap((p) => [...(p.under ?? []), ...soil(p, false)]), terrain, false));
  laid.add(buildPaving(parks.flatMap((p) => [...(p.over ?? []), ...soil(p, true)]), terrain, true));
  const walls = wallGeometry(parks.flatMap((p) => p.walls ?? []), groundAt), basins = parks.flatMap((p) => p.basins ?? []);
  standing.add(walls, basinGeometry(basins, groundAt), basinWater(basins, groundAt));

  const green = new THREE.MeshLambertMaterial({ vertexColors: true });
  leafyFinish(green);
  standing.add(new THREE.Mesh(hedgeGeometry(parks.flatMap((p) => p.hedges ?? []), groundAt), green), new THREE.Mesh(shrubMounds(parks.flatMap((p) => p.shrubs ?? []), groundAt), green));

  for (const part of [...laid.children, ...standing.children]) if (part instanceof THREE.Mesh && !part.geometry.getAttribute('position').count) part.removeFromParent();

  const seasons: BuiltParks['setSeason'][] = [];
  for (const park of parks) {
    const flowers = (park.beds ?? []).flatMap((bed) => plantParkBed(bed, map.roads, trunks, plants));
    if (flowers.length) {
      const built = buildParkFlowers(flowers, groundAt);
      standing.add(built.group);
      seasons.push(built.setSeason);
    }
    const [always, summer] = [false, true].map((only) => (park.things ?? []).filter((t) => !!t.summer === only));
    if (always.length) standing.add(buildThings(park.name, always, groundAt));
    if (summer.length) {
      const out = buildThings(`${park.name} in summer`, summer, groundAt);
      standing.add(out);
      seasons.push((season) => { out.visible = season === 'summer'; });
    }
  }
  const grass = buildBedGrass(parks.map((p) => p.grasses ?? []), groundAt);
  standing.add(grass.group);
  standing.traverse((o) => { o.renderOrder = 1; });
  return {
    laid, standing,
    setSeason: (season, snow) => { for (const set of [...seasons, grass.setSeason]) set(season, snow); },
  };
}
