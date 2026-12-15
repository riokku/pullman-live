import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BENCH_LENGTH, benchShape } from './benches';
import type { FlatPoints, MapBarrier, MapData } from './data';
import { Part } from './drive/streetKit';
import { streetSpot } from './hydrantsAndPostBoxes';
import { paintedFinish } from './storybook';
import { box } from './vehicleKit';

/**
 * The dog parks and benches OpenStreetMap maps around Pullman (decision 0080). Both dog parks
 * are small fenced runs beside apartment buildings, bare trodden ground in the aerial photo: each
 * gets a chain-link fence round its outline with a gate on the side nearest a path, and a green
 * dog-waste bag station inside the gate. The benches stand where they're mapped, facing the
 * nearest path: downtown's bench where it has a back, a plain wooden one where the map says not.
 */

/** A dog run's fence is this tall (metres): low enough to see over, high enough to keep a dog in. */
export const RUN_FENCE_HEIGHT = 1.2;
/** The gate across the gap left in the fence (metres). */
export const GATE_WIDTH = 1.2;
/** A bench turns to face a path or street this close (metres). */
const FACE_WITHIN = 20;
/** How far the car keeps from a bench's middle, and from a bag station (metres). */
export const BENCH_REACH = 0.55;
export const STATION_REACH = 0.3;

const GALVANISED = '#a7acae';
const GALVANISED_DARK = '#8c9194';
const STATION_GREEN = '#2f6b43';
const BAG_BOX = '#cfd6cf';
const BIN = '#3a3f3c';
const PLANK = ['#9a7652', '#8a6847'];
const LEG = '#3b3f44';

/** Where a bench stands, which way its seat faces (`heading` turns +z), and whether it has a back. */
export interface BenchSpot {
  x: number;
  z: number;
  heading: number;
  back: boolean;
}

/** A dog run: its fence (an open line, leaving the gate's gap), its gate, and its bag station. */
export interface DogRun {
  fence: MapBarrier;
  /** The gate's middle, and the direction along the fence (radians from +x towards +z). */
  gate: { x: number; z: number; along: number };
  /** The bag station, just inside the gate. */
  station: { x: number; z: number; heading: number };
}

/** The nearest point on any path or street to (x, z) within `reach`, or null. */
function nearestOnRoads(x: number, z: number, roads: MapData['roads'], reach: number): { x: number; z: number; d: number } | null {
  let best: { x: number; z: number; d: number } | null = null;
  for (const { p } of roads) {
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az;
      const len2 = dx * dx + dz * dz;
      if (!len2) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
      const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
      if (d < reach && (!best || d < best.d)) best = { x: px, z: pz, d };
    }
  }
  return best;
}

/** Every bench that can be placed: stepped clear of streets and out of buildings, facing the nearest path. */
export function parkBenchSpots(map: Pick<MapData, 'roads' | 'buildings'> & Partial<Pick<MapData, 'benches'>>): BenchSpot[] {
  const spots: BenchSpot[] = [];
  for (const b of map.benches ?? []) {
    const spot = streetSpot(b.x, b.z, map);
    if (!spot) continue;
    const near = nearestOnRoads(spot.x, spot.z, map.roads, FACE_WITHIN);
    const heading = near && near.d > 1e-6 ? Math.atan2(near.x - spot.x, near.z - spot.z) : spot.heading;
    spots.push({ x: spot.x, z: spot.z, heading, back: b.n !== 1 });
  }
  return spots;
}

/** The outline as a list of corners, without the closing repeat of the first. */
function corners(outline: FlatPoints): [number, number][] {
  const ring: [number, number][] = [];
  for (let i = 0; i + 1 < outline.length; i += 2) ring.push([outline[i], outline[i + 1]]);
  const [a, b] = [ring[0], ring[ring.length - 1]];
  if (ring.length > 1 && a[0] === b[0] && a[1] === b[1]) ring.pop();
  return ring;
}

/**
 * A dog run's fence, gate and bag station: the gate goes on the side nearest a path or street,
 * at the point of the outline closest to it, and the fence runs the rest of the way round.
 */
export function dogRun(outline: FlatPoints, roads: MapData['roads']): DogRun | null {
  const ring = corners(outline);
  if (ring.length < 3) return null;
  let cx = 0, cz = 0;
  for (const [x, z] of ring) { cx += x; cz += z; }
  cx /= ring.length; cz /= ring.length;
  // The point on each side closest to a path or street; the gate goes on the closest of all.
  let best = { side: 0, t: 0.5, d: Infinity };
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    const length = Math.hypot(bx - ax, bz - az);
    if (length < GATE_WIDTH + 0.6) return;
    for (let k = 1; k < 10; k++) {
      const t = k / 10, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const near = nearestOnRoads(x, z, roads, 60);
      const d = near ? near.d : 60;
      if (d < best.d) best = { side: i, t, d };
    }
  });
  if (!Number.isFinite(best.d)) return null;
  const [ax, az] = ring[best.side], [bx, bz] = ring[(best.side + 1) % ring.length];
  const length = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / length, uz = (bz - az) / length;
  // Keep the gate clear of the corners.
  const middle = Math.min(length - GATE_WIDTH / 2 - 0.3, Math.max(GATE_WIDTH / 2 + 0.3, best.t * length));
  const gx = ax + ux * middle, gz = az + uz * middle;
  // The fence: from the far side of the gate, round every corner, back to the near side of it.
  const p: number[] = [gx + ux * GATE_WIDTH / 2, gz + uz * GATE_WIDTH / 2];
  for (let k = 1; k <= ring.length; k++) p.push(...ring[(best.side + k) % ring.length]);
  p.push(gx - ux * GATE_WIDTH / 2, gz - uz * GATE_WIDTH / 2);
  // The bag station: a little inside the gate, to one side of it, facing the gate.
  let nx = -uz, nz = ux;
  if ((cx - gx) * nx + (cz - gz) * nz < 0) { nx = -nx; nz = -nz; }
  // On whichever side of the gate has more fence, so it isn't squeezed into a corner.
  const toward = middle < length / 2 ? 1 : -1;
  const sx = gx + nx * 0.6 + ux * toward * (GATE_WIDTH / 2 + 0.5), sz = gz + nz * 0.6 + uz * toward * (GATE_WIDTH / 2 + 0.5);
  return {
    fence: { k: 'chain', p, h: RUN_FENCE_HEIGHT },
    gate: { x: gx, z: gz, along: Math.atan2(uz, ux) },
    station: { x: sx, z: sz, heading: Math.atan2(-nx, -nz) },
  };
}

/** Every dog run that can be laid out. */
export function dogRuns(map: Pick<MapData, 'roads'> & Partial<Pick<MapData, 'dogParks'>>): DogRun[] {
  return (map.dogParks ?? []).map((outline) => dogRun(outline, map.roads)).filter((run): run is DogRun => run !== null);
}

/** Whether (x, z) is inside any of the dog parks' outlines. */
export function inDogPark(x: number, z: number, outlines: readonly FlatPoints[]): boolean {
  return outlines.some((p) => {
    let inside = false;
    for (let i = 0, j = p.length - 2; i + 1 < p.length; j = i, i += 2) {
      const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  });
}

/** Circles for the car to bump in drive mode, and to keep bushes off: one per bench, gate post and bag station. */
export function dogParkAndBenchCircles(benches: readonly BenchSpot[], runs: readonly DogRun[]): { x: number; z: number; r: number }[] {
  const circles: { x: number; z: number; r: number }[] = [];
  for (const b of benches) {
    const ux = Math.cos(b.heading), uz = -Math.sin(b.heading);
    for (const s of [-0.45, 0.45]) circles.push({ x: b.x + ux * s, z: b.z + uz * s, r: BENCH_REACH });
  }
  for (const run of runs) {
    const ux = Math.cos(run.gate.along), uz = Math.sin(run.gate.along);
    for (const s of [-1, 1]) circles.push({ x: run.gate.x + ux * s * GATE_WIDTH / 2, z: run.gate.z + uz * s * GATE_WIDTH / 2, r: 0.12 });
    circles.push({ x: run.station.x, z: run.station.z, r: STATION_REACH });
  }
  return circles;
}

/** A backless park bench: two thick planks on two dark metal legs, its length along x. */
export function backlessBenchShape(): THREE.BufferGeometry {
  const part = new Part();
  const length = BENCH_LENGTH;
  for (const x of [-(length / 2 - 0.25), length / 2 - 0.25]) {
    part.add(box(0.08, 0.4, 0.36, x, 0, 0), LEG);
    part.add(box(0.12, 0.03, 0.44, x, 0, 0), LEG);
  }
  [-0.1, 0.1].forEach((z, k) => part.add(box(length, 0.06, 0.18, 0, 0.4, z), PLANK[k]));
  return part.finish(0.5);
}

/** A chain-link gate, `GATE_WIDTH` wide along x, between two posts, shut. */
export function gateShape(): THREE.BufferGeometry {
  const part = new Part();
  const h = RUN_FENCE_HEIGHT, half = GATE_WIDTH / 2;
  for (const x of [-half, half]) part.add(box(0.09, h + 0.15, 0.09, x, -0.1, 0), GALVANISED_DARK);
  const inner = GATE_WIDTH - 0.16;
  // The frame and a cross brace, with the mesh as a pale panel.
  for (const y of [0.08, h - 0.06]) part.add(box(inner, 0.04, 0.04, 0, y, 0), GALVANISED);
  for (const x of [-inner / 2, inner / 2]) part.add(box(0.04, h - 0.1, 0.04, x, 0.08, 0), GALVANISED);
  part.add(box(Math.hypot(inner, h - 0.14), 0.03, 0.03, 0, 0, 0).rotateZ(Math.atan2(h - 0.14, inner)).translate(0, h / 2, 0), GALVANISED);
  part.add(box(inner, h - 0.14, 0.01, 0, 0.1, 0), '#c4c9c9');
  // The latch.
  part.add(box(0.1, 0.06, 0.08, half - 0.12, h * 0.75, 0), GALVANISED_DARK);
  return part.finish(h);
}

/** A dog-waste bag station: a green post with a sign, a bag dispenser and a small bin, facing +z. */
export function bagStationShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(box(0.07, 1.55, 0.07, 0, -0.1, 0), STATION_GREEN);
  part.add(box(0.3, 0.24, 0.02, 0, 1.2, 0.05), STATION_GREEN);
  part.add(box(0.22, 0.14, 0.025, 0, 1.25, 0.065), '#e8ece6');
  part.add(box(0.16, 0.22, 0.1, 0, 0.88, 0.09), BAG_BOX);
  part.add(box(0.26, 0.4, 0.22, 0, 0, 0.2), BIN);
  part.add(box(0.28, 0.04, 0.24, 0, 0.4, 0.2), STATION_GREEN);
  return part.finish(1.4);
}

function painted(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(material);
  return material;
}

/** The benches, the dog runs' gates and their bag stations, ready to add to the scene (the fences are drawn with the town's others). */
export function buildDogParksAndBenches(benches: readonly BenchSpot[], runs: readonly DogRun[], groundAt: (x: number, z: number) => number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'dog-parks-and-benches';
  const shapes = { back: benchShape(), backless: backlessBenchShape(), gate: gateShape(), station: bagStationShape() };
  const pieces: THREE.BufferGeometry[] = [];
  for (const b of benches) pieces.push((b.back ? shapes.back : shapes.backless).clone().rotateY(b.heading).translate(b.x, groundAt(b.x, b.z), b.z));
  for (const run of runs) {
    pieces.push(shapes.gate.clone().rotateY(-run.gate.along).translate(run.gate.x, groundAt(run.gate.x, run.gate.z), run.gate.z));
    pieces.push(shapes.station.clone().rotateY(run.station.heading).translate(run.station.x, groundAt(run.station.x, run.station.z), run.station.z));
  }
  if (!pieces.length) return group;
  const mesh = new THREE.Mesh(mergeGeometries(pieces), painted());
  mesh.name = 'dog-parks-and-benches';
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}
