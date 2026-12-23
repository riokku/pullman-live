import * as THREE from 'three';
import type { GarageDoor } from './garageDoors';
import type { RGB } from './houseKit';
import type { HouseTrim, HouseTrimLayer } from './houseTrim';
import type { PavedGround } from './pavedGround';
import { seededRandom } from './random';
import { SNOW_UNIFORM, type Season } from './seasons';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import { WIND_UNIFORMS } from './treeSway';

/**
 * Flower beds along the front walls of many of the houses, and flowers in their window boxes
 * (decision 0182). They're invented, so they're kept off everything the map does know about:
 * walks, driveways, streets, trees, bushes and buildings.
 *
 * The beds are planned once, when everything laid on the ground is known. Like the houses'
 * woodwork, only those near the camera are drawn.
 */

/** A bed is laid in lengths of this (m)... */
export const SLICE = 0.5;
/** ...reaches this far out from the wall... */
export const BED_DEPTH = 0.85;
/** ...and stops this far short of the corners and of the middle of the front door. */
const FROM_CORNER = 0.25;
const FROM_DOOR = 1.05;
/** The share of houses with a bed. */
const BED_SHARE = 0.6;
/** Shorter than this many lengths, a bed isn't worth digging. */
const SHORTEST = 2;

/** One length of a bed: the middle of its foot on the wall, its run along the wall (rising with the ground), and the way the wall faces. */
export interface BedSlice { x: number; y: number; z: number; dx: number; dy: number; dz: number; nx: number; nz: number }

const hex = (colours: string[]): RGB[] => colours.map((c) => { const { r, g, b } = new THREE.Color(c); return [r, g, b]; });

/** What's in flower: tulips and daffodils, then a cottage garden, then chrysanthemums and asters. Nothing blooms in winter. */
export const BLOOMS: Record<Season, RGB[]> = {
  spring: hex(['#ffd23a', '#f7708f', '#e8453c', '#fff3d6', '#a877d6', '#ff9c4a']),
  summer: hex(['#f0568a', '#fff6e6', '#8f63d2', '#ffc93c', '#e8443f', '#6f8fe8', '#ff9fc0']),
  fall: hex(['#d9682a', '#e8a52c', '#a8324a', '#c9482c', '#8a5aa8', '#f2d08a']),
  winter: [],
};
const LEAVES: Record<Season, RGB> = {
  spring: hex(['#6fae4a'])[0], summer: hex(['#4f8f42'])[0], fall: hex(['#76803a'])[0], winter: hex(['#7d6a4c'])[0],
};
/** The window boxes' winter greens, and the red among them. */
const FIR: RGB = hex(['#3b6b45'])[0], RED: RGB = hex(['#c8322e'])[0];

/** A number for a house that's the same on every visit. */
const seedOf = (house: HouseTrim) => (Math.imul(Math.round(house.centre[0] * 10), 73856093) ^ Math.imul(Math.round(house.centre[1] * 10), 19349663)) >>> 0;

/** Whether a flower bed can go at a spot on the ground. */
export type BedSpot = (x: number, z: number) => boolean;

/** Whether a spot is outside every circle (a bush, a trunk) and passes `also`. */
export function clearOfCircles(circles: readonly { x: number; z: number; r: number }[], also: BedSpot = () => true): BedSpot {
  const size = 4, grid = new Map<string, { x: number; z: number; r: number }[]>();
  for (const c of circles) {
    for (let i = Math.floor((c.x - c.r) / size); i <= Math.floor((c.x + c.r) / size); i++) {
      for (let j = Math.floor((c.z - c.r) / size); j <= Math.floor((c.z + c.r) / size); j++) {
        const cell = grid.get(`${i},${j}`);
        if (cell) cell.push(c);
        else grid.set(`${i},${j}`, [c]);
      }
    }
  }
  return (x, z) => (grid.get(`${Math.floor(x / size)},${Math.floor(z / size)}`) ?? []).every((c) => Math.hypot(x - c.x, z - c.z) >= c.r) && also(x, z);
}

/** The lengths of flower bed along a house's front wall, either side of its door. */
export function planBed(house: HouseTrim, free: BedSpot, groundAt: (x: number, z: number) => number, garages: readonly GarageDoor[] = []): BedSlice[] {
  if (house.doors.length !== 1 || seededRandom(seedOf(house))() > BED_SHARE) return [];
  const [door] = house.doors;
  const wall = house.walls.find((w) => {
    const u = (door.x - w.x) * w.dx + (door.z - w.z) * w.dz;
    return -w.dz * door.nx + w.dx * door.nz > 0.99 && Math.abs((door.x - w.x) * door.nx + (door.z - w.z) * door.nz) < 0.1 && u > 0 && u < w.length;
  });
  if (!wall) return [];
  const { nx, nz } = door, doorAt = (door.x - wall.x) * wall.dx + (door.z - wall.z) * wall.dz;
  const kept = [[doorAt, FROM_DOOR]];
  for (const g of garages) {
    const off = Math.abs((g.x - wall.x) * nx + (g.z - wall.z) * nz), u = (g.x - wall.x) * wall.dx + (g.z - wall.z) * wall.dz;
    if (off < 0.1 && u > 0 && u < wall.length) kept.push([u, g.width / 2 + 0.2]);
  }
  const slices: BedSlice[] = [];
  let run: BedSlice[] = [];
  const finish = () => {
    if (run.length >= SHORTEST) slices.push(...run);
    run = [];
  };
  const count = Math.floor((wall.length - FROM_CORNER * 2) / SLICE), start = (wall.length - count * SLICE) / 2;
  for (let k = 0; k < count; k++) {
    const u0 = start + k * SLICE, u1 = u0 + SLICE;
    const at = (u: number, n: number): [number, number] => [wall.x + wall.dx * u + nx * n, wall.z + wall.dz * u + nz * n];
    const clear = kept.every(([u, half]) => u1 <= u - half || u0 >= u + half)
      && [0.3, 0.65, 1.0].every((n) => free(...at(u0, n)) && free(...at(u1, n)));
    if (!clear) { finish(); continue; }
    const y0 = groundAt(...at(u0, BED_DEPTH / 2)), y1 = groundAt(...at(u1, BED_DEPTH / 2));
    const [x, z] = at((u0 + u1) / 2, 0);
    run.push({ x, y: (y0 + y1) / 2, z, dx: wall.dx * SLICE, dy: y1 - y0, dz: wall.dz * SLICE, nx, nz });
  }
  finish();
  return slices;
}

/** Collects triangles with a flat shade each. */
class Shape {
  readonly positions: number[] = [];
  readonly colours: number[] = [];
  /** 1 on petals, 0 on leaves. */
  readonly petals: number[] = [];

  add(corners: number[][], colour: RGB, petal = 0): void {
    for (let i = 1; i + 1 < corners.length; i++) for (const p of [corners[0], corners[i], corners[i + 1]]) {
      this.positions.push(...p);
      this.colours.push(...colour);
      this.petals.push(petal);
    }
  }

  finish(): THREE.BufferGeometry {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    shape.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    // A plant is shaded as one soft mound, lit from above and in front.
    const soft = this.positions.map((v, i) => [v, 0.55, v + 0.35][i % 3]);
    shape.setAttribute('normal', new THREE.Float32BufferAttribute(soft, 3));
    shape.normalizeNormals();
    shape.setAttribute('aPetal', new THREE.Float32BufferAttribute(this.petals, 1));
    return shape;
  }
}

/** A blossom: five petals round a golden middle, tipped back to show its face to anyone in front. */
function blossom(shape: Shape, x: number, y: number, z: number, size: number, turn: number, light: number): void {
  const at = (angle: number, r: number, lift = 0): number[] => {
    const a = Math.cos(angle) * r * size, b = Math.sin(angle) * r * size;
    return [x + a, y + b * 0.75 + lift * size * 0.66, z - b * 0.66 + lift * size * 0.75];
  };
  for (let k = 0; k < 5; k++) {
    const a = turn + (k / 5) * Math.PI * 2, shade = light * (k % 2 ? 0.92 : 1);
    shape.add([at(a, 0), at(a - 0.52, 0.85), at(a, 1.05), at(a + 0.52, 0.85)], [shade, shade, shade], 1);
  }
  shape.add([0, 1, 2, 3].map((k) => at(k * Math.PI / 2, 0.27, 0.12)), [1, 0.78, 0.3], 2);
}

/** Leaves fanning out from a plant's foot. */
function leaves(shape: Shape, count: number, tall: number, wide: number, rand: () => number): void {
  for (let k = 0; k < count; k++) {
    const a = ((k + rand() * 0.6) / count) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), h = tall * (0.75 + rand() * 0.45), out = wide * (0.7 + rand() * 0.5);
    const w = 0.05 + rand() * 0.02, light = 0.8 + rand() * 0.35;
    const p = (r: number, side: number, y: number) => [c * r - s * side, y, s * r + c * side];
    shape.add([p(0.01, 0, 0), p(out * 0.55, -w, h * 0.7), p(out, 0, h), p(out * 0.55, w, h * 0.7)], [light, light, light]);
  }
}

/** A round, bushy plant about 0.4 m tall and wide, covered in blossoms. */
export function clumpShape(): THREE.BufferGeometry {
  const rand = seededRandom(182), shape = new Shape();
  leaves(shape, 13, 0.28, 0.23, rand);
  for (const [x, y, z] of [[0, 0.37, 0.02], [-0.13, 0.31, 0.07], [0.13, 0.3, 0.08], [-0.05, 0.27, 0.16], [0.09, 0.34, -0.09], [-0.12, 0.33, -0.08], [0.06, 0.25, 0.19], [-0.19, 0.24, 0.02], [0.2, 0.24, 0]]) {
    blossom(shape, x, y, z, 0.074 + rand() * 0.02, rand() * 6, 0.88 + rand() * 0.2);
  }
  return shape.finish();
}

/** A tall plant about 0.75 m high, its flowers in spires. */
export function spireShape(): THREE.BufferGeometry {
  const rand = seededRandom(183), shape = new Shape();
  leaves(shape, 9, 0.34, 0.2, rand);
  for (const [x, z, top] of [[0, 0, 0.75], [-0.11, 0.05, 0.6], [0.1, 0.06, 0.66]]) {
    shape.add([[x - 0.012, 0, z], [x + 0.012, 0, z], [x + 0.008, top, z], [x - 0.008, top, z]], [0.8, 0.8, 0.8]);
    for (let k = 0; k < 4; k++) blossom(shape, x + (k % 2 ? 0.025 : -0.025), top - k * 0.09, z + 0.03, 0.052 + k * 0.008, rand() * 6, 0.9 + rand() * 0.15);
  }
  return shape.finish();
}

/** One length of bed, a unit long: a mound of dark earth behind a row of stones. */
export function sliceShape(): THREE.BufferGeometry {
  const shape = new Shape();
  const earth: RGB[] = [[0.13, 0.075, 0.04], [0.16, 0.095, 0.05], [0.1, 0.055, 0.03]];
  // The mound from the wall outwards, as [out, up].
  const mound = [[0, 0.13], [0.35, 0.14], [0.76, 0.06]];
  for (let k = 0; k + 1 < mound.length; k++) {
    const [[n0, y0], [n1, y1]] = [mound[k], mound[k + 1]];
    shape.add([[-0.5, y0, n0], [-0.5, y1, n1], [0.5, y1, n1], [0.5, y0, n0]], earth[k]);
  }
  for (const side of [-0.5, 0.5]) {
    const end = [[side, -0.25, 0], [side, -0.25, 0.76], [side, 0.06, 0.76], [side, 0.14, 0.35], [side, 0.13, 0]];
    shape.add(side < 0 ? end : end.reverse(), earth[0]);
  }
  for (const [u0, u1, top, light] of [[-0.5, 0.03, 0.12, 0.42], [0.05, 0.5, 0.095, 0.34]]) {
    const inset = 0.03, low = -0.25, n0 = 0.7, n1 = BED_DEPTH;
    const tone = (k: number): RGB => [light * k, light * 0.95 * k, light * 0.86 * k];
    const foot = [[u0, low, n0], [u0, low, n1], [u1, low, n1], [u1, low, n0]];
    const cap = [[u0 + inset, top, n0 + inset], [u0 + inset, top, n1 - inset], [u1 - inset, top, n1 - inset], [u1 - inset, top, n0 + inset]];
    shape.add(cap, tone(1.15));
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      shape.add([foot[k], foot[j], cap[j], cap[k]], tone(k === 1 ? 0.95 : 0.8));
    }
  }
  const slice = shape.finish();
  slice.computeVertexNormals();
  return slice;
}

/** The most of each thing drawn at once. */
export interface FlowerDetail { plants: number; slices: number }

/** An instanced mesh filled afresh each time the camera has moved on. */
class Nearby {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private readonly tints: THREE.InstancedBufferAttribute[];
  private count = 0;

  constructor(name: string, shape: THREE.BufferGeometry, material: THREE.MeshLambertMaterial, private readonly most: number, tints: string[]) {
    this.tints = tints.map((tint) => {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
      shape.setAttribute(tint, attribute);
      return attribute;
    });
    this.mesh = new THREE.InstancedMesh(shape, material, most);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.name = name;
    this.mesh.frustumCulled = false; // always round the camera
    this.mesh.raycast = () => {}; // taps land on the house
    this.mesh.visible = false;
    this.mesh.count = 0;
  }

  begin(): void { this.count = 0; }

  add(matrix: THREE.Matrix4, ...tints: RGB[]): void {
    if (this.count === this.most) return;
    matrix.toArray(this.mesh.instanceMatrix.array, this.count * 16);
    tints.forEach((tint, k) => this.tints[k].array.set(tint, this.count * 3));
    this.count++;
  }

  end(): void {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    for (const attribute of [this.mesh.instanceMatrix, ...this.tints]) {
      attribute.clearUpdateRanges();
      if (this.count === 0) continue; // a range of nothing would send everything
      attribute.addUpdateRange(0, this.count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }
}

export class HouseFlowers {
  readonly group = new THREE.Group();
  private readonly beds = new Map<HouseTrim, BedSlice[]>();
  private readonly clumps: Nearby;
  private readonly spires: Nearby;
  private readonly slices: Nearby;
  private season: Season = 'summer';
  private snow = false;
  /** The woodwork's layout these flowers go with. */
  private laid = -1;
  planned = false;
  private toPlan: HouseTrim[] | null = null;

  constructor(private readonly houses: HouseTrimLayer, private readonly groundAt: (x: number, z: number) => number, detail: FlowerDetail) {
    const petals = flowerMaterial(houses.reach);
    this.clumps = new Nearby('flower-clumps', clumpShape(), petals, detail.plants, ['aBloom', 'aLeaf']);
    this.spires = new Nearby('flower-spires', spireShape(), petals, detail.plants, ['aBloom', 'aLeaf']);
    this.slices = new Nearby('flower-beds', sliceShape(), bedMaterial(), detail.slices, []);
    this.group.add(this.clumps.mesh, this.spires.mesh, this.slices.mesh);
  }

  /**
   * Plans the town's beds for about `ms` milliseconds; call each frame until they're `planned`, once
   * everything laid on the ground is marked. Then the grass is cleared from under them all at once.
   */
  plan(ms: number, free: BedSpot, paved: Pick<PavedGround, 'covers' | 'markStrip' | 'version'>, garages: readonly GarageDoor[]): void {
    this.toPlan ??= this.houses.all();
    const until = performance.now() + ms, open: BedSpot = (x, z) => !paved.covers(x, z) && free(x, z);
    for (let house = this.toPlan.pop(); house; house = this.toPlan.pop()) {
      const bed = planBed(house, open, this.groundAt, garages);
      if (bed.length) this.beds.set(house, bed);
      if (performance.now() >= until) break;
    }
    if (this.toPlan.length) return;
    this.planned = true;
    for (const bed of this.beds.values()) for (const s of bed) {
      const x = s.x + s.nx * BED_DEPTH / 2, z = s.z + s.nz * BED_DEPTH / 2;
      paved.markStrip(x - s.dx / 2, z - s.dz / 2, x + s.dx / 2, z + s.dz / 2, BED_DEPTH / 2);
    }
    paved.version++;
    this.laid = -1;
  }

  setSeason(season: Season, snow: boolean): void {
    this.season = season;
    this.snow = snow;
    this.laid = -1;
  }

  /** Call every frame, after the houses' woodwork. */
  update(): void {
    if (this.laid === this.houses.version) return;
    this.laid = this.houses.version;
    for (const kind of [this.clumps, this.spires, this.slices]) kind.begin();
    for (const house of this.houses.shown) this.plantHouse(house);
    for (const kind of [this.clumps, this.spires, this.slices]) kind.end();
  }

  private plantHouse(house: HouseTrim): void {
    const rand = seededRandom(seedOf(house) ^ 0x5eed), blooms = BLOOMS[this.season], winter = this.season === 'winter';
    // Three colours to a house, so each garden looks chosen.
    const first = Math.floor(rand() * 60), step = 1 + Math.floor(rand() * 2);
    const bloom = (): RGB => {
      const pick = first + step * Math.floor(rand() * 3);
      return winter ? [-1, 0, 0] : blooms[pick % blooms.length]; // below nothing: no petals
    };
    const place = (kind: Nearby, x: number, y: number, z: number, size: number, tall: number, nx: number, nz: number, petal: RGB, leaf: RGB) => {
      const turn = Math.atan2(nx, nz) + (rand() - 0.5) * 0.9;
      kind.add(matrix.compose(at.set(x, y, z), quaternion.setFromAxisAngle(UP, turn), scale.set(size, size * tall, size)), petal, leaf);
    };
    const leaf = LEAVES[this.season], buried = this.snow;
    (this.beds.get(house) ?? []).forEach((s, k) => {
      this.slices.add(matrix.set(s.dx, 0, s.nx, s.x, s.dy, 1, 0, s.y, s.dz, 0, s.nz, s.z, 0, 0, 0, 1));
      // One at the back, often tall, and two low ones in front, none quite in line.
      for (const [row, along, out] of [[0, 0, 0.22], [1, -0.27, 0.5], [1, 0.25, 0.56]]) {
        const u = along + (rand() - 0.5) * 0.18, n = out + (rand() - 0.5) * 0.1, tall = row === 0 && (k + first) % 3 !== 0;
        const size = (row ? 0.85 : 1.1) + rand() * 0.35, petal = bloom();
        if (buried) continue;
        place(tall ? this.spires : this.clumps, s.x + s.dx * u + s.nx * n, s.y + s.dy * u + 0.09, s.z + s.dz * u + s.nz * n, size, winter ? 0.5 : 1, s.nx, s.nz, petal, leaf);
      }
    });
    for (const w of house.windows) {
      if (!w.box) continue;
      const count = Math.max(2, Math.round(w.width / 0.24));
      for (let k = 0; k < count; k++) {
        const u = ((k + 0.5) / count - 0.5) * w.width + (rand() - 0.5) * 0.05, petal = bloom(), size = 0.72 + rand() * 0.22;
        place(this.clumps, w.x + w.nz * u + w.nx * 0.2, w.bottom - 0.24, w.z - w.nx * u + w.nz * 0.2, size, 1, w.nx, w.nz,
          winter ? RED : petal, winter ? FIR : leaf);
      }
    }
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const matrix = new THREE.Matrix4(), at = new THREE.Vector3(), scale = new THREE.Vector3(), quaternion = new THREE.Quaternion();

/** Leaves and petals, each in its plant's own colour, nodding in the same wind as the trees and grass. */
export function flowerMaterial(reach: number): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  patchShader(material, `house-flowers ${reach}`, (shader) => {
    Object.assign(shader.uniforms, WIND_UNIFORMS);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aPetal;
attribute vec3 aBloom;
attribute vec3 aLeaf;
uniform float uWindStrength;
uniform vec2 uWindDir;
uniform float uWindTime;`)
      .replace('#include <color_vertex>', `#include <color_vertex>
vColor.rgb = aPetal > 1.5 ? color : aPetal > 0.5 ? color * aBloom : color * aLeaf;`)
      .replace('#include <project_vertex>', `if (aPetal > 0.5 && aBloom.r < 0.0) transformed = vec3(0.0);
vec3 plant = (modelMatrix * instanceMatrix[3]).xyz;
transformed *= 1.0 - smoothstep(${(reach * 0.75).toFixed(1)}, ${reach.toFixed(1)}, distance(cameraPosition, plant));
vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
float nod = 0.6 + 0.4 * sin(uWindTime * 2.1 + plant.x * 1.7 + plant.z * 1.3);
mvPosition.xz += uWindDir * (uWindStrength * nod * 0.16 * position.y * position.y);
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`);
    // Both sides of a petal are lit alike.
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
  });
  return material;
}

/** Earth and stones, white under snow. */
function bedMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  paintedFinish(material);
  patchShader(material, 'flower-bed-snow', (shader) => {
    shader.uniforms.uBedSnow = SNOW_UNIFORM;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vBedUp;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvBedUp = objectNormal.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uBedSnow;\nvarying float vBedUp;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.99), uBedSnow * smoothstep(0.4, 0.8, vBedUp));');
  });
  return material;
}
