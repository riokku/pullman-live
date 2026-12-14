import * as THREE from 'three';
import type { MapRoad } from './data';
import { paintedFinish } from './storybook';
import { seededRandom } from './random';
import type { TreeSpot } from './trees';

/**
 * Downtown's young street trees. When Main Street was rebuilt in 2024, new trees went into square
 * grates along the north sidewalk. They were too new and small for the 2024 lidar survey
 * (`trees.json`) to find, so they're placed by hand: where each stands along Main, by its x
 * (metres east), as read off the April 2025 aerial photo. See docs/decisions/0035-downtown-street-trees.md.
 */
export const MAIN_STREET_TREES: readonly number[] = [
  // Grand Avenue to Kamiaken Street.
  -320.6, -313, -301, -286, -277, -264, -248, -238,
  // Pine Street to Spring Street.
  -133, -119, -107, -95, -78.5, -66.5, -54, 2.6,
];

/** The street they line, as named in the map data. */
export const MAIN = 'East Main Street';
/** How far behind the curb's face a tree stands: the middle of its grate (metres). */
export const BEHIND_CURB = 1.1;
/** A grate is this wide each way, and this thick. */
export const GRATE_SIZE = 1.2;
const GRATE_THICK = 0.05;
/** Young trees, planted in 2024: a little over two storeys tall, with a small round crown. */
const HEIGHT = [4.4, 5.4];
const RADIUS = [1.3, 1.7];
/** Cast iron, gone dark. */
const GRATE_COLOUR = '#4b4741';

/** Where a street tree stands, and which way its grate's sides run. */
export interface StreetTree {
  x: number;
  z: number;
  /** the street's direction there, as an angle about the up axis */
  heading: number;
}

/**
 * Where each of Main Street's trees stands: on the north sidewalk, a step behind the curb,
 * following the street as it bends. A tree beyond the street's ends is left out.
 */
export function streetTreePlaces(roads: readonly MapRoad[]): StreetTree[] {
  const main = roads.filter((r) => r.n === MAIN && r.k !== 'path');
  const places: StreetTree[] = [];
  for (const x of MAIN_STREET_TREES) {
    const at = mainAt(main, x);
    if (!at) continue;
    // The north side: the side facing smaller z, whichever way the line was drawn.
    let nx = at.dz, nz = -at.dx;
    if (nz > 0) {
      nx = -nx;
      nz = -nz;
    }
    const out = at.width / 2 + BEHIND_CURB;
    places.push({ x: at.x + nx * out, z: at.z + nz * out, heading: Math.atan2(at.dx, at.dz) });
  }
  return places;
}

/** The point on Main's middle line at this x, its direction there and its width. */
export function mainAt(main: readonly MapRoad[], x: number): { x: number; z: number; dx: number; dz: number; width: number } | null {
  for (const road of main) {
    const p = road.p;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [ax, az, bx, bz] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
      if (ax === bx || x < Math.min(ax, bx) || x > Math.max(ax, bx)) continue;
      const t = (x - ax) / (bx - ax);
      const length = Math.hypot(bx - ax, bz - az);
      return { x, z: az + (bz - az) * t, dx: (bx - ax) / length, dz: (bz - az) / length, width: road.w };
    }
  }
  return null;
}

/** The street trees as tree spots, to be planted with the rest (each with its own seeded size and shade). */
export function streetTreeSpots(places: readonly StreetTree[], groundAt: (x: number, z: number) => number): TreeSpot[] {
  const rand = seededRandom(2024);
  return places.map(({ x, z }) => ({
    x,
    z,
    y: groundAt(x, z),
    height: HEIGHT[0] + (HEIGHT[1] - HEIGHT[0]) * rand(),
    radius: RADIUS[0] + (RADIUS[1] - RADIUS[0]) * rand(),
    conifer: false,
    shade: rand(),
  }));
}

/** The square iron grate at the foot of each street tree, flush with the sidewalk. */
export function buildTreeGrates(places: readonly StreetTree[], groundAt: (x: number, z: number) => number): THREE.InstancedMesh {
  const material = new THREE.MeshLambertMaterial({ color: GRATE_COLOUR, flatShading: true });
  paintedFinish(material);
  const grates = new THREE.InstancedMesh(new THREE.BoxGeometry(GRATE_SIZE, GRATE_THICK, GRATE_SIZE), material, places.length);
  grates.name = 'tree-grates';
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  places.forEach(({ x, z, heading }, k) => {
    q.setFromAxisAngle(up, heading);
    m.compose(new THREE.Vector3(x, groundAt(x, z) + 0.02, z), q, one);
    grates.setMatrixAt(k, m);
  });
  grates.receiveShadow = true;
  return grates;
}
