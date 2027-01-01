import * as THREE from 'three';
import { carFinish } from '../trafficCars';
import { box } from '../vehicleKit';
import { Part } from './streetKit';

/** How wide the blade clears, and how far ahead of the truck's middle it is (metres). */
export const BLADE_WIDE = 3.1, BLADE_AHEAD = 3.35;
/** A row of the cleared track every this far, and how many are kept: more than the whole way. */
const ROW = 0.9, MOST_ROWS = 2200;
/** The bank of snow pushed to the right: how wide and high. */
const BANK = { wide: 0.95, high: 0.34 };
const LIFT = 0.06;
/** Across each row: the cleared street's two edges, then the bank's foot, top and far foot. */
const ACROSS = 5;

/** The truck's plough blade and its flashing light, and the street cleared behind it. */
export class PloughPicture {
  readonly group = new THREE.Group();
  private readonly rig = new THREE.Group();
  private readonly lamp: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly track: THREE.Mesh;
  private rows = 0;
  private last: { x: number; z: number } | null = null;
  /** Whether the row before joins on to the next one. */
  private joined = false;
  private clock = 0;

  constructor(private readonly groundAt: (x: number, z: number) => number) {
    this.group.name = 'snow-plough';
    const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
    carFinish(paint);
    const blade = new THREE.Mesh(bladeShape(), paint);
    blade.castShadow = true;
    this.lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.2, 10), new THREE.MeshBasicMaterial({ color: '#ff9a1f' }));
    this.lamp.position.set(0, 2.2, 0.35);
    this.rig.add(blade, this.lamp);

    const geometry = new THREE.BufferGeometry(), points = MOST_ROWS * ACROSS, colours = new Float32Array(points * 3), index: number[] = [];
    const damp = new THREE.Color('#4d4b4e'), snow = new THREE.Color('#eef2fa'), shade = new THREE.Color('#c9d4e8');
    for (let r = 0; r < MOST_ROWS; r++) [damp, damp, shade, snow, shade].forEach((c, i) => c.toArray(colours, (r * ACROSS + i) * 3));
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points * 3), 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(points * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    for (let r = 1; r < MOST_ROWS; r++) for (const i of [0, 2, 3]) {
      const a = (r - 1) * ACROSS + i, b = r * ACROSS + i;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
    geometry.setIndex(index);
    geometry.setDrawRange(0, 0);
    this.track = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.track.frustumCulled = false;
    this.track.receiveShadow = true;
    this.group.add(this.rig, this.track);
  }

  /** How many rows of the track are laid. */
  get length(): number { return this.rows; }

  /** Before a fresh go: all the snow's back. */
  reset(): void {
    this.rows = 0;
    this.last = null;
    this.joined = false;
    this.track.geometry.setDrawRange(0, 0);
  }

  /** Keeps the blade on the truck, and lays cleared street behind it while it's `working`. */
  update(dt: number, truck: THREE.Object3D, heading: number, working: boolean): void {
    this.clock += dt;
    this.rig.position.copy(truck.position);
    this.rig.quaternion.copy(truck.quaternion);
    this.lamp.material.color.set(Math.sin(this.clock * 8) > 0 ? '#ffb13d' : '#8a4a10');
    if (!working) { this.joined = false; this.last = null; return; }
    const fx = Math.sin(heading), fz = Math.cos(heading), x = truck.position.x + fx * (BLADE_AHEAD - 0.5), z = truck.position.z + fz * (BLADE_AHEAD - 0.5);
    if (this.last && Math.hypot(x - this.last.x, z - this.last.z) < ROW) return;
    if (this.rows >= MOST_ROWS) return;
    this.last = { x, z };
    this.lay(x, z, fx, fz);
  }

  private lay(x: number, z: number, fx: number, fz: number): void {
    const at = this.track.geometry.getAttribute('position') as THREE.BufferAttribute, row = this.rows * ACROSS, half = BLADE_WIDE / 2;
    // A break in the track: this row starts again on top of the last one, folded to nothing.
    if (!this.joined && this.rows && this.rows < MOST_ROWS - 2) {
      for (const copy of [0, 1]) for (let i = 0; i < ACROSS; i++) {
        if (copy === 0) at.setXYZ(row + i, at.getX(row - ACROSS), at.getY(row - ACROSS), at.getZ(row - ACROSS));
        else { const [px, py, pz] = this.point(x, z, fx, fz, -half, 0); at.setXYZ(row + ACROSS + i, px, py, pz); }
      }
      this.rows += 2;
      this.joined = true;
      this.lay(x, z, fx, fz);
      return;
    }
    // (Right of the way you're going is -x when heading south.)
    const wobble = 0.85 + 0.3 * Math.abs(Math.sin(this.rows * 1.7) * Math.sin(this.rows * 0.61));
    ([[-half, 0], [half, 0], [half - 0.05, 0], [half + BANK.wide * 0.45, BANK.high * wobble], [half + BANK.wide * wobble, -0.04]] as const)
      .forEach(([out, up], i) => at.setXYZ(row + i, ...this.point(x, z, fx, fz, out, up)));
    this.rows++;
    this.joined = true;
    at.needsUpdate = true;
    this.track.geometry.setDrawRange(0, Math.max(0, this.rows - 1) * 18);
  }

  private point(x: number, z: number, fx: number, fz: number, out: number, up: number): [number, number, number] {
    const px = x - fz * out, pz = z + fx * out;
    return [px, this.groundAt(px, pz) + LIFT + up, pz];
  }
}

/** A curved yellow blade across the front, turned to push the snow to the right, on a frame. */
function bladeShape(): THREE.BufferGeometry {
  const part = new Part(), turn = (shape: THREE.BufferGeometry) => shape.rotateY(0.32).translate(0, 0, BLADE_AHEAD);
  for (let i = 0; i < 6; i++) {
    // Strips up the blade, leaning back and then forward again at the top.
    const a = -0.55 + i * 0.3, y = 0.16 + i * 0.145, back = Math.cos(a) * 0.3;
    part.add(turn(box(BLADE_WIDE * 1.06, 0.17, 0.05, 0, 0, 0).rotateX(-a * 0.8).translate(0, y, 0.3 - back)), i === 0 ? '#3a3d42' : '#f0b429');
  }
  for (const x of [-1, -0.33, 0.33, 1]) part.add(turn(box(0.07, 0.78, 0.1, x, 0.14, -0.06)), '#c98a1a');
  for (const x of [-1.5, 1.5]) part.add(turn(box(0.05, 0.5, 0.05, x, 0.95, 0)), '#e0532f');
  for (const x of [-0.5, 0.5]) part.add(box(0.12, 0.14, 0.9, x, 0.42, 2.75), '#3a3d42');
  return part.finish(1.2);
}
