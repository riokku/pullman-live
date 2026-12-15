import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapData } from './data';
import { Part } from './drive/streetKit';
import { streetSpot } from './hydrantsAndPostBoxes';
import { paintedFinish } from './storybook';
import { seeded } from './trails';
import { box } from './vehicleKit';

/**
 * The picnic tables and fire pits OpenStreetMap maps around Pullman (decision 0078): wooden
 * picnic tables with their benches joined on, a green metal one where it's mapped as metal,
 * and fire pits ringed with stones, with ash and a few charred logs in the middle.
 */

/** A picnic table's length and its width across the benches (metres). */
export const TABLE_LENGTH = 1.8;
export const TABLE_WIDTH = 1.75;
/** A fire pit mapped only as a point is this wide across (metres). */
export const SMALL_PIT = 1.5;
/** Stones round a fire pit are about this far apart (metres). */
const STONE_EVERY = 0.32;
/** A table turns to line up with a path or street this close (metres). */
const LINE_UP_WITHIN = 15;

const WOOD = ['#a8774a', '#956640'];
const WOOD_DARK = '#7a5235';
const METAL = '#3f6b4e';
const METAL_DARK = '#2f523b';
const STONES = ['#9c968c', '#8a8479', '#aaa397', '#7f7a71'];
const ASH = '#4a4541';
const CHAR = '#2e2925';

/** Where a picnic table stands, which way it runs (`heading` turns its length from x), and whether it's metal. */
export interface TableSpot {
  x: number;
  z: number;
  heading: number;
  metal: boolean;
}

/** A fire pit: its middle and the ring its stones sit on. */
export interface FirePit {
  x: number;
  z: number;
  ring: [number, number][];
}

/** The direction of the nearest path or street within `LINE_UP_WITHIN` metres, as a heading, or null. */
function nearestLine(x: number, z: number, roads: MapData['roads']): number | null {
  let best = LINE_UP_WITHIN, heading: number | null = null;
  for (const { p } of roads) {
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az;
      const len2 = dx * dx + dz * dz;
      if (!len2) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d < best) { best = d; heading = Math.atan2(-dz, dx); }
    }
  }
  return heading;
}

/** Every picnic table that can be placed: stepped clear of streets and buildings, lined up with the nearest path. */
export function tableSpots(map: Pick<MapData, 'roads' | 'buildings'> & Partial<Pick<MapData, 'picnicTables'>>): TableSpot[] {
  const rand = seeded(5150);
  const spots: TableSpot[] = [];
  for (const t of map.picnicTables ?? []) {
    const spot = streetSpot(t.x, t.z, map);
    const turn = rand() * Math.PI;
    if (!spot) continue;
    spots.push({ x: spot.x, z: spot.z, heading: nearestLine(spot.x, spot.z, map.roads) ?? turn, metal: t.m === 'm' });
  }
  return spots;
}

/** Every fire pit: its mapped outline, or a small circle. */
export function firePitsOf(map: Partial<Pick<MapData, 'firePits'>>): FirePit[] {
  return (map.firePits ?? []).map((f) => {
    const ring: [number, number][] = [];
    if (f.p && f.p.length >= 8) {
      for (let i = 0; i + 1 < f.p.length; i += 2) ring.push([f.p[i], f.p[i + 1]]);
      const [a, b] = [ring[0], ring[ring.length - 1]];
      if (a[0] === b[0] && a[1] === b[1]) ring.pop();
    } else {
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        ring.push([f.x + (Math.cos(a) * SMALL_PIT) / 2, f.z + (Math.sin(a) * SMALL_PIT) / 2]);
      }
    }
    let x = 0, z = 0;
    for (const [px, pz] of ring) { x += px; z += pz; }
    return { x: x / ring.length, z: z / ring.length, ring };
  });
}

/** Circles for the car to bump in drive mode, and to keep bushes off: two along each table, one round each fire pit. */
export function picnicCircles(tables: readonly TableSpot[], pits: readonly FirePit[]): { x: number; z: number; r: number }[] {
  const circles: { x: number; z: number; r: number }[] = [];
  for (const t of tables) {
    const ux = Math.cos(t.heading), uz = -Math.sin(t.heading);
    for (const s of [-0.45, 0.45]) circles.push({ x: t.x + ux * s, z: t.z + uz * s, r: TABLE_WIDTH / 2 });
  }
  for (const p of pits) {
    let r = 0;
    for (const [x, z] of p.ring) r = Math.max(r, Math.hypot(x - p.x, z - p.z));
    circles.push({ x: p.x, z: p.z, r: r + 0.15 });
  }
  return circles;
}

/**
 * A picnic table, its length along x: a planked top on two splayed A-frame legs at each end,
 * with a bench along each side joined to the legs by a cross beam.
 */
export function tableShape(metal: boolean): THREE.BufferGeometry {
  const part = new Part();
  const top = metal ? [METAL, METAL] : WOOD, frame = metal ? METAL_DARK : WOOD_DARK;
  const length = TABLE_LENGTH, plank = length - 0.04;
  // The top: three planks a little apart.
  [-0.25, 0, 0.25].forEach((z, k) => part.add(box(plank, 0.045, 0.23, 0, 0.71, z), top[k % 2]));
  // The benches: two planks each side.
  for (const side of [-1, 1]) {
    [0.5, 0.71].forEach((z, k) => part.add(box(plank, 0.04, 0.19, 0, 0.42, side * z), top[(k + 1) % 2]));
  }
  for (const x of [-(length / 2 - 0.3), length / 2 - 0.3]) {
    // The A-frame: two legs splaying out from under the top to the ground.
    for (const side of [-1, 1]) {
      const leg = box(0.07, 0.86, 0.09, 0, 0, 0).rotateX(side * 0.62).translate(x, -0.02, -side * 0.46);
      part.add(leg, frame);
    }
    // The cross beam the benches sit on, and the bearer under the top.
    part.add(box(0.07, 0.07, TABLE_WIDTH - 0.08, x, 0.35, 0), frame);
    part.add(box(0.07, 0.06, 0.78, x, 0.65, 0), frame);
  }
  // A brace from the middle of the beams up under the top.
  part.add(box(length - 0.64, 0.05, 0.05, 0, 0.36, 0), frame);
  return part.finish(0.8);
}

/** A fire pit's stones (round its ring, nudged and sized a little at random), ash in the middle and charred logs. */
export function firePitShape(pit: FirePit, groundAt: (x: number, z: number) => number, seed: number): THREE.BufferGeometry {
  const rand = seeded(seed);
  const part = new Part();
  const base = groundAt(pit.x, pit.z);
  // The ash: a flat dark patch just over the ground, filling the ring.
  const ash: number[] = [];
  for (let i = 0; i < pit.ring.length; i++) {
    const [ax, az] = pit.ring[i], [bx, bz] = pit.ring[(i + 1) % pit.ring.length];
    const [ux, uz, vx, vz] = [ax - pit.x, az - pit.z, bx - pit.x, bz - pit.z];
    // Wound to face up (+y): with x east and z south, the turn from a to b must be clockwise seen from above.
    // Each corner just over the ground under it, so the ash doesn't sink into a slope.
    const up = (x: number, z: number) => groundAt(pit.x + x, pit.z + z) - base + 0.04;
    const [m, u, v] = [[0, up(0, 0), 0], [ux, up(ux, uz), uz], [vx, up(vx, vz), vz]];
    ash.push(...m, ...(uz * vx - ux * vz > 0 ? [...u, ...v] : [...v, ...u]));
  }
  const ashGeometry = new THREE.BufferGeometry();
  ashGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ash, 3));
  part.add(ashGeometry, ASH);
  // The stones, every STONE_EVERY metres round the ring.
  for (let i = 0; i < pit.ring.length; i++) {
    const [ax, az] = pit.ring[i], [bx, bz] = pit.ring[(i + 1) % pit.ring.length];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / STONE_EVERY));
    for (let k = 0; k < n; k++) {
      const t = k / n, x = ax + (bx - ax) * t - pit.x, z = az + (bz - az) * t - pit.z;
      const size = 0.16 + rand() * 0.08;
      const y = groundAt(pit.x + x, pit.z + z) - base;
      const stone = new THREE.IcosahedronGeometry(size, 0).scale(1, 0.7, 1).rotateY(rand() * Math.PI).translate(x, y + size * 0.35, z);
      part.add(stone, STONES[Math.floor(rand() * STONES.length)]);
    }
  }
  // Three charred logs, crossing in the middle.
  for (let k = 0; k < 3; k++) {
    const log = new THREE.CylinderGeometry(0.06, 0.07, 0.75, 6).rotateZ(Math.PI / 2).rotateY((k / 3) * Math.PI + rand() * 0.4).translate(0, 0.08 + k * 0.05, 0);
    part.add(log, CHAR);
  }
  return part.finish(0.4).translate(pit.x, base, pit.z);
}

function painted(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(material);
  return material;
}

/** The picnic tables and fire pits, ready to add to the scene. */
export function buildPicnicTablesAndFirePits(tables: readonly TableSpot[], pits: readonly FirePit[], groundAt: (x: number, z: number) => number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'picnic-tables-and-fire-pits';
  const pieces: THREE.BufferGeometry[] = [];
  const shapes = { wood: tableShape(false), metal: tableShape(true) };
  for (const t of tables) {
    pieces.push((t.metal ? shapes.metal : shapes.wood).clone().rotateY(t.heading).translate(t.x, groundAt(t.x, t.z), t.z));
  }
  pits.forEach((pit, i) => pieces.push(firePitShape(pit, groundAt, 700 + i)));
  if (!pieces.length) return group;
  const mesh = new THREE.Mesh(mergeGeometries(pieces), painted());
  mesh.name = 'picnic-tables-and-fire-pits';
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}
