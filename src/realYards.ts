import * as THREE from 'three';
import { footprint, type HouseDoor } from './buildings';
import { CURB_WIDTH } from './curbs';
import type { FlatPoints, MapBuilding, MapPool, MapRoad } from './data';
import { drivewayStretches, type Driveway, type DrivewaySurface } from './driveways';
import { flightSteps, rayIntoStretch, stepsFoot, WALK_WIDTH, type FrontWalk, type GroundAt } from './frontWalks';
import { distanceToRing, frontDoor, pointInRing, streetFinder } from './houseKit';
import { SpatialGrid, stretchGrid, type Stretch } from './lines';
import { type Hedge, hedgeGeometry, leafyFinish, type ShrubMound, shrubMounds } from './parkPlanting';
import { type Paving, pavingGeometry, pavingMesh } from './parkSurfaces';
import { hashString, seededRandom } from './random';
import { densify } from './ribbons';
import type { Terrain } from './terrain';
import type { Bulb } from './turningCircles';
import { COLLEGE_HILL } from './yards/collegeHill';
import { MILITARY_HILL } from './yards/militaryHill';
import { MILITARY_HILL_EDGE } from './yards/militaryHillEdge';
import { MILITARY_HILL_NORTH } from './yards/militaryHillNorth';
import { MILITARY_HILL_WEST } from './yards/militaryHillWest';
import { PIONEER_HILL } from './yards/pioneerHill';
import { SUNNYSIDE_HILL_YARDS } from './yards/sunnysideHill';
import { SUNNYSIDE_SOUTH } from './yards/sunnysideSouth';
import { WEST_PULLMAN_YARDS } from './yards/westPullman';
import { VALLEY_ROAD_YARDS } from './yards/valleyRoad';
import { SKYVIEW_DRIVE_YARDS } from './yards/skyviewDrive';
import { BEYOND_BISHOP_YARDS } from './yards/beyondBishop';
import { MILITARY_HILL_FOOT } from './yards/militaryHillFoot';

/**
 * The real yards: driveways, parking pads, front walks, patios and bare or gravelled ground, traced
 * by hand from aerial photos, a neighbourhood at a time. Inside a traced neighbourhood's outline the
 * driveways and walks placed by rule (`driveways.ts`, `frontWalks.ts`) give way to these; a house
 * whose yard the trees or shadows hide is listed as `unsure`, and keeps the rule.
 * See docs/decisions/0249-real-driveways-and-yards.md.
 */

/** A driveway's middle line, from its far end by the house to the street, and its width (metres). */
export interface RealWay {
  p: FlatPoints;
  w: number;
  s: DrivewaySurface;
  /** It runs up to a garage: the wall at its far end has a garage door. */
  garage?: true;
  /** It meets a street at both ends (a back lane, or a half circle). */
  through?: true;
}
/** A walk's middle line, from the house to the street, and its width if it isn't the usual one. */
export interface RealWalk { p: FlatPoints; w?: number }

export interface RealYards {
  name: string;
  /** The outline of the traced ground. A house belongs to it if its middle is inside. */
  area: FlatPoints;
  ways: readonly RealWay[];
  walks: readonly RealWalk[];
  /** Whatever else isn't lawn: parking pads, patios, gravel, beds of bark, bare earth. */
  ground: readonly Paving[];
  hedges: readonly Hedge[];
  /** A spot in each house whose yard can't be made out: it keeps the driveway and walk placed by rule. */
  unsure: readonly (readonly [number, number])[];
  /** Swimming pools the map doesn't have: the edge of the water. */
  pools?: readonly FlatPoints[];
}

export const REAL_YARDS: readonly RealYards[] = [PIONEER_HILL, MILITARY_HILL, MILITARY_HILL_WEST, MILITARY_HILL_NORTH, MILITARY_HILL_EDGE, COLLEGE_HILL, SUNNYSIDE_HILL_YARDS, WEST_PULLMAN_YARDS, SUNNYSIDE_SOUTH, VALLEY_ROAD_YARDS, SKYVIEW_DRIVE_YARDS, BEYOND_BISHOP_YARDS, MILITARY_HILL_FOOT];

/** The map's swimming pools, and those traced from the photos. */
export function withRealPools(mapped: readonly MapPool[] = [], yards = REAL_YARDS): MapPool[] {
  return [...mapped, ...yards.flatMap((y) => (y.pools ?? []).map((p) => ({ p })))];
}

/** A traced line stops at our street's curb, carried on by up to this far to get there (our streets are narrower than some real ones). */
const TO_CURB = 7;
/** It's tucked this far under the curb's back. */
const TUCK = 0.1;
/** A traced driveway's far end this close to a house belongs to it, even outside the outline. */
const AT_HOUSE = 1.5;
/** A garage's wall is no further than this from the traced end of its driveway. */
const TO_GARAGE = 4;
/** A driveway to a garage starts this far out from its wall, as those placed by rule do. */
const FROM_GARAGE = 0.5;

type Point = [number, number];
type Ring = readonly (readonly [number, number])[];
type DrivewayStretch = ReturnType<typeof drivewayStretches>[number];
const pairs = (p: FlatPoints): Point[] => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
const reversed = (p: FlatPoints): FlatPoints => pairs(p).reverse().flat();
export const middle = (ring: Ring): Point =>
  [ring.reduce((sum, [x]) => sum + x / ring.length, 0), ring.reduce((sum, [, z]) => sum + z / ring.length, 0)];

/** Cuts a line's last stretch, or carries it on, so it ends at the curb of the street (or the round bulb at its end) it runs to, or the edge of an alley or a traced lane. */
export function toCurb(roads: readonly MapRoad[], bulbs: readonly Bulb[], lanes: readonly { p: FlatPoints; w: number }[] = []): (p: FlatPoints, width: number) => FlatPoints {
  const grid = stretchGrid([
    ...roads.flatMap((r, owner) => (r.k === 'path' ? [] : [{ p: r.p, half: r.w / 2 + (r.k === 'service' ? 0 : CURB_WIDTH), owner }])),
    ...bulbs.map((b) => ({ p: [b.x, b.z, b.x, b.z], half: b.r + (b.curb ? CURB_WIDTH : 0), owner: -1 })),
    ...lanes.map((l) => ({ p: l.p, half: l.w / 2, owner: -1 })),
  ]);
  const inBulb = (x: number, z: number) => bulbs.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + CURB_WIDTH);
  return (whole, width) => {
    // A bend that's already in the bulb is where the line ends.
    let p = whole;
    while (p.length > 4 && inBulb(p[p.length - 4], p[p.length - 3])) p = p.slice(0, -2);
    const n = p.length, [ax, az, bx, bz] = p.slice(n - 4);
    const length = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / length, dz = (bz - az) / length;
    const reach = length + TO_CURB;
    const near = new Set<Stretch>();
    for (let t = 0; t <= reach + 5; t += 5) for (const s of grid.at(ax + dx * t, az + dz * t)) near.add(s);
    // Where the line, `side` metres off its middle, first meets a street it doesn't start in.
    const meets = (side: number) => Math.min(...[...near].map((s) => rayIntoStretch(ax - dz * side, az + dx * side, dx, dz, s) || Infinity));
    const at = meets(0);
    if (at > reach) return p;
    // Running in at a slant, it goes on until its further corner is there too.
    const corners = [-width / 2, width / 2].map(meets).filter((t) => t > at && t < at + width / 2);
    const t = Math.max(at, ...corners) + TUCK;
    return [...p.slice(0, n - 2), ax + dx * t, az + dz * t];
  };
}

/** Finds the outlines of buildings near a spot (within `TO_GARAGE` or more), of those in or just outside the traced neighbourhoods. */
function outlinesNear(buildings: readonly MapBuilding[], yards: readonly RealYards[]): (x: number, z: number) => readonly Point[][] {
  const boxes = yards.map((y) => {
    const ps = pairs(y.area), xs = ps.map((p) => p[0]), zs = ps.map((p) => p[1]);
    return { minX: Math.min(...xs) - 60, maxX: Math.max(...xs) + 60, minZ: Math.min(...zs) - 60, maxZ: Math.max(...zs) + 60 };
  });
  const grid = new SpatialGrid<Point[]>(25);
  for (const b of buildings) {
    const [x, z] = b.p;
    if (!boxes.some((o) => x > o.minX && x < o.maxX && z > o.minZ && z < o.maxZ)) continue;
    const ring = footprint(b.p);
    if (ring.length < 3) continue;
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    grid.add(Math.min(...xs) - TO_GARAGE, Math.min(...zs) - TO_GARAGE, Math.max(...xs) + TO_GARAGE, Math.max(...zs) + TO_GARAGE, ring);
  }
  return (x, z) => grid.at(x, z);
}

/** The wall a driveway's first stretch runs up to, how far it is back from the stretch's other end, and its building. */
function wallAhead([bx, bz, ax, az]: FlatPoints, rings: readonly Point[][]): { t: number; ring: Point[]; wall: [number, number, number, number] } | null {
  const length = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / length, dz = (bz - az) / length;
  const walls = rings.flatMap((ring) => ring.flatMap(([x0, z0], i) => {
    const [x1, z1] = ring[(i + 1) % ring.length], ex = x1 - x0, ez = z1 - z0, det = dx * ez - dz * ex;
    // Only a wall facing the driveway squarely enough (the ring runs anticlockwise, so its outside is towards (-ez, ex)).
    if ((ez * dx - ex * dz) / Math.hypot(ex, ez) < 0.8) return [];
    const t = ((x0 - ax) * ez - (z0 - az) * ex) / det, u = ((x0 - ax) * dz - (z0 - az) * dx) / det;
    if (u < 0 || u > 1 || t < 1 || Math.abs(t - length) > TO_GARAGE) return [];
    return [{ t, ring, wall: [x0, z0, x1, z1] as [number, number, number, number] }];
  }));
  return walls.sort((a, b) => a.t - b.t)[0] ?? null;
}

/** The traced driveways as the others are given: each ending at our curb, and joined to its garage's wall if it has one. */
export function realDriveways(yards: readonly RealYards[], buildings: readonly MapBuilding[], roads: readonly MapRoad[], bulbs: readonly Bulb[]): Driveway[] {
  const ways = yards.flatMap((y) => y.ways), near = outlinesNear(buildings, yards), toStreet = toCurb(roads, bulbs);
  const lanes = ways.filter((w) => w.through).map((way) => ({ ...way, p: reversed(toStreet(reversed(toStreet(way.p, way.w)), way.w)) }));
  const cut = toCurb(roads, bulbs, lanes);
  return [...lanes, ...ways.filter((w) => !w.through).map((way) => ({ ...way, p: cut(way.p, way.w) }))].map(({ p, w, s, garage }) => {
    const met = garage ? wallAhead(p, near(p[0], p[1])) : null;
    let line = p;
    if (met) {
      const length = Math.hypot(p[0] - p[2], p[1] - p[3]), t = (met.t - FROM_GARAGE) / length;
      line = [p[2] + (p[0] - p[2]) * t, p[3] + (p[1] - p[3]) * t, ...p.slice(2)];
    }
    const n = line.length;
    return {
      x0: line[0], z0: line[1], x1: line[n - 2], z1: line[n - 1], surface: s, width: w, line,
      ...(met && { garageWall: met.wall, garageHouse: met.ring }),
    };
  });
}

/**
 * Whether a house's yard is traced, so nothing is placed there by rule: its middle is in a traced
 * neighbourhood and it isn't one of the unsure ones, or a traced driveway ends at it.
 */
export function yardTraced(yards: readonly RealYards[]): (ring: Ring) => boolean {
  const areas = yards.map((y) => ({ area: pairs(y.area), unsure: y.unsure }));
  const ends = yards.flatMap((y) => y.ways.map((w): Point => [w.p[0], w.p[1]]));
  return (ring) => {
    const own = ring.map(([x, z]): Point => [x, z]), at = middle(own);
    const touches = (x: number, z: number, by: number) => pointInRing([x, z], own) || distanceToRing([x, z], own) < by;
    const inside = areas.find(({ area }) => pointInRing(at, area));
    if (inside) return !inside.unsure.some(([x, z]) => touches(x, z, 1));
    return ends.some(([x, z]) => Math.abs(x - at[0]) < 30 && Math.abs(z - at[1]) < 30 && touches(x, z, AT_HOUSE));
  };
}

/** Whether the house whose front door is at a spot has its yard traced. */
export function doorTraced(yards: readonly RealYards[], buildings: readonly MapBuilding[]): (x: number, z: number) => boolean {
  const near = outlinesNear(buildings, yards), traced = yardTraced(yards);
  return (x, z) => near(x, z).some((ring) => distanceToRing([x, z], ring) < 0.05 && traced(ring));
}

/** A traced walk starts within this far of the front door it's from (our doors aren't always just where the real ones are). */
const TO_DOOR = 9;
/** From the foot of the steps it goes straight out this far, before turning to the traced line. */
const STRAIGHT = 0.5;

/** Where a walk from this door, its steps reaching `foot` metres out, joins the traced line, and its way on from there; null if the line isn't in front of the door. */
function joined(door: HouseDoor, p: FlatPoints, foot: number): number[] | null {
  const line = densify(p, 0.25), n = line.length / 2;
  const out = (i: number) => (line[i * 2] - door.x) * door.nx + (line[i * 2 + 1] - door.z) * door.nz;
  const off = (i: number) => Math.abs((line[i * 2] - door.x) * door.nz - (line[i * 2 + 1] - door.z) * door.nx);
  if (out(n - 1) < foot + STRAIGHT + 0.5) return null;
  // Where it has room to turn onto the line at about 45 degrees.
  let i = 0;
  while (i < n - 1 && out(i) < foot + STRAIGHT + Math.max(0.3, off(i))) i++;
  const rest = pairs(line.slice(i * 2));
  if (rest.some(([x, z]) => (x - door.x) * door.nx + (z - door.z) * door.nz < foot)) return null;
  // Only the ends and the bends are needed.
  return rest.filter(([x, z], k) => {
    if (k === 0 || k === rest.length - 1) return true;
    const [ax, az] = rest[k - 1], [bx, bz] = rest[k + 1];
    return Math.abs((bx - ax) * (z - az) - (bz - az) * (x - ax)) > 1e-3;
  }).flat();
}

/**
 * Gives each traced walk to the nearest front door behind it, as the way on from its step, and
 * returns the walks with them, and the traced ones that aren't in front of any door, to be drawn as they are.
 */
export function joinRealWalks(
  walks: readonly FrontWalk[], yards: readonly RealYards[], roads: readonly MapRoad[], bulbs: readonly Bulb[], traced: (x: number, z: number) => boolean,
  groundAt: GroundAt,
): { walks: FrontWalk[]; others: { p: FlatPoints; w: number }[] } {
  const cut = toCurb(roads, bulbs), out = [...walks], others: { p: FlatPoints; w: number }[] = [];
  for (const { p, w = WALK_WIDTH } of yards.flatMap((y) => y.walks)) {
    const line = cut(p, w), away = (d: HouseDoor) => Math.hypot(d.x - p[0], d.z - p[1]);
    let best: { i: number; walk: FrontWalk } | null = null;
    out.forEach((d, i) => {
      if (away(d) > TO_DOOR || d.onward || !traced(d.x, d.z) || (best && away(d) > away(best.walk))) return;
      // With its flight of steps: a line too close in for that is left as it is, and the steps come down onto it.
      for (const door of flightSteps(d, groundAt) ? [d] : [d, { ...d, room: 0 }]) {
        const foot = stepsFoot(door, groundAt), way = joined(door, line, foot);
        if (!way) continue;
        best = { i, walk: { ...door, out: foot + STRAIGHT, onward: { p: way, w } } };
        return;
      }
    });
    const found = best as { i: number; walk: FrontWalk } | null;
    if (found) out[found.i] = found.walk;
    else others.push({ p: line, w });
  }
  return { walks: out, others };
}

/** A trunk stands at least this far from a traced driveway's edge. */
const TRUNK_OFF = 0.7;
const AT_EDGE = 0.1;

/** A trunk stands at least this far from a wall. */
const TRUNK_OFF_WALL = 0.3;
/** Nothing is moved to within this far to either side of a front door's middle, or this far out from it: its steps come down there. */
const DOORWAY = 1.3, DOORSTEP = 4;

/** Whether a tree moved to a spot would stand in a wall, or on the steps of a front door. */
export function wallOrDoorAt(buildings: readonly MapBuilding[], yards: readonly RealYards[], roads: readonly MapRoad[]): (x: number, z: number) => boolean {
  const near = outlinesNear(buildings, yards), street = streetFinder(roads.filter((r) => r.k === 'minor' || r.k === 'major').map((r) => r.p));
  return (x, z) => near(x, z).some((ring) => {
    if (pointInRing([x, z], ring) || distanceToRing([x, z], ring) < TRUNK_OFF_WALL) return true;
    const door = frontDoor(ring, street(middle(ring)));
    if (!door) return false;
    const dx = x - door.x, dz = z - door.z, out = dx * door.nx + dz * door.nz;
    return out > 0 && out < DOORSTEP && Math.abs(dx * door.nz - dz * door.nx) < DOORWAY;
  });
}

/**
 * Moves the survey's trees (or bushes) standing on a traced driveway just off its nearer side: the
 * survey only knows the middle of a tree's crown, to the metre. If it would stand in a wall or at a front door there
 * (`blocked`), it goes to the other side. Five numbers each: x, z, height, radius, evergreen.
 */
export function plantsOffDriveways(plants: number[], ways: readonly Driveway[], blocked: (x: number, z: number) => boolean = () => false, bushes = false): void {
  const lines = ways.flatMap(drivewayStretches);
  const grid = stretchGrid(lines.map((s, owner) => ({ p: [s.x0, s.z0, s.x1, s.z1], half: s.width / 2 + 2, owner })), 10);
  for (let i = 0; i + 4 < plants.length; i += 5) {
    const off = bushes ? plants[i + 3] / 2 : TRUNK_OFF;
    const from: Point = [plants[i], plants[i + 1]];
    // Boxed in on both sides, it stands right at the driveway's edge.
    const spots = [off, AT_EDGE].flatMap((gap) => [1, -1].map((side) => movedOff(from, side, gap, (x, z) => grid.at(x, z).map((s) => lines[s.owner]))));
    [plants[i], plants[i + 1]] = spots.find((p) => p === from || !blocked(...p)) ?? spots[0];
  }
}

/** A spot moved off the driveways it's on: to the nearer side of the first (`side` 1) or its further one (-1), then clear of any other. */
function movedOff(from: Point, side: number, off: number, waysAt: (x: number, z: number) => readonly DrivewayStretch[]): Point {
  let at = from;
  // Twice, as the first move can put it on the next driveway.
  for (let go = 0; go < 2; go++) {
    const [x, z] = at, way = go === 0 ? side : 1;
    const on = waysAt(x, z).map((s) => {
      const length = Math.hypot(s.x1 - s.x0, s.z1 - s.z0), ux = (s.x1 - s.x0) / length, uz = (s.z1 - s.z0) / length;
      const dx = x - s.x0, dz = z - s.z0, along = dx * ux + dz * uz, across = dz * ux - dx * uz;
      const over = along > 0 && along < length ? s.width / 2 + off - Math.abs(across) : 0, to = (across < 0 ? -1 : 1) * way;
      return { over, by: s.width / 2 + off - across * to, nx: -uz * to, nz: ux * to };
    }).find((s) => s.over > 0);
    if (!on) break;
    at = [x + on.nx * on.by, z + on.nz * on.by];
  }
  return at;
}

/** Nothing grows through these; shrubs do stand in gravel, bark and bare earth. */
const PAVED: ReadonlySet<Paving['s']> = new Set(['concrete', 'asphalt', 'brick']);

/** Takes away the survey's bushes standing on traced paving: there, what it took for a bush was most likely a parked car. Five numbers each. */
export function bushesOffPaving(bushes: number[], yards: readonly RealYards[]): void {
  const grid = new SpatialGrid<Point[]>(25);
  for (const { p, s } of yards.flatMap((y) => y.ground)) {
    if (!PAVED.has(s)) continue;
    const ring = pairs(p), xs = ring.map((c) => c[0]), zs = ring.map((c) => c[1]);
    grid.add(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), ring);
  }
  for (let i = bushes.length - 5; i >= 0; i -= 5) {
    const at: Point = [bushes[i], bushes[i + 1]];
    if (grid.at(...at).some((ring) => pointInRing(at, ring))) bushes.splice(i, 5);
  }
}

/** The pads, patios, gravel, bark and bare earth, as one surface under the driveways and walks, over the `lanes` that are part of the lots (`lotLanes.ts`). */
export function buildYardGround(terrain: Terrain, yards: readonly RealYards[] = REAL_YARDS, lanes: readonly Paving[] = []): THREE.Mesh {
  return yardGroundMesh(yardGroundGeometry(terrain, yards, lanes));
}

/** Works out the shape of the ground laid in the yards. */
export function yardGroundGeometry(terrain: Terrain, yards: readonly RealYards[], lanes: readonly Paving[]): THREE.BufferGeometry {
  const ground = yards.flatMap((y) => y.ground).map((g): Paving => (g.s === 'asphalt' ? { ...g, s: 'driveAsphalt' } : g));
  return pavingGeometry([...lanes, ...ground], terrain, false);
}

/** The same, ready to add to the scene. */
export function yardGroundMesh(geometry: THREE.BufferGeometry): THREE.Mesh {
  const mesh = pavingMesh(geometry, false);
  mesh.name = 'yard-ground';
  return mesh;
}

/** One shrub to about this much of a bed of bark (square metres). */
const BED_EACH = 4;

/** Low shrubs dotted about the beds of bark: the photos show there are plants in them, not which. */
export function bedShrubs(yards: readonly RealYards[]): ShrubMound[] {
  return yards.flatMap((y) => y.ground).filter((g) => g.s === 'bark').flatMap(({ p }) => {
    const ring = pairs(p), random = seededRandom(hashString(`bed:${p[0]},${p[1]}`));
    const xs = ring.map((c) => c[0]), zs = ring.map((c) => c[1]), minX = Math.min(...xs), minZ = Math.min(...zs);
    const wide = Math.max(...xs) - minX, deep = Math.max(...zs) - minZ, shrubs: ShrubMound[] = [];
    for (let k = 0; k < (wide * deep) / BED_EACH; k++) {
      const x = minX + random() * wide, z = minZ + random() * deep, r = 0.3 + random() * 0.3;
      const roomy = shrubs.every((s) => Math.hypot(s.x - x, s.z - z) > s.r + r + 0.3);
      if (roomy && pointInRing([x, z], ring) && distanceToRing([x, z], ring) > r) shrubs.push({ x, z, r });
    }
    return shrubs;
  });
}

/** The hedges, and the shrubs in the beds. */
export function buildYardPlants(groundAt: (x: number, z: number) => number, yards: readonly RealYards[] = REAL_YARDS): THREE.Group {
  return yardPlantMeshes(yardPlantShapes(groundAt, yards));
}

/** Works out their shapes. */
export function yardPlantShapes(groundAt: (x: number, z: number) => number, yards: readonly RealYards[]): THREE.BufferGeometry[] {
  return [hedgeGeometry(yards.flatMap((y) => y.hedges), groundAt), shrubMounds(bedShrubs(yards), groundAt)];
}

/** The same, ready to add to the scene. */
export function yardPlantMeshes(shapes: readonly THREE.BufferGeometry[]): THREE.Group {
  const green = new THREE.MeshLambertMaterial({ vertexColors: true });
  leafyFinish(green);
  const group = new THREE.Group();
  group.name = 'yard-plants';
  group.add(...shapes.map((shape) => new THREE.Mesh(shape, green)));
  return group;
}
