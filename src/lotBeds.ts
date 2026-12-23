import * as THREE from 'three';
import type { BushSpot } from './bushes';
import { snowy } from './bulbOuts';
import { CURB_HEIGHT, CURB_WIDTH, curbMaterial } from './curbs';
import type { FlatPoints, MapData } from './data';
import { distanceToSegment, SpatialGrid, stretchGrid } from './lines';
import { ConcreteSweep } from './paintedConcrete';
import { insideRing, lotSurface } from './parkingLots';
import { seededRandom } from './random';
import { paintedFinish } from './storybook';

/**
 * Planting beds round the trees that stand in the parking lots (decision 0206): a curb round dark
 * soil, with a low bush or two, lined up with the nearest aisle. The trees are real, from the
 * lidar survey; the beds are a guess, as big as there's room for. Gravel lots have none, and
 * neither do the lots traced by hand, whose real islands are in `siteFixes.ts`.
 */
export interface LotBed {
  x: number;
  z: number;
  /** The way along it, and half its length and width (metres, to the outside of its curb). */
  ax: number;
  az: number;
  long: number;
  wide: number;
}

/** The sizes tried, biggest first: half the length and half the width (metres). The longest is about a parking space's. */
const SIZES: readonly (readonly [long: number, wide: number])[] = [[1.95, 1.15], [1.25, 1.1], [0.8, 0.8]];
/** Room left between a bed and a street or aisle, a path, and the next bed (metres). */
const ROAD_CLEAR = 0.4;
const PATH_CLEAR = 0.2;
const BED_CLEAR = 0.5;
/** An aisle further away than this doesn't set which way a bed lies; the lot's own edge does (metres). */
const AISLE_NEAR = 16;
/** How round its corners are, and in how many steps. */
const CORNER = 0.45;
const CORNER_STEPS = 3;
/** The lots float this far over the ground (as `parkingLots.ts` lays them), and the soil sits this far under the curb's top. */
const LOT_LIFT = 0.03;
const SOIL_DROP = 0.03;
const SOIL = '#54443a';
/** The beds are drawn in squares of the town this big, so those out of view are skipped (metres). */
const BLOCK = 500;

const onBed = ({ x, z, ax, az }: LotBed, u: number, v: number): [number, number] => [x + ax * u - az * v, z + az * u + ax * v];

/** Whether a spot is on a bed, or within `gap` of it. */
export function onLotBed(bed: LotBed, x: number, z: number, gap = 0): boolean {
  const dx = x - bed.x, dz = z - bed.z;
  return Math.abs(dx * bed.ax + dz * bed.az) < bed.long + gap && Math.abs(dz * bed.ax - dx * bed.az) < bed.wide + gap;
}

/** A bed's outline `inset` metres in from its outside, round at the corners. */
export function bedRing(bed: LotBed, inset = 0): [number, number][] {
  const long = bed.long - inset, wide = bed.wide - inset, r = Math.max(0.05, CORNER - inset);
  const ring: [number, number][] = [];
  for (const [quarter, [su, sv]] of [[1, 1], [-1, 1], [-1, -1], [1, -1]].entries()) {
    for (let i = 0; i <= CORNER_STEPS; i++) {
      const angle = (quarter + i / CORNER_STEPS) * (Math.PI / 2);
      ring.push(onBed(bed, su * (long - r) + Math.cos(angle) * r, sv * (wide - r) + Math.sin(angle) * r));
    }
  }
  return ring;
}

/** Works out the beds: one for each tree in a paved lot with room for one clear of the aisles, the lot's edges and the buildings. */
export function planLotBeds(map: Pick<MapData, 'areas' | 'roads'> & Partial<Pick<MapData, 'buildings'>>, trees: readonly { x: number; z: number }[]): LotBed[] {
  const lots = ringGrid(map.areas.filter((a) => a.k === 'parking' && a.p.length >= 8 && !a.t && lotSurface(a) !== 'gravel').map((a) => a.p));
  const buildings = ringGrid((map.buildings ?? []).map((b) => b.p));
  const roads = stretchGrid(map.roads.map((r, owner) => ({ p: r.p, half: r.w / 2 + (r.k === 'path' ? PATH_CLEAR : ROAD_CLEAR), owner })));
  const aisles = stretchGrid(map.roads.filter((r) => r.k !== 'path').map((r, owner) => ({ p: r.p, half: AISLE_NEAR, owner })));
  const beds: LotBed[] = [], placed = new SpatialGrid<LotBed>(10);
  const within = (grid: SpatialGrid<FlatPoints>, x: number, z: number) => grid.at(x, z).some((ring) => insideRing(x, z, ring));

  for (const { x, z } of trees) {
    const lot = lots.at(x, z).find((ring) => insideRing(x, z, ring));
    if (!lot || placed.at(x, z).some((bed) => onLotBed(bed, x, z))) continue;
    const [ax, az] = nearestWay(x, z, aisles.at(x, z)) ?? nearestWay(x, z, sides(lot))!;
    // Its long way runs square to the aisle, as the spaces do.
    const facing = { x, z, ax: -az, az: ax };
    const fits = (bed: LotBed) => [...bedRing(bed), [bed.x, bed.z]].every(([px, pz]) =>
      insideRing(px, pz, lot) && !within(buildings, px, pz)
      && roads.at(px, pz).every((s) => distanceToSegment(px, pz, s.x0, s.z0, s.x1, s.z1) > s.half)
      && placed.at(px, pz).every((other) => !onLotBed(other, px, pz, BED_CLEAR)));
    const size = SIZES.find(([long, wide]) => fits({ ...facing, long, wide }));
    if (!size) continue;
    const bed: LotBed = { ...facing, long: size[0], wide: size[1] }, reach = bed.long + bed.wide + BED_CLEAR;
    beds.push(bed);
    placed.add(x - reach, z - reach, x + reach, z + reach, bed);
  }
  return beds;
}

interface Stretch { x0: number; z0: number; x1: number; z1: number }

/** The way along the nearest of some stretches of line. */
function nearestWay(x: number, z: number, stretches: readonly Stretch[]): [number, number] | null {
  let best: [number, number] | null = null, nearest = AISLE_NEAR;
  for (const { x0, z0, x1, z1 } of stretches) {
    const away = distanceToSegment(x, z, x0, z0, x1, z1), length = Math.hypot(x1 - x0, z1 - z0);
    if (length < 0.5 || (best && away >= nearest)) continue;
    nearest = away;
    best = [(x1 - x0) / length, (z1 - z0) / length];
  }
  return best;
}

function sides(ring: FlatPoints): Stretch[] {
  const out: Stretch[] = [];
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    out.push({ x0: ring[i], z0: ring[i + 1], x1: ring[j], z1: ring[j + 1] });
  }
  return out;
}

function ringGrid(rings: readonly FlatPoints[]): SpatialGrid<FlatPoints> {
  const grid = new SpatialGrid<FlatPoints>(50);
  for (const p of rings) {
    const xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2 === 1);
    grid.add(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), p);
  }
  return grid;
}

/** The low bushes in the beds, to plant with the town's own: one at each end of a long bed, one in a middling one. */
export function bedBushes(beds: readonly LotBed[], groundAt: (x: number, z: number) => number): BushSpot[] {
  const random = seededRandom(20600);
  return beds.flatMap((bed) => {
    const ends = bed.long > 1.5 ? [-1, 1] : bed.long > 1 ? [1] : [];
    return ends.map((end) => {
      const [x, z] = onBed(bed, end * (bed.long - 0.75), (random() - 0.5) * 0.4);
      return { x, z, y: groundAt(x, z) + LOT_LIFT + CURB_HEIGHT - SOIL_DROP, height: 0.5 + random() * 0.35, radius: 0.42 + random() * 0.14, evergreen: random() < 0.35, shade: random(), turn: random() * Math.PI * 2 };
    });
  });
}

/** The beds' curbs and soil, ready to add to the scene. */
export function buildLotBeds(beds: readonly LotBed[], groundAt: (x: number, z: number) => number): THREE.Group {
  const blocks = new Map<string, LotBed[]>();
  for (const bed of beds) {
    const key = `${Math.floor(bed.x / BLOCK)},${Math.floor(bed.z / BLOCK)}`;
    blocks.set(key, [...(blocks.get(key) ?? []), bed]);
  }
  const concrete = curbMaterial();
  const earth = new THREE.MeshLambertMaterial({ color: SOIL });
  paintedFinish(earth);
  snowy(earth, 'lot-bed-snow', 0.85);
  const group = new THREE.Group(), top = LOT_LIFT + CURB_HEIGHT;
  group.name = 'lot-beds';
  for (const inBlock of blocks.values()) {
    const curbs = new ConcreteSweep(), positions: number[] = [], index: number[] = [];
    for (const bed of inBlock) {
      const outer = bedRing(bed), inner = bedRing(bed, CURB_WIDTH), n = outer.length;
      curbs.add(Array.from({ length: n + 1 }, (_, k) => {
        const [x, z] = outer[k % n], [bx, bz] = inner[k % n], lot = groundAt(x, z), back = groundAt(bx, bz);
        return [[x, lot - 0.1, z], [x, lot + top, z], [bx, back + top, bz], [bx, back - 0.1, bz]];
      }), { front: 0.1, back: 0.1 }, 1);
      const middle = positions.length / 3;
      for (const [x, z] of [[bed.x, bed.z], ...inner]) positions.push(x, groundAt(x, z) + top - SOIL_DROP, z);
      for (let k = 0; k < n; k++) index.push(middle, middle + 1 + ((k + 1) % n), middle + 1 + k);
    }
    const soil = new THREE.BufferGeometry();
    soil.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    soil.setIndex(index);
    soil.computeVertexNormals();
    const mesh = new THREE.Mesh(soil, earth);
    mesh.name = 'lot-bed-soil';
    group.add(curbs.build(concrete, 'lot-bed-curbs'), mesh);
  }
  return group;
}
