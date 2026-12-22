import * as THREE from 'three';
import type { GarageDoor } from './garageDoors';
import type { RGB, V3 } from './houseKit';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';

/**
 * Chunky painted woodwork on the storybook houses near the camera (decision 0181): window frames
 * with sills and glazing bars, panelled front doors, corner boards, a board round the foot of the
 * walls, and heavy boards with a little truss in the gables.
 *
 * Every house has its windows and doors painted flat on its walls (houseKit.ts), which is all you
 * can see from far off. The woodwork stands in front of those, and is all made of one box
 * stretched into boards, so only the houses round the camera cost anything.
 */

/** A window or a door: the middle of its foot on the wall, and the way the wall faces. */
interface Opening { x: number; z: number; nx: number; nz: number; width: number; bottom: number; height: number }

/** Where a house's woodwork goes, as `buildHouse` lays it out. */
export interface HouseTrim {
  trim: RGB;
  door: RGB;
  roof: RGB;
  /** The house's middle (x, z). */
  centre: [number, number];
  /** `box`: whether it has a window box, planted by houseFlowers.ts. `bars`: how many upright glazing bars (one if not given). */
  windows: (Opening & { shutters: boolean; box?: boolean; bars?: number })[];
  /** Other boards, such as steps: the top edge from one end to the other, how tall, and how far out from there it starts and stops. */
  boards?: { from: V3; to: V3; tall: number; nx: number; nz: number; near: number; far: number; colour: RGB }[];
  /** The blocks under a flat-roofed building's cornice, each standing out `out` metres (see shopKit.ts). */
  brackets?: (Opening & { out: number })[];
  /** `hood`: whether there's bare wall above it for a little roof. */
  doors: (Opening & { hood: boolean })[];
  /** A daylight basement's door (see foundations.ts), kept apart from the front door that the flower beds go round. */
  backDoor?: Opening & { hood: boolean };
  /** Each wall from its start, along (dx, dz) for `length`, from the floor up to the eaves; and whether it starts and ends at an outside corner. */
  walls: { x: number; z: number; dx: number; dz: number; length: number; floor: number; eaves: number; starts: boolean; ends: boolean }[];
  /** The roof's edge at each gable end: its two feet and its peak. */
  gables: { feet: [V3, V3]; peak: V3; nx: number; nz: number }[];
}

export interface TrimDetail {
  /** How far from the camera houses get their woodwork (m). */
  reach: number;
  /** The most boards drawn at once: the nearest houses get theirs first. */
  boards: number;
}

/** The camera moves this far before the woodwork is laid out again (m). */
const STEP = 6;
/** Size of the squares the houses are filed in (m). */
const CELL = 60;
const BRASS: RGB = [0.62, 0.4, 0.1];

/** Takes each board as twelve numbers (its length, height and depth as directions, and its middle at the back) and a colour. */
export type PlaceBoard = (matrix: readonly number[], colour: RGB) => void;

const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/**
 * A board whose top edge runs from `p` to `q`, `tall` deep below that, standing out from `n0` to
 * `n1` along (nx, nz), which must be square to its run.
 */
function board(place: PlaceBoard, p: V3, q: V3, tall: number, nx: number, nz: number, n0: number, n1: number, colour: RGB): void {
  let ax = q[0] - p[0], ay = q[1] - p[1], az = q[2] - p[2];
  const length = Math.hypot(ax, ay, az);
  if (length < 0.02) return;
  // Up is square to the run and to the way it faces; turned end for end if that points down.
  let ux = -nz * ay, uy = nz * ax - nx * az, uz = nx * ay;
  if (uy < 0) { ax = -ax; ay = -ay; az = -az; ux = -ux; uy = -uy; uz = -uz; }
  const up = tall / length, deep = n1 - n0;
  place([
    ax, ay, az, ux * up, uy * up, uz * up, nx * deep, 0, nz * deep,
    (p[0] + q[0]) / 2 - (ux * up) / 2 + nx * n0, (p[1] + q[1]) / 2 - (uy * up) / 2, (p[2] + q[2]) / 2 - (uz * up) / 2 + nz * n0,
  ], colour);
}

/** Boards measured from an opening's middle: `u` along the wall, `y` up from its foot, `n` out from the wall. */
function onOpening(place: PlaceBoard, o: Opening) {
  const at = (u: number, y: number): V3 => [o.x + o.nz * u, o.bottom + y, o.z - o.nx * u];
  return {
    at,
    box: (u0: number, u1: number, y0: number, y1: number, n0: number, n1: number, colour: RGB) =>
      board(place, at(u0, y1), at(u1, y1), y1 - y0, o.nx, o.nz, n0, n1, colour),
  };
}

function windowBoards(place: PlaceBoard, w: HouseTrim['windows'][number], trim: RGB, door: RGB): void {
  const { box } = onOpening(place, w), half = w.width / 2, h = w.height;
  for (const side of [-1, 1]) box(side * half, side * (half + 0.13), 0, h, 0, 0.11, trim);
  box(-half - 0.18, half + 0.18, h, h + 0.15, 0, 0.14, trim);
  box(-half - 0.22, half + 0.22, h + 0.15, h + 0.2, 0, 0.2, trim);
  box(-half - 0.2, half + 0.2, -0.12, 0, 0, 0.2, trim);
  // Glazing bars, in front of the glass.
  const bars = w.bars ?? 1, across = h * (w.bars === undefined ? 0.55 : 0.72);
  for (let k = 1; k <= bars; k++) {
    const u = -half + (w.width * k) / (bars + 1);
    box(u - 0.025, u + 0.025, 0, h, 0.05, 0.085, trim);
  }
  box(-half, half, across - 0.025, across + 0.025, 0.05, 0.08, trim);
  if (w.box) {
    box(-half - 0.08, half + 0.08, -0.4, -0.14, 0, 0.34, shade(door, 1.1));
    box(-half - 0.11, half + 0.11, -0.2, -0.14, 0, 0.37, trim);
  }
  if (!w.shutters) return;
  // The painted shutters get rails, so they read as panelled.
  const from = half + 0.13, to = half + 0.1 + w.width * 0.44;
  for (const side of [-1, 1]) for (const y of [0, h * 0.5 - 0.04, h - 0.08]) box(side * from, side * to, y, y + 0.08, 0.03, 0.09, shade(door, 1.15));
}

function doorBoards(place: PlaceBoard, d: HouseTrim['doors'][number], { trim, door, roof }: HouseTrim): void {
  const { box, at } = onOpening(place, d), half = d.width / 2, h = d.height;
  for (const side of [-1, 1]) box(side * (half - 0.01), side * (half + 0.18), 0, h, 0, 0.13, trim);
  box(-half - 0.22, half + 0.22, h, h + 0.16, 0, 0.16, trim);
  // Four raised panels, the top pair taller, and a brass knob.
  const panel = shade(door, 1.35);
  for (const side of [-1, 1]) {
    box(side * 0.05, side * (half - 0.08), 0.16, h * 0.42, 0.05, 0.085, panel);
    box(side * 0.05, side * (half - 0.08), h * 0.5, h - 0.14, 0.05, 0.085, panel);
  }
  box(half - 0.07, half - 0.01, h * 0.44, h * 0.44 + 0.06, 0.05, 0.13, BRASS);
  if (!d.hood) {
    box(-half - 0.26, half + 0.26, h + 0.16, h + 0.21, 0, 0.22, trim);
    return;
  }
  // A little pitched roof over the door, on two brackets.
  const eave = h + 0.24, wide = half + 0.42, peak = eave + wide * 0.62;
  for (const side of [-1, 1]) {
    board(place, at(side * wide, eave), at(0, peak), 0.1, d.nx, d.nz, 0, 0.95, roof);
    board(place, at(side * wide, eave - 0.1), at(0, peak - 0.11), 0.12, d.nx, d.nz, 0.86, 0.93, trim);
    box(side * (half + 0.2), side * (half + 0.32), eave - 0.62, eave - 0.08, 0, 0.12, trim);
    box(side * (half + 0.2), side * (half + 0.32), eave - 0.2, eave - 0.08, 0.1, 0.86, trim);
  }
  box(-half - 0.32, half + 0.32, eave - 0.1, eave, 0.78, 0.9, trim);
}

/** Lays out every board of one house's woodwork. */
export function houseBoards(house: HouseTrim, place: PlaceBoard): void {
  const { trim, door } = house, dull = shade(trim, 0.92);
  for (const w of house.windows) windowBoards(place, w, trim, door);
  for (const d of house.doors) doorBoards(place, d, house);
  if (house.backDoor) doorBoards(place, house.backDoor, house);
  for (const b of house.boards ?? []) board(place, b.from, b.to, b.tall, b.nx, b.nz, b.near, b.far, b.colour);
  for (const b of house.brackets ?? []) onOpening(place, b).box(-b.width / 2, b.width / 2, 0, b.height, 0, b.out, trim);
  for (const w of house.walls) {
    const nx = -w.dz, nz = w.dx;
    const along = (u: number, y: number): V3 => [w.x + w.dx * u, y, w.z + w.dz * u];
    const strip = (u0: number, u1: number, y0: number, y1: number, n: number, colour: RGB) => board(place, along(u0, y1), along(u1, y1), y1 - y0, nx, nz, 0, n, colour);
    // The corner boards stop just short of the eaves, where the roof comes down past them.
    const top = w.eaves - 0.1;
    // Where two walls meet at an outside corner, one wall's boards run past to cover the other's ends.
    strip(w.starts ? -0.07 : 0, w.length, w.floor - 0.16, w.floor + 0.02, 0.07, dull);
    if (w.starts) strip(-0.05, 0.17, w.floor, top, 0.05, trim);
    if (w.ends) strip(w.length - 0.17, w.length, w.floor, top, 0.05, trim);
  }
  for (const g of house.gables) {
    for (const foot of g.feet) board(place, foot, g.peak, 0.27, g.nx, g.nz, -0.02, 0.07, trim);
    // A post hanging from the peak and a beam across it, between the two boards.
    const [a, b] = g.feet, rise = g.peak[1] - (a[1] + b[1]) / 2;
    if (rise < 1.9) continue;
    const down = 0.75, across = (foot: V3): V3 => {
      const t = down / (g.peak[1] - foot[1]);
      return [g.peak[0] + (foot[0] - g.peak[0]) * t, g.peak[1] - down, g.peak[2] + (foot[2] - g.peak[2]) * t];
    };
    board(place, across(a), across(b), 0.13, g.nx, g.nz, -0.06, 0.04, trim);
    const px = g.nz * 0.07, pz = -g.nx * 0.07, top = g.peak[1] - 0.12;
    board(place, [g.peak[0] - px, top, g.peak[2] - pz], [g.peak[0] + px, top, g.peak[2] + pz], down + 0.22, g.nx, g.nz, -0.07, 0.055, trim);
  }
}

/** One board: a box without its back, a metre each way, darker underneath and at the ends. */
export function boardShape(): THREE.BufferGeometry {
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5).toNonIndexed();
  const position = box.getAttribute('position'), normal = box.getAttribute('normal');
  const positions: number[] = [], normals: number[] = [], colours: number[] = [];
  for (let i = 0; i < position.count; i++) {
    if (normal.getZ(i) < -0.5) continue;
    positions.push(position.getX(i), position.getY(i), position.getZ(i));
    normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    const light = normal.getY(i) < -0.5 ? 0.62 : Math.abs(normal.getX(i)) > 0.5 ? 0.86 : 1;
    colours.push(light, light, light);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return shape;
}

export class HouseTrimLayer {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private readonly cells = new Map<string, HouseTrim[]>();
  /** Where the woodwork was last laid out from. */
  private readonly from = new THREE.Vector3(Infinity, 0, 0);
  /** The houses with their woodwork on, and a number that goes up each time it's laid out. */
  shown: readonly HouseTrim[] = [];
  version = 0;

  constructor(houses: readonly HouseTrim[], private readonly groundAt: (x: number, z: number) => number, private readonly detail: TrimDetail) {
    for (const house of houses) {
      const key = `${Math.floor(house.centre[0] / CELL)},${Math.floor(house.centre[1] / CELL)}`;
      const cell = this.cells.get(key);
      if (cell) cell.push(house);
      else this.cells.set(key, [house]);
    }
    this.mesh = new THREE.InstancedMesh(boardShape(), trimMaterial(), detail.boards);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(detail.boards * 3), 3);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.name = 'house-trim';
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false; // always round the camera
    this.mesh.raycast = () => {}; // taps land on the house
  }

  get reach(): number { return this.detail.reach; }

  /** Every house in town. */
  all(): HouseTrim[] { return [...this.cells.values()].flat(); }

  /** Takes off the windows a garage door stands over. */
  makeRoomFor(garages: readonly GarageDoor[]): void {
    for (const g of garages) {
      const nx = Math.sin(g.heading), nz = Math.cos(g.heading);
      for (const house of this.near(g.x, g.z, CELL)) {
        house.windows = house.windows.filter((w) => {
          const dx = w.x - g.x, dz = w.z - g.z;
          const onWall = w.nx * nx + w.nz * nz > 0.99 && Math.abs(dx * nx + dz * nz) < 0.1;
          return !(onWall && Math.abs(dx * nz - dz * nx) < g.width / 2 && w.bottom < g.top);
        });
      }
    }
    this.from.setX(Infinity);
  }

  /** Call every frame. */
  update(camera: THREE.Vector3): void {
    if (camera.distanceTo(this.from) < STEP) return;
    this.from.copy(camera);
    const { mesh, detail: { reach, boards } } = this;
    const matrices = mesh.instanceMatrix.array, colours = mesh.instanceColor!.array;
    let count = 0;
    const shown: HouseTrim[] = [];
    const up = camera.y - this.groundAt(camera.x, camera.z);
    const houses = up > reach ? [] : this.near(camera.x, camera.z, Math.sqrt(reach * reach - up * up));
    for (const house of houses) {
      shown.push(house);
      houseBoards(house, (m, colour) => {
        if (count === boards) return;
        const i = count++ * 16;
        for (let k = 0; k < 4; k++) {
          for (let j = 0; j < 3; j++) matrices[i + k * 4 + j] = m[k * 3 + j];
          matrices[i + k * 4 + 3] = k === 3 ? 1 : 0;
        }
        colours.set(colour, (count - 1) * 3);
      });
      if (count === boards) break;
    }
    this.shown = shown;
    this.version++;
    mesh.count = count;
    mesh.visible = count > 0;
    for (const attribute of [mesh.instanceMatrix, mesh.instanceColor!]) {
      attribute.clearUpdateRanges();
      if (count === 0) continue; // a range of nothing would send everything
      attribute.addUpdateRange(0, count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  /** The houses whose middles are within `reach` of a spot, nearest first. */
  private near(x: number, z: number, reach: number): HouseTrim[] {
    const found: { house: HouseTrim; far: number }[] = [];
    for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++) {
      for (let cz = Math.floor((z - reach) / CELL); cz <= Math.floor((z + reach) / CELL); cz++) {
        for (const house of this.cells.get(`${cx},${cz}`) ?? []) {
          const far = Math.hypot(house.centre[0] - x, house.centre[1] - z);
          if (far <= reach) found.push({ house, far });
        }
      }
    }
    return found.sort((a, b) => a.far - b.far).map((f) => f.house);
  }
}

/** Painted wood, with snow lying on its upper sides. */
function trimMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  paintedFinish(material);
  patchShader(material, 'house-trim-snow', (shader) => {
    shader.uniforms.uTrimSnow = SNOW_UNIFORM;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vTrimUp;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n// A board leans only when it lies along a roof, and its top is up either way.\nvTrimUp = objectNormal.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTrimSnow;\nvarying float vTrimUp;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), uTrimSnow * step(0.9, vTrimUp) * 0.9);');
  });
  return material;
}
