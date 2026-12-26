import * as THREE from 'three';
import { footprint, isStorybookHouse } from './buildings';
import { CURB_WIDTH, type StreetSides } from './curbs';
import type { FlatPoints, MapBuilding, MapRoad } from './data';
import { frontWall, pointInRing, streetFinder } from './houseKit';
import { distanceToSegment, lineStretches, SpatialGrid, stretchGrid } from './lines';
import { hashString, seededRandom } from './random';
import { densify, stripOnGround } from './ribbons';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';

/**
 * Driveways for the storybook houses. OpenStreetMap has only a hundred or so of
 * Pullman's driveways, but aerial photos of every neighbourhood show one beside
 * nearly every house: a strip of pale concrete from the street, past the end of
 * the front wall, back along the side of the house. They are placed by rule, and
 * kept off the trees, bushes and buildings the map and the lidar survey know of.
 * See docs/decisions/0048-driveways.md.
 */

/** What a driveway is made of. */
export type DrivewaySurface = 'concrete' | 'asphalt' | 'gravel';

/**
 * A driveway's centre line: from its far end beside the house (x0, z0) to the curb (x1, z1),
 * and what it's made of (concrete if not given). One that runs up to the front wall, where a
 * garage would be, also has that wall (its two corners, in the house outline's anticlockwise order).
 */
export interface Driveway {
  x0: number; z0: number; x1: number; z1: number;
  surface?: DrivewaySurface;
  garageWall?: readonly [number, number, number, number];
  /** Its real width, if it's one traced from the photos (else `DRIVEWAY_WIDTH`)... */
  width?: number;
  /** ...its middle line from end to end, if that bends... */
  line?: FlatPoints;
  /** ...and the outline of the house its garage is in, whose front door may be on another wall. */
  garageHouse?: readonly (readonly [number, number])[];
}

/** A driveway as straight stretches with their width: one, unless it's a traced one with bends. */
export function drivewayStretches(way: Driveway): ReturnType<typeof lineStretches> {
  return lineStretches(way.line ?? [way.x0, way.z0, way.x1, way.z1], way.width ?? DRIVEWAY_WIDTH);
}

/**
 * How often each surface turns up (shares adding to 1): in town mostly concrete with some dark
 * asphalt; out in the country (off a road with no curb or sidewalk on that side, see `curbs.ts`)
 * mostly gravel. Chris chose the mix.
 */
export const SURFACE_SHARES: Record<'town' | 'country', Record<DrivewaySurface, number>> = {
  town: { concrete: 0.75, asphalt: 0.25, gravel: 0 },
  country: { concrete: 0.15, asphalt: 0.25, gravel: 0.6 },
};

/** What a driveway is made of: picked from `SURFACE_SHARES` by where it meets the curb, the same on every visit. */
export function drivewaySurface(way: Pick<Driveway, 'x1' | 'z1'>, country: boolean): DrivewaySurface {
  const pick = seededRandom(hashString(`driveway:${Math.round(way.x1)},${Math.round(way.z1)}`))();
  const shares = SURFACE_SHARES[country ? 'country' : 'town'];
  let sum = 0;
  for (const surface of ['concrete', 'asphalt', 'gravel'] as const) {
    sum += shares[surface];
    if (pick < sum) return surface;
  }
  return 'concrete';
}

/** A driveway is this wide (metres)... */
export const DRIVEWAY_WIDTH = 3;
/** ...and runs this far from the side of its house. */
export const FROM_HOUSE = 0.5;
/** It runs on past the front wall, back along the side of the house, at least this far... */
export const PAST_FRONT = 2;
/** ...and up to this far, where the side yard is clear. */
export const FURTHEST_BACK = 8;
/** The street must be within this far of the front wall. */
export const LONGEST = 16;
/** Where there's no room beside the house, a driveway can run up to the end of a front wall at least this long, where a garage would be. */
const GARAGE_WALL = 7;
/** ...that far in from the corner. */
const GARAGE_IN = 0.3;
/** The front wall must face the street at least this squarely (cosine of the angle off it). */
const FACING = 0.6;
/** No tree trunk within this far of a driveway's edge (metres). */
export const CLEAR_OF_TRUNKS = 0.6;
/** Driveways no closer together than this, between their middles (metres): side by side is fine, on top of each other isn't. */
const APART = DRIVEWAY_WIDTH + 0.4;
/** A house with an alley or a mapped driveway this close already has its way in. */
const MAPPED_WAY_IN = 4;
/** Below this footprint (square metres) it's a garage or shed, not a house of its own. */
const SMALLEST_HOUSE = 45;
/** A driveway reaches at least this far out of the front wall (a house right on the street has none). */
const SHORTEST_OUT = 2;
/** A bush may reach this share of its radius over a driveway's edge (its leaves overhang). */
const BUSH_OVERLAP = 0.5;
/** A driveway stops this far short of whatever is behind it. */
const SHORT_OF = 0.2;
/** How often to check along a driveway (metres). */
const STEP = 0.5;

/** The survey's trees or bushes (five numbers each: x, z, height, radius, evergreen) as spots on the map. */
export function fromSurvey(numbers: readonly number[]): { x: number; z: number; radius: number }[] {
  const spots: { x: number; z: number; radius: number }[] = [];
  for (let i = 0; i + 4 < numbers.length; i += 5) spots.push({ x: numbers[i], z: numbers[i + 1], radius: numbers[i + 3] });
  return spots;
}

interface Outline { ring: [number, number][]; minX: number; minZ: number; maxX: number; maxZ: number }

/**
 * Where the driveways go: for each storybook house whose front faces a street, beside the house
 * past the end of the front wall away from the door if it fits there, else past the other end,
 * else (on a long enough front wall) up to the front wall's far end, where a garage would be.
 *
 * @param trees trunks (from the lidar survey and the street trees)
 * @param bushes the survey's bushes, each with its radius
 * @param sides each road's sides (as `streetSides` gives them, one per road): a driveway off a side
 *   with no curb or sidewalk is out in the country, and more likely gravel. Without them, all are in town.
 * @param real the driveways traced from photos (see `realYards.ts`), which these keep off, and which houses
 *   have their yard traced, so get none here.
 */
export function drivewayPlaces(
  buildings: readonly MapBuilding[],
  roads: readonly MapRoad[],
  trees: readonly { x: number; z: number }[],
  bushes: readonly { x: number; z: number; radius: number }[],
  sides: readonly (StreetSides | null)[] = [],
  real?: { ways: readonly Driveway[]; traced: (ring: readonly (readonly [number, number])[]) => boolean },
): Driveway[] {
  const streetIndex = roads.flatMap((r, i) => (r.k === 'minor' || r.k === 'major' ? [i] : []));
  const streetRoads = streetIndex.map((i) => roads[i]);
  const nearestStreet = streetFinder(streetRoads.map((r) => r.p));
  const streets = stretchGrid(streetRoads.map((r, owner) => ({ p: r.p, half: r.w / 2 + CURB_WIDTH, owner })));
  const ways = stretchGrid(roads.flatMap((r, owner) => (r.k === 'service' ? [{ p: r.p, half: r.w / 2 + MAPPED_WAY_IN, owner }] : [])));
  const outlines = new SpatialGrid<Outline>(25);
  for (const b of buildings) {
    const ring = footprint(b.p);
    if (ring.length < 3) continue;
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    const o = { ring, minX: Math.min(...xs), minZ: Math.min(...zs), maxX: Math.max(...xs), maxZ: Math.max(...zs) };
    outlines.add(o.minX, o.minZ, o.maxX, o.maxZ, o);
  }
  const trunks = new SpatialGrid<{ x: number; z: number }>(10);
  for (const t of trees) trunks.add(t.x, t.z, t.x, t.z, t);
  const shrubs = new SpatialGrid<{ x: number; z: number; radius: number }>(10);
  for (const b of bushes) shrubs.add(b.x, b.z, b.x, b.z, b);
  const placed = new SpatialGrid<{ x: number; z: number }>(10);
  const filePlaced = (x: number, z: number) => placed.add(x - APART, z - APART, x + APART, z + APART, { x, z });
  // (A wide one is filed as a few lines side by side.)
  for (const s of (real?.ways ?? []).flatMap(drivewayStretches)) {
    const length = Math.hypot(s.x1 - s.x0, s.z1 - s.z0), nx = -(s.z1 - s.z0) / length, nz = (s.x1 - s.x0) / length;
    const side = Math.max(0, (s.width - DRIVEWAY_WIDTH) / 2);
    for (const off of side ? [-side, 0, side] : [0]) {
      for (const [x, z] of alongDriveway({ x0: s.x0 + nx * off, z0: s.z0 + nz * off, x1: s.x1 + nx * off, z1: s.z1 + nz * off })) filePlaced(x, z);
    }
  }
  const nearWay = (x: number, z: number) => ways.at(x, z).some((s) => distanceToSegment(x, z, s.x0, s.z0, s.x1, s.z1) < s.half);
  const crowded = (x: number, z: number) => placed.at(x, z).some((p) => Math.hypot(p.x - x, p.z - z) < APART);
  /** Everything filed in the squares a box covers (each once). */
  const within = <T>(grid: SpatialGrid<T>, cell: number, minX: number, minZ: number, maxX: number, maxZ: number): Set<T> => {
    const found = new Set<T>();
    for (let x = Math.floor(minX / cell); x <= Math.floor(maxX / cell); x++) {
      for (let z = Math.floor(minZ / cell); z <= Math.floor(maxZ / cell); z++) for (const item of grid.at((x + 0.5) * cell, (z + 0.5) * cell)) found.add(item);
    }
    return found;
  };

  /**
   * The driveway on the line out of the front wall at (fx, fz) along (nx, nz): out to the curb,
   * and back past the front wall as far as the side yard is clear, between `leastBack` and
   * `mostBack`, and whether the side of the street it meets is country road (no curb).
   * Null if it doesn't reach a street or something's in the way.
   */
  const drivewayFrom = (fx: number, fz: number, nx: number, nz: number, leastBack: number, mostBack: number): (Driveway & { country: boolean }) | null => {
    const half = DRIVEWAY_WIDTH / 2;
    // Where the driveway could reach, as a box, and what's in it.
    const reach = half + 2;
    const xs = [fx - nx * mostBack, fx + nx * LONGEST], zs = [fz - nz * mostBack, fz + nz * LONGEST];
    const [minX, maxX, minZ, maxZ] = [Math.min(...xs) - reach, Math.max(...xs) + reach, Math.min(...zs) - reach, Math.max(...zs) + reach];
    // Each thing in the way blocks a stretch of the line (measured out from the front wall).
    const blocked: [number, number][] = [];
    const side = (x: number, z: number) => (x - fx) * nz - (z - fz) * nx;
    const across = (x: number, z: number) => Math.abs(side(x, z));
    const along = (x: number, z: number) => (x - fx) * nx + (z - fz) * nz;
    for (const t of within(trunks, 10, minX, minZ, maxX, maxZ)) {
      if (across(t.x, t.z) < half + CLEAR_OF_TRUNKS) blocked.push([along(t.x, t.z) - CLEAR_OF_TRUNKS, along(t.x, t.z) + CLEAR_OF_TRUNKS]);
    }
    for (const b of within(shrubs, 10, minX, minZ, maxX, maxZ)) {
      if (across(b.x, b.z) < half + b.radius * BUSH_OVERLAP) blocked.push([along(b.x, b.z) - b.radius, along(b.x, b.z) + b.radius]);
    }
    for (const o of within(outlines, 25, minX, minZ, maxX, maxZ)) {
      if (o.maxX < minX || o.minX > maxX || o.maxZ < minZ || o.minZ > maxZ) continue;
      // The stretch of the line its outline covers: each wall, cut to the driveway's width.
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < o.ring.length; i++) {
        const [x0, z0] = o.ring[i], [x1, z1] = o.ring[(i + 1) % o.ring.length];
        const a0 = side(x0, z0), a1 = side(x1, z1);
        // The share of the wall (0 to 1) inside the driveway's width.
        let u0 = 0, u1 = 1;
        if (a0 === a1) {
          if (Math.abs(a0) >= half) continue;
        } else {
          const ua = (-half - a0) / (a1 - a0), ub = (half - a0) / (a1 - a0);
          u0 = Math.max(0, Math.min(ua, ub));
          u1 = Math.min(1, Math.max(ua, ub));
          if (u0 > u1) continue;
        }
        for (const u of [u0, u1]) {
          const t = along(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u);
          lo = Math.min(lo, t);
          hi = Math.max(hi, t);
        }
      }
      if (lo <= hi) blocked.push([lo, hi]);
      else if (pointInRing([fx, fz], o.ring)) return null;
    }
    // Out to the curb.
    const near = [...within(streets, 25, minX, minZ, maxX, maxZ)];
    let out = 0;
    const meets = () => near.find((s) => distanceToSegment(fx + nx * out, fz + nz * out, s.x0, s.z0, s.x1, s.z1) < s.half);
    let met = meets();
    while (!met) {
      out += STEP;
      if (out > LONGEST) return null;
      met = meets();
    }
    // Which side of the street it meets: looking along the street, a point to the right of it has
    // a positive cross product (x east, z south).
    const right = (met.x1 - met.x0) * (fz + nz * out - met.z0) - (met.z1 - met.z0) * (fx + nx * out - met.x0) > 0;
    const streetSides = sides[streetIndex[met.owner]];
    const country = (right ? streetSides?.right : streetSides?.left) === 'n';
    if (out < SHORTEST_OUT || blocked.some(([lo, hi]) => hi >= 0 && lo <= out)) return null;
    // Back along the side of the house, up to the nearest thing behind.
    const behind = blocked.reduce((nearest, [, hi]) => (hi < 0 ? Math.max(nearest, hi) : nearest), -Infinity);
    const back = Math.floor(Math.min(mostBack, -behind - SHORT_OF) / STEP) * STEP;
    if (back < leastBack) return null;
    return { x0: fx - nx * back, z0: fz - nz * back, x1: fx + nx * out, z1: fz + nz * out, country };
  };

  const driveways: Driveway[] = [];
  for (const building of buildings) {
    const ring = footprint(building.p);
    if (!isStorybookHouse(building, ring) || area(ring) < SMALLEST_HOUSE) continue;
    if (ring.some(([x, z]) => nearWay(x, z)) || real?.traced(ring)) continue;
    const centre = ring.reduce<[number, number]>((sum, [x, z]) => [sum[0] + x / ring.length, sum[1] + z / ring.length], [0, 0]);
    const street = nearestStreet(centre);
    if (!street) continue;
    const wall = frontWall(ring, street);
    if (wall < 0) continue;
    const [ax, az] = ring[wall], [bx, bz] = ring[(wall + 1) % ring.length];
    const length = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / length, uz = (bz - az) / length;
    // Out of the front wall (the ring runs anticlockwise seen from above).
    const nx = -uz, nz = ux;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const toStreet = Math.hypot(street[0] - mx, street[1] - mz);
    if (toStreet > LONGEST + 10 || ((street[0] - mx) * nx + (street[1] - mz) * nz) / toStreet < FACING) continue;
    // How far the house reaches back behind its front wall.
    const depth = Math.max(...ring.map(([x, z]) => (ax - x) * nx + (az - z) * nz));
    // The front door is a little before the middle of the front wall, so try its far end first.
    const tries: [number, number, number][] = [
      [length + FROM_HOUSE + DRIVEWAY_WIDTH / 2, PAST_FRONT, Math.min(FURTHEST_BACK, Math.max(PAST_FRONT, depth))],
      [-FROM_HOUSE - DRIVEWAY_WIDTH / 2, PAST_FRONT, Math.min(FURTHEST_BACK, Math.max(PAST_FRONT, depth))],
    ];
    if (length >= GARAGE_WALL) tries.push([length - GARAGE_IN - DRIVEWAY_WIDTH / 2, 0, 0]);
    for (const [along, leastBack, mostBack] of tries) {
      const fx = ax + ux * along, fz = az + uz * along;
      // Up to the garage, the driveway starts a little out from the wall.
      const start = leastBack > 0 ? 0 : STEP;
      const way = drivewayFrom(fx + nx * start, fz + nz * start, nx, nz, leastBack, mostBack);
      if (!way) continue;
      const samples = alongDriveway(way);
      if (samples.some(([x, z]) => crowded(x, z))) continue;
      for (const [x, z] of samples) filePlaced(x, z);
      const { country, ...line } = way;
      const surface = drivewaySurface(way, country);
      driveways.push(leastBack > 0 ? { ...line, surface } : { ...line, surface, garageWall: [ax, az, bx, bz] });
      break;
    }
  }
  return driveways;
}

/** Points every metre or so down a driveway's middle. */
function alongDriveway(way: Driveway): [number, number][] {
  const length = Math.hypot(way.x1 - way.x0, way.z1 - way.z0);
  const steps = Math.max(1, Math.ceil(length));
  const points: [number, number][] = [];
  for (let s = 0; s <= steps; s++) points.push([way.x0 + ((way.x1 - way.x0) * s) / steps, way.z0 + ((way.z1 - way.z0) * s) / steps]);
  return points;
}

function area(ring: [number, number][]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    sum += x0 * z1 - x1 * z0;
  }
  return Math.abs(sum) / 2;
}

/** How far along a line each of its points is (metres). */
export function distancesAlong(line: readonly number[]): number[] {
  const out = [0];
  for (let i = 2; i < line.length; i += 2) out.push(out[out.length - 1] + Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]));
  return out;
}

/** How far a driveway floats over the ground, enough to stay clear of the ground's own triangles. */
const LIFT = 0.05;
/** The concrete's squares are scored this long (metres). */
const SLAB = 3;
/** Points down a driveway's length are no further apart than this, so it follows the ground. */
const FOLLOW = 1.5;

/** The surfaces, in the order of the driveways' materials (one group of triangles each). */
export const SURFACES: readonly DrivewaySurface[] = ['concrete', 'asphalt', 'gravel'];

/**
 * All the driveways as one surface, hugging the ground the way the streets and front walks do:
 * rows of points across each one too, and lifted over any fold in the ground between them, so
 * the grass can't poke up through the middle of a driveway. The concrete ones come first, then
 * the asphalt, then the gravel, each as a group of triangles with its own material.
 */
export function drivewayGeometry(driveways: readonly Driveway[], terrain: Terrain): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  const geometry = new THREE.BufferGeometry();
  const surfaceOf = (way: Driveway) => SURFACES.indexOf(way.surface ?? 'concrete');
  const sorted = [...driveways].sort((a, b) => surfaceOf(a) - surfaceOf(b));
  let groupStart = 0;
  for (const [k, way] of sorted.entries()) {
    if (k > 0 && surfaceOf(way) !== surfaceOf(sorted[k - 1])) {
      geometry.addGroup(groupStart, indices.length - groupStart, surfaceOf(sorted[k - 1]));
      groupStart = indices.length;
    }
    const line = densify(way.line ?? [way.x0, way.z0, way.x1, way.z1], Math.min(FOLLOW, terrain.step / 2)), width = way.width ?? DRIVEWAY_WIDTH;
    const strip = stripOnGround(terrain, line, width);
    // A wide driveway is poured in two slabs or more, side by side.
    const across = Math.max(1, Math.round(width / 3.6)), alongs = distancesAlong(line);
    const start = positions.length / 3;
    for (let v = 0; v < strip.xs.length; v++) {
      const i = Math.floor(v / strip.rows), r = v % strip.rows;
      positions.push(strip.xs[v], strip.ys[v] + LIFT, strip.zs[v]);
      uvs.push((r / (strip.rows - 1)) * across, alongs[i] / SLAB);
    }
    for (const t of strip.triangles) indices.push(start + t);
  }
  if (sorted.length) geometry.addGroup(groupStart, indices.length - groupStart, surfaceOf(sorted[sorted.length - 1]));
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const CONCRETE = '#ddd6c8';
const JOINT = '#ada492';
/** A driveway's asphalt: a little darker than the street's, so it reads as its own. */
const ASPHALT = '#726c66';
const GRAVEL = '#b9ac93';
const GRAVEL_STONES = ['#d6cbb4', '#9d9079', '#8b8170', '#c7b99c'];

/** One slab of driveway concrete, the driveway's width across and `SLAB` metres long: a soft mottle, oil stains down the middle and a joint at its end. */
export function paintDrivewaySlab(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.fillStyle = CONCRETE;
  ctx.fillRect(0, 0, size, size);
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 90; k++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,250,240,0.10)' : 'rgba(120,110,95,0.07)';
    const r = (0.03 + rand() * 0.07) * size;
    ctx.beginPath();
    ctx.ellipse(rand() * size, rand() * size, r * 1.4, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Where the cars stand: a faint darker patch down the middle.
  ctx.fillStyle = 'rgba(90,80,70,0.07)';
  ctx.beginPath();
  ctx.ellipse(size / 2, size / 2, size * 0.2, size * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = JOINT;
  const joint = Math.max(1, Math.round(size / 96));
  ctx.fillRect(0, 0, size, joint);
}

/**
 * One `SLAB`-long stretch of asphalt, the driveway's width across: a soft mottle, a scatter of
 * paler grit, a darker patch where the cars stand and a thin crack or two. No joints: it's poured in one.
 */
export function paintDrivewayAsphalt(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.fillStyle = ASPHALT;
  ctx.fillRect(0, 0, size, size);
  let seed = 23;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 70; k++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,250,240,0.05)' : 'rgba(30,28,26,0.04)';
    const r = (0.03 + rand() * 0.08) * size;
    ctx.beginPath();
    ctx.ellipse(rand() * size, rand() * size, r * 1.4, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grit, drawn again a tile up and down so it runs on seamlessly into the next stretch.
  for (let k = 0; k < 220; k++) {
    ctx.fillStyle = rand() < 0.7 ? 'rgba(210,204,194,0.35)' : 'rgba(40,38,36,0.3)';
    const x = rand() * size, y = rand() * size, r = Math.max(0.6, size / 220);
    for (const dy of [-size, 0, size]) ctx.fillRect(x, y + dy, r, r);
  }
  ctx.fillStyle = 'rgba(30,26,22,0.06)';
  ctx.beginPath();
  ctx.ellipse(size / 2, size / 2, size * 0.2, size * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // A hairline crack wandering across.
  ctx.strokeStyle = 'rgba(35,32,30,0.45)';
  ctx.lineWidth = Math.max(1, size / 160);
  ctx.beginPath();
  let x = size * 0.1, y = size * 0.3;
  ctx.moveTo(x, y);
  while (x < size * 0.85) {
    x += size * (0.05 + rand() * 0.06);
    y += size * (rand() - 0.45) * 0.08;
    ctx.lineTo(x, y);
  }
  ctx.stroke();
}

/**
 * One `SLAB`-long stretch of gravel, the driveway's width across: small stones of a few warm
 * greys and tans, packed darker and smoother along two wheel tracks. Stones are drawn again a
 * tile up and down so it runs on seamlessly into the next stretch.
 */
export function paintDrivewayGravel(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.fillStyle = GRAVEL;
  ctx.fillRect(0, 0, size, size);
  let seed = 37;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // The wheel tracks, a quarter of the way in from each side.
  ctx.fillStyle = 'rgba(110,98,80,0.16)';
  for (const u of [0.27, 0.73]) ctx.fillRect((u - 0.08) * size, 0, 0.16 * size, size);
  for (let k = 0; k < 900; k++) {
    const x = rand() * size, y = rand() * size;
    const inTrack = Math.abs(x / size - 0.27) < 0.07 || Math.abs(x / size - 0.73) < 0.07;
    if (inTrack && rand() < 0.6) continue;
    ctx.fillStyle = GRAVEL_STONES[Math.floor(rand() * GRAVEL_STONES.length)];
    const r = size * (0.006 + rand() * 0.01);
    for (const dy of [-size, 0, size]) {
      ctx.beginPath();
      ctx.ellipse(x, y + dy, r * 1.3, r, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

const PAINTERS: Record<DrivewaySurface, (ctx: CanvasRenderingContext2D, size: number) => void> = {
  concrete: paintDrivewaySlab,
  asphalt: paintDrivewayAsphalt,
  gravel: paintDrivewayGravel,
};

/** A surface's material: its painted texture, the storybook brush strokes, and snow settling on it in winter. */
function surfaceMaterial(surface: DrivewaySurface, maxAnisotropy: number): THREE.MeshLambertMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  PAINTERS[surface](canvas.getContext('2d')!, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  const material = new THREE.MeshLambertMaterial({ map: texture, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  paintedFinish(material);
  patchShader(material, 'driveway-snow', (shader) => {
    shader.uniforms.uDrivewaySnow = SNOW_UNIFORM;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uDrivewaySnow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), uDrivewaySnow * 0.6);');
  });
  return material;
}

/** The driveways, ready to add to the scene: one surface, with a material for concrete, asphalt and gravel. */
export function buildDriveways(driveways: readonly Driveway[], terrain: Terrain, maxAnisotropy = 1): THREE.Mesh {
  return drivewayMesh(drivewayGeometry(driveways, terrain), maxAnisotropy);
}

/** The same, from their shape. */
export function drivewayMesh(geometry: THREE.BufferGeometry, maxAnisotropy: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, SURFACES.map((surface) => surfaceMaterial(surface, maxAnisotropy)));
  mesh.name = 'driveways';
  return mesh;
}
