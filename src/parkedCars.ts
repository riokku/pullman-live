import * as THREE from 'three';
import type { FlatPoints, MapData } from './data';
import { distanceToSegment, SpatialGrid, stretchGrid } from './lines';
import { insideRing, SPACE_WIDTH, type SpaceLine } from './parkingLots';
import { seededRandom } from './random';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';
import { paintByInstance } from './trafficCars';

/**
 * Cars standing in the parking lots' painted spaces: decoration, not live. How full each lot is,
 * where in it the cars bunch up, and their colours are estimated from aerial photos (looked at,
 * never copied). See docs/decisions/0208-parked-cars.md.
 */

/** One painted space: its middle, which way is in (away from the aisle), and how long it is (metres). */
export interface ParkingSpace { x: number; z: number; inX: number; inZ: number; length: number }

/** A car in a space: where, which way it faces (0 is +z), its look (saloon, hatchback or pickup, as `TRAFFIC_CARS`) and colour. */
export interface ParkedCar { x: number; z: number; heading: number; look: number; colour: string; /** Not drawn further off than this (m), if given. */ within?: number; /** How far the paving it stands on is over the ground (m), if not a lot's. */ lift?: number }

/** The size every car is drawn (metres), as the traffic's. */
export const PARKED_LENGTH = 4.4;
export const PARKED_WIDTH = 1.8;
/** The lots float this far over the ground (as `parkingLots.ts` lays them). */
const LOT_LIFT = 0.03;

/** The spaces between neighbouring lines: two side by side, a space's width apart, running the same way (square to the aisle or slanted). */
export function parkingSpaces(lines: readonly SpaceLine[]): ParkingSpace[] {
  const starts = new SpatialGrid<SpaceLine>(4);
  for (const l of lines) starts.add(l.x0 - 0.3, l.z0 - 0.3, l.x0 + 0.3, l.z0 + 0.3, l);
  const spaces: ParkingSpace[] = [];
  for (const l of lines) {
    const length = Math.hypot(l.x1 - l.x0, l.z1 - l.z0);
    const inX = (l.x1 - l.x0) / length, inZ = (l.z1 - l.z0) / length;
    // The next line along, always to the same hand, so each space is found once.
    const nx = l.x0 + (l.next?.x ?? -inZ * SPACE_WIDTH), nz = l.z0 + (l.next?.z ?? inX * SPACE_WIDTH);
    const next = starts.at(nx, nz).find((o) => {
      const reach = Math.hypot(o.x1 - o.x0, o.z1 - o.z0);
      return Math.hypot(o.x0 - nx, o.z0 - nz) < 0.3 && ((o.x1 - o.x0) * inX + (o.z1 - o.z0) * inZ) / reach > 0.995;
    });
    if (!next) continue;
    const short = Math.min(length, Math.hypot(next.x1 - next.x0, next.z1 - next.z0));
    // A car wouldn't fit in the shortened spaces.
    if (short < PARKED_LENGTH + 0.1) continue;
    spaces.push({ x: (l.x0 + l.x1 + next.x0 + next.x1) / 4, z: (l.z0 + l.z1 + next.z0 + next.z1) / 4, inX, inZ, length: short });
  }
  return spaces;
}

/**
 * How full the lots looked in the aerial photos (0 to 1), by eye, within `r` metres of a point;
 * the first that holds a place counts. Anywhere else is `USUALLY` full.
 */
export const LOT_FULLNESS: readonly { name: string; x: number; z: number; r: number; full: number }[] = [
  { name: 'North Fairway Road lot', x: 1576, z: -545, r: 90, full: 0.68 },
  { name: 'Beasley Coliseum lot, by the door', x: 1540, z: -350, r: 50, full: 0.75 },
  { name: 'Beasley Coliseum lot', x: 1478, z: -306, r: 90, full: 0.25 },
  { name: 'Forest Way, the lower rows', x: 1200, z: 775, r: 65, full: 0.45 },
  { name: 'Forest Way, the upper rows', x: 1200, z: 690, r: 90, full: 0.12 },
  { name: 'the full lot by the new building', x: 735, z: 245, r: 40, full: 0.85 },
  { name: 'South Grand shops', x: -307, z: 1833, r: 110, full: 0.15 },
  { name: 'the big store on the north side', x: 1130, z: -2210, r: 130, full: 0.07 },
  { name: 'Bishop Boulevard corner', x: 820, z: 1687, r: 80, full: 0.4 },
  { name: 'the new lot in the research park', x: 723, z: -1700, r: 110, full: 0.01 },
  { name: 'the campus lot by the hedge', x: 1430, z: 181, r: 65, full: 0.12 },
  { name: 'the big store on the south side, by the shop', x: 75, z: 2003, r: 52, full: 0.5 },
  { name: 'the big store on the south side, by the shop, further along', x: 150, z: 2003, r: 45, full: 0.5 },
  { name: 'the big store on the south side, the far rows', x: 165, z: 1925, r: 150, full: 0.1 },
  { name: 'the research park, south lot', x: 684, z: -1811, r: 78, full: 0.01 },
  { name: 'the research park, east lot', x: 966, z: -1748, r: 72, full: 0.01 },
  { name: 'the north side office lot', x: 875, z: -2128, r: 75, full: 0.03 },
  { name: 'the south side store by the garden yard', x: -107, z: 2132, r: 78, full: 0.01 },
  { name: 'the school front lot', x: -165, z: 1386, r: 80, full: 0.02 },
  { name: 'the long lot by the creek', x: 986, z: 1972, r: 135, full: 0.01 },
  { name: 'the golf course lot', x: 2602, z: -853, r: 82, full: 0.75 },
  { name: 'the lawn lot', x: 649, z: 1523, r: 52, full: 0.2 },
  { name: 'the south side school, west lot', x: 463, z: 2004, r: 60, full: 0.01 },
  { name: 'the south side school, east lot', x: 610, z: 1985, r: 55, full: 0.02 },
  { name: 'the green-roofed building', x: 428, z: 1868, r: 48, full: 0.35 },
  { name: 'the twin offices', x: 1258, z: -2399, r: 76, full: 0.01 },
  { name: 'the lot beside the playing field', x: 1404, z: -1065, r: 46, full: 0.35 },
  { name: 'the lot by the turning circle', x: 816, z: -2378, r: 55, full: 0.01 },
  { name: 'the lot at the bend', x: 848, z: -2287, r: 42, full: 0.01 },
  { name: 'the three-sided campus lot', x: 1246, z: 159, r: 33, full: 0.06 },
  { name: 'the Grand Avenue lot', x: -433, z: 287, r: 38, full: 0.12 },
  { name: 'the long white building, west rows', x: 1165, z: -1905, r: 60, full: 0.01 },
  { name: 'the long white building, east rows', x: 1255, z: -1900, r: 45, full: 0.01 },
  { name: 'the South Grand corner lot', x: -62, z: 1739, r: 66, full: 0.45 },
  { name: 'the solar roof building', x: -398, z: 1164, r: 105, full: 0.2 },
  { name: 'the apartments with grass frames', x: 1959, z: -1306, r: 62, full: 0.5 },
  { name: 'the apartments with a green wedge', x: 2161, z: -1307, r: 54, full: 0.5 },
  { name: 'the slanting lot', x: 1570, z: -2191, r: 60, full: 0.01 },
  { name: 'the south side overflow lots', x: 730, z: 2089, r: 76, full: 0.01 },
  { name: 'the high school curved lot', x: -779, z: -1879, r: 98, full: 0.03 },
  { name: 'the lot by the railway', x: 359, z: 116, r: 65, full: 0.05 },
  { name: 'the lot east of the roundabout', x: 742, z: -1894, r: 50, full: 0.03 },
  { name: "College Hill's freshly painted lot", x: -6, z: -90, r: 25, full: 0.1 },
  { name: "College Hill's concrete lot", x: 354, z: -74, r: 30, full: 0.2 },
  { name: "College Hill's walled lot", x: 835, z: -307, r: 25, full: 0.05 },
  { name: "College Hill's student lots", x: 330, z: -330, r: 310, full: 0.7 },
];
export const USUALLY = 0.33;

export function lotFullness(x: number, z: number): number {
  return LOT_FULLNESS.find((l) => Math.hypot(x - l.x, z - l.z) < l.r)?.full ?? USUALLY;
}

/** The colours cars come in, with their share: mostly white, silver, grey and black, as in the photos. */
export const PARKED_COLOURS: readonly (readonly [string, number])[] = [
  ['#eceae4', 0.32], ['#b4b8bc', 0.16], ['#6c727a', 0.14], ['#262a30', 0.22],
  ['#96343a', 0.07], ['#2f5284', 0.05], ['#a8977c', 0.025], ['#d9a92e', 0.015],
];
/** The looks' shares: saloon, hatchback, pickup. */
const LOOKS = [0.4, 0.38, 0.22];
/** This many in a hundred back in. */
const BACKED_IN = 0.15;
/** Cars bunch up in patches about this wide (metres). */
const BUNCH = 22;

/** Which of a list of shares a number from 0 to 1 falls in. */
export function shareAt(shares: readonly number[], at: number): number {
  let sum = 0;
  for (let i = 0; i < shares.length; i++) if (at < (sum += shares[i])) return i;
  return shares.length - 1;
}

/** Soft patches over town, 0 to 1. */
function patches(x: number, z: number): number {
  const corner = (i: number, j: number) => seededRandom(Math.imul(i, 73856093) ^ Math.imul(j, 19349663))();
  const u = x / BUNCH, v = z / BUNCH, i = Math.floor(u), j = Math.floor(v);
  const s = (t: number) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j);
  return (corner(i, j) * (1 - a) + corner(i + 1, j) * a) * (1 - b) + (corner(i, j + 1) * (1 - a) + corner(i + 1, j + 1) * a) * b;
}

/** Which spaces a car can stand in: clear of round things (trunks, posts), the raised islands and any path across the lot. */
export function clearSpaces(round: readonly { x: number; z: number; r: number }[], islands: readonly FlatPoints[], roads: MapData['roads']): (x: number, z: number, inX: number, inZ: number) => boolean {
  const things = new SpatialGrid<{ x: number; z: number; r: number }>(10);
  const half = PARKED_LENGTH / 2, side = PARKED_WIDTH / 2;
  for (const t of round) {
    const reach = t.r + half + side;
    things.add(t.x - reach, t.z - reach, t.x + reach, t.z + reach, t);
  }
  const raised = new SpatialGrid<FlatPoints>(20);
  for (const ring of islands) {
    const xs = ring.filter((_, i) => i % 2 === 0), zs = ring.filter((_, i) => i % 2 === 1);
    raised.add(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), ring);
  }
  const paths = stretchGrid(roads.flatMap((r, owner) => (r.k === 'path' ? [{ p: r.p, half: r.w / 2 + side, owner }] : [])));
  return (x, z, inX, inZ) => {
    if (things.at(x, z).some((t) => distanceToSegment(t.x, t.z, x - inX * half, z - inZ * half, x + inX * half, z + inZ * half) < t.r + side)) return false;
    // (Its ends drawn in a little: a car's nose may just touch the curb.)
    return [0.3 - half, 0, half - 0.3].every((d) => {
      const px = x + inX * d, pz = z + inZ * d;
      return paths.at(px, pz).every((s) => distanceToSegment(px, pz, s.x0, s.z0, s.x1, s.z1) > s.half) &&
        !raised.at(px, pz).some((ring) => insideRing(px, pz, ring));
    });
  };
}

/**
 * Parks the cars: each space is taken or not by how full its lot is and whether it's in a busy
 * patch, if it's clear of trees, posts and paths. Every visitor sees the same cars.
 * @param share how many of them to keep (0 to 1): fewer on phones
 */
export function parkCars(spaces: readonly ParkingSpace[], clear: (x: number, z: number, inX: number, inZ: number) => boolean, share = 1): ParkedCar[] {
  const rand = seededRandom(2075);
  const cars: ParkedCar[] = [];
  for (const s of spaces) {
    // Always the same number of draws, so one lot's change never moves the cars in another.
    const [taken, kept, look, colour, turned, aside, along, askew] = Array.from({ length: 8 }, rand);
    const full = lotFullness(s.x, s.z);
    // Bunching matters least in a lot that's nearly full or nearly empty.
    const chance = full + (patches(s.x, s.z) - 0.5) * 3 * full * (1 - full);
    if (taken >= chance || kept >= share || !clear(s.x, s.z, s.inX, s.inZ)) continue;
    const spare = Math.max(0, s.length - PARKED_LENGTH) / 2;
    const a = (along - 0.5) * spare, b = (aside - 0.5) * 0.3;
    cars.push({
      x: s.x + s.inX * a - s.inZ * b, z: s.z + s.inZ * a + s.inX * b,
      heading: Math.atan2(s.inX, s.inZ) + (turned < BACKED_IN ? Math.PI : 0) + (askew - 0.5) * 0.06,
      look: shareAt(LOOKS, look), colour: PARKED_COLOURS[shareAt(PARKED_COLOURS.map((c) => c[1]), colour)][0],
    });
  }
  return cars;
}

/** A car standing on the slope of its lot: its place and turn as a matrix. */
export function standingOn(car: Pick<ParkedCar, 'x' | 'z' | 'heading' | 'lift'>, groundAt: (x: number, z: number) => number, into = new THREE.Matrix4()): THREE.Matrix4 {
  const fx = Math.sin(car.heading), fz = Math.cos(car.heading), l = 1.4, w = 0.75;
  const front = groundAt(car.x + fx * l, car.z + fz * l), back = groundAt(car.x - fx * l, car.z - fz * l);
  const left = groundAt(car.x + fz * w, car.z - fx * w), right = groundAt(car.x - fz * w, car.z + fx * w);
  const forward = new THREE.Vector3(fx, (front - back) / (2 * l), fz).normalize();
  const across = new THREE.Vector3(fz, (left - right) / (2 * w), -fx).normalize();
  const up = new THREE.Vector3().crossVectors(forward, across).normalize();
  across.crossVectors(up, forward);
  return into.makeBasis(across, up, forward).setPosition(car.x, (front + back + left + right) / 4 + (car.lift ?? LOT_LIFT), car.z);
}

/** A car from far off: a painted body and roof with dark glass between, a few flat faces in all. */
export function blockCar(): THREE.BufferGeometry {
  const positions: number[] = [], normals: number[] = [], colours: number[] = [], paint: number[] = [];
  const face = (corners: number[][], colour: number, painted: number) => {
    const [a, b, c] = corners.map((p) => new THREE.Vector3(...p));
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    for (const i of corners.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
      positions.push(...corners[i]); normals.push(n.x, n.y, n.z); colours.push(colour, colour, colour); paint.push(painted);
    }
  };
  /** The sides and top of a block narrowing upwards: [half width, back, front] at each height. */
  const block = (y0: number, [w0, b0, f0]: number[], y1: number, [w1, b1, f1]: number[], side: [number, number], top: [number, number]) => {
    const low = [[w0, y0, f0], [w0, y0, b0], [-w0, y0, b0], [-w0, y0, f0]], high = [[w1, y1, f1], [w1, y1, b1], [-w1, y1, b1], [-w1, y1, f1]];
    for (let i = 0; i < 4; i++) face([low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]], ...side);
    face(high, ...top);
  };
  block(0.2, [0.88, -2.2, 2.2], 0.9, [0.88, -2.15, 2.1], [0.82, 1], [1, 1]);
  block(0.9, [0.8, -1.5, 0.85], 1.42, [0.66, -1.05, 0.15], [0.1, 0], [1, 1]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setAttribute('paint', new THREE.Float32BufferAttribute(paint, 1));
  return geometry;
}

/** Snow lies on whatever faces up: a car's roof, bonnet and boot. */
function snowOnTop(material: THREE.Material): void {
  patchShader(material, 'parked-car-snow', (shader) => {
    shader.uniforms.uParkedSnow = SNOW_UNIFORM;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vFacesUp;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvFacesUp = objectNormal.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uParkedSnow;\nvarying float vFacesUp;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), uParkedSnow * 0.92 * smoothstep(0.45, 0.8, vFacesUp));');
  });
}

/** The soft dark patch under a car: the sun's shadows are too coarse to ground something so low. */
function shadeUnderCar(): { shape: THREE.BufferGeometry; material: THREE.Material } {
  const across = 16, along = 32, data = new Uint8Array(across * along * 4);
  for (let j = 0; j < along; j++) {
    for (let i = 0; i < across; i++) {
      // How far out from the middle each way, easing off past the car's sides.
      const u = Math.abs((i + 0.5) / across - 0.5) * 2, v = Math.abs((j + 0.5) / along - 0.5) * 2;
      const edge = (t: number) => 1 - THREE.MathUtils.smoothstep(t, 0.55, 1);
      data.set([255, 255, 255, Math.round(255 * edge(u) * edge(v))], (j * across + i) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, across, along);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const shape = new THREE.PlaneGeometry(PARKED_WIDTH + 0.9, PARKED_LENGTH + 0.8).rotateX(-Math.PI / 2).translate(0, 0.03, 0);
  const material = new THREE.MeshBasicMaterial({ color: '#17141c', map: texture, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  return { shape, material };
}

/** How near the camera (metres) a car is drawn closely, and how near with its simple shape; past that it's a block. */
export interface CarReach { close: number; simple: number }
/** The cars are shared out again once the camera has moved this far (metres). */
const RESORT = 6;

/** Draws the parked cars: the traffic's own shapes nearby, simpler ones further off. */
export class ParkedCars {
  readonly group = new THREE.Group();
  private readonly at: Float32Array;
  private readonly colours: Float32Array;
  private readonly shapes: { close: THREE.InstancedMesh; simple: THREE.InstancedMesh }[];
  private readonly blocks: THREE.InstancedMesh;
  private readonly shade: THREE.InstancedMesh;
  private sortedFrom: THREE.Vector3 | null = null;

  constructor(private readonly cars: readonly ParkedCar[], groundAt: (x: number, z: number) => number, looks: readonly THREE.BufferGeometry[], private readonly reach: CarReach, finish: (material: THREE.MeshLambertMaterial) => void) {
    this.group.name = 'parked-cars';
    this.at = new Float32Array(cars.length * 16);
    this.colours = new Float32Array(cars.length * 3);
    const matrix = new THREE.Matrix4(), colour = new THREE.Color();
    cars.forEach((car, i) => {
      standingOn(car, groundAt, matrix).toArray(this.at, i * 16);
      colour.set(car.colour).toArray(this.colours, i * 3);
    });
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    paintByInstance(material);
    snowOnTop(material);
    finish(material);
    this.shapes = looks.map((look, k) => {
      const most = cars.filter((c) => c.look === k).length;
      return { close: this.drawn(look, material, most), simple: this.drawn(look.userData.far as THREE.BufferGeometry, material, most) };
    });
    this.blocks = this.drawn(blockCar(), material, cars.length);
    const under = shadeUnderCar();
    this.shade = this.drawn(under.shape, under.material, cars.length);
    this.shade.instanceColor = null;
  }

  private drawn(shape: THREE.BufferGeometry, material: THREE.Material, most: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(shape, material, most);
    // (Its copies come and go as you look round, so a fight mustn't thin it: see invasion/nearby.ts.)
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.raycast = () => {}; // never picked by taps or clicks
    this.group.add(mesh);
    return mesh;
  }

  /** Call every frame: when the camera has moved, picks each car's shape for how far off it is. */
  update(camera: THREE.Vector3): void {
    if (this.sortedFrom && this.sortedFrom.distanceTo(camera) < RESORT) return;
    this.sortedFrom = (this.sortedFrom ?? new THREE.Vector3()).copy(camera);
    const all = [this.blocks, this.shade, ...this.shapes.flatMap((s) => [s.close, s.simple])];
    for (const mesh of all) mesh.count = 0;
    for (let i = 0; i < this.cars.length; i++) {
      const o = i * 16;
      const away = Math.hypot(this.at[o + 12] - camera.x, this.at[o + 13] - camera.y, this.at[o + 14] - camera.z);
      const { look, within } = this.cars[i], shape = this.shapes[look];
      if (within !== undefined && away > within) continue;
      const mesh = away < this.reach.close ? shape.close : away < this.reach.simple ? shape.simple : this.blocks;
      const place = this.at.subarray(o, o + 16), slot = mesh.count++;
      (mesh.instanceMatrix.array as Float32Array).set(place, slot * 16);
      if (mesh !== this.blocks) (this.shade.instanceMatrix.array as Float32Array).set(place, this.shade.count++ * 16);
      (mesh.instanceColor!.array as Float32Array).set(this.colours.subarray(i * 3, i * 3 + 3), slot * 3);
    }
    for (const mesh of all) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
