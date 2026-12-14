import * as THREE from 'three';
import type { MapBuilding } from './data';
import { Part } from './drive/streetKit';
import { paintedFinish } from './storybook';
import { seededRandom } from './random';
import { BENCH_FROM_WALL, type BenchPlace } from './benches';

/**
 * Downtown's bike racks. A photo of the rebuilt Main Street shows bikes locked to a rack beside a
 * bench, by the shopfronts. So beside every other bench there's a pair of black hoops, standing out
 * from the wall, and most have a bike leaning on them. See docs/decisions/0043-bike-racks.md.
 */

/** How far along the wall from the bench's middle the first hoop stands, and the gap to the second (metres). */
export const FIRST_HOOP = 1.9;
export const HOOP_GAP = 0.9;
/** How far the middle of a hoop stands out from the wall. */
export const HOOP_FROM_WALL = 1.05;
/** A hoop's size: this long (out from the wall) and this tall. */
export const HOOP_LENGTH = 0.7;
export const HOOP_HEIGHT = 0.8;
/** How far a locked bike reaches either way from its hoop's middle. */
export const BIKE_REACH = 0.86;
/** Keep at least this far from a street tree or lamp post (metres). */
export const CLEAR_OF_THINGS = 1.5;

/** Where a hoop stands, and which way it runs: `heading` turns it so it runs (along its +z) out from the wall. */
export interface HoopPlace {
  x: number;
  z: number;
  heading: number;
  /** Whether a bike is locked to it. */
  bike: boolean;
  /** Which colour the bike is, if one is. */
  colour: number;
}

function inside(p: readonly number[], x: number, z: number): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  }
  return hit;
}

/**
 * The hoops beside every other bench: two of them, on whichever side of the bench has a shop wall
 * behind them and keeps clear of the street trees and lamp posts (left out if neither does).
 */
export function hoopPlaces(
  benches: readonly BenchPlace[],
  buildings: readonly MapBuilding[],
  trees: readonly { x: number; z: number }[],
  lamps: readonly { x: number; z: number }[],
): HoopPlace[] {
  const things = [...trees, ...lamps];
  const rand = seededRandom(4450);
  const hoops: HoopPlace[] = [];
  benches.forEach((bench, i) => {
    if (i % 2 === 1) return;
    // Out of the wall towards the street, and along the wall.
    const nx = Math.sin(bench.heading), nz = Math.cos(bench.heading);
    const ux = Math.cos(bench.heading), uz = -Math.sin(bench.heading);
    const wallX = bench.x - nx * BENCH_FROM_WALL, wallZ = bench.z - nz * BENCH_FROM_WALL;
    const near = buildings.filter(({ p }) => Math.abs(p[0] - bench.x) < 60 && Math.abs(p[1] - bench.z) < 60);
    for (const side of [1, -1]) {
      const spots = [FIRST_HOOP, FIRST_HOOP + HOOP_GAP].map((along) => ({
        x: wallX + ux * along * side + nx * HOOP_FROM_WALL,
        z: wallZ + uz * along * side + nz * HOOP_FROM_WALL,
        behindX: wallX + ux * along * side - nx * 0.3,
        behindZ: wallZ + uz * along * side - nz * 0.3,
      }));
      const inBuilding = (x: number, z: number) => near.some(({ p }) => inside(p, x, z));
      const bikeFits = (s: { x: number; z: number }) => [-BIKE_REACH, 0, BIKE_REACH].every((out) => !inBuilding(s.x + nx * out, s.z + nz * out));
      const ok = spots.every((s) => inBuilding(s.behindX, s.behindZ) && bikeFits(s) && things.every((t) => Math.hypot(t.x - s.x, t.z - s.z) >= CLEAR_OF_THINGS));
      if (!ok) continue;
      for (const s of spots) hoops.push({ x: s.x, z: s.z, heading: bench.heading, bike: rand() < 0.6, colour: Math.floor(rand() * BIKE_COLOURS.length) });
      break;
    }
  });
  return hoops;
}

const IRON = '#26282d';
export const BIKE_COLOURS = ['#c8423a', '#1f8a86', '#2b4a8c', '#e0b23a', '#e9e4da', '#5b8a3c'];
const TYRE = '#1d1d1f';
const SADDLE = '#2e2a28';
const STEEL = '#9a9ea6';

/** A tube along a path, `radius` thick. */
function tube(points: THREE.Vector3[], radius: number, segments = 16): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 6, false);
}

/** A rod from one point to another. */
function rod(a: THREE.Vector3, b: THREE.Vector3, radius: number): THREE.BufferGeometry {
  const length = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(radius, radius, length, 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** A hoop: an upside-down U of black tube, running along z, on two little foot plates. */
export function hoopShape(): THREE.BufferGeometry {
  const part = new Part();
  const half = HOOP_LENGTH / 2, r = 0.2;
  const path: THREE.Vector3[] = [new THREE.Vector3(0, 0, -half), new THREE.Vector3(0, HOOP_HEIGHT - r, -half)];
  for (let k = 1; k < 8; k++) {
    const a = Math.PI - (k / 8) * Math.PI;
    path.push(new THREE.Vector3(0, HOOP_HEIGHT - r + Math.sin(a) * r, Math.cos(a) * (half)));
  }
  path.push(new THREE.Vector3(0, HOOP_HEIGHT - r, half), new THREE.Vector3(0, 0, half));
  part.add(tube(path, 0.028, 24), IRON);
  for (const z of [-half, half]) part.add(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 8).translate(0, 0.01, z), IRON);
  return part.finish(1);
}

/** A bike, running along z, wheels on the ground: a diamond frame in `colour`, black tyres, a saddle and bars. */
export function bikeShape(colour: string): THREE.BufferGeometry {
  const part = new Part();
  const wheel = 0.34, back = -0.52, front = 0.52;
  for (const z of [back, front]) {
    part.add(new THREE.TorusGeometry(wheel, 0.03, 5, 16).rotateY(Math.PI / 2).translate(0, wheel, z), TYRE);
    part.add(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 6).rotateZ(Math.PI / 2).translate(0, wheel, z), STEEL);
  }
  const v = (y: number, z: number) => new THREE.Vector3(0, y, z);
  const bottom = v(0.32, -0.02), seat = v(0.82, -0.2), head = v(0.8, 0.36);
  for (const [a, b] of [[bottom, seat], [seat, head], [bottom, head], [bottom, v(wheel, back)], [seat, v(wheel, back)], [head, v(wheel, front)]]) part.add(rod(a, b, 0.025), colour);
  // The saddle, the seat post, the stem and the handlebars.
  part.add(rod(seat, v(0.9, -0.23), 0.015), STEEL);
  part.add(new THREE.BoxGeometry(0.1, 0.05, 0.24).translate(0, 0.93, -0.22), SADDLE);
  part.add(rod(head, v(0.96, 0.33), 0.018), STEEL);
  part.add(rod(new THREE.Vector3(-0.24, 0.97, 0.31), new THREE.Vector3(0.24, 0.97, 0.31), 0.018), STEEL);
  for (const x of [-0.24, 0.24]) part.add(new THREE.CylinderGeometry(0.024, 0.024, 0.1, 6).rotateZ(Math.PI / 2).translate(x, 0.97, 0.31), TYRE);
  return part.finish(1);
}

/** Every hoop, and the bikes locked to them, as instanced meshes standing on the sidewalk. */
export function buildBikeRacks(hoops: readonly HoopPlace[], groundAt: (x: number, z: number) => number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'bike-racks';
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(material);
  const place = (h: HoopPlace, sideways: number) => {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), h.heading);
    const off = new THREE.Vector3(sideways, 0, 0).applyQuaternion(q);
    return new THREE.Matrix4().compose(new THREE.Vector3(h.x + off.x, groundAt(h.x, h.z) + 0.015, h.z + off.z), q, new THREE.Vector3(1, 1, 1));
  };
  const hoopMesh = new THREE.InstancedMesh(hoopShape(), material, hoops.length);
  hoops.forEach((h, i) => hoopMesh.setMatrixAt(i, place(h, 0)));
  hoopMesh.name = 'bike-rack-hoops';
  group.add(hoopMesh);
  BIKE_COLOURS.forEach((colour, c) => {
    const these = hoops.filter((h) => h.bike && h.colour === c);
    if (!these.length) return;
    const bikes = new THREE.InstancedMesh(bikeShape(colour), material, these.length);
    // Locked to the hoop's side, leaning on it a touch.
    these.forEach((h, i) => bikes.setMatrixAt(i, place(h, 0.13)));
    bikes.name = `bikes-${c}`;
    group.add(bikes);
  });
  return group;
}
