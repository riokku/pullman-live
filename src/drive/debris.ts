import * as THREE from 'three';

/**
 * Bits that fly off the car in a hard knock: little chips of paint, trim
 * and glass. Each one is thrown out, tumbles, bounces on the ground, comes
 * to rest and then shrinks away. Drawn as one instanced mesh; when every
 * bit is in use, the oldest is reused.
 */

/** At most this many bits at once. */
export const MOST_BITS = 80;
/** How fast bits fall (m/s per second): a little more than real, so they land quickly. */
const GRAVITY = 14;
/** How much of its speed a bit keeps when it bounces: up and along. */
const BOUNCE = 0.35;
const SKID = 0.55;
/** A bit shrinks away over this last part of its life (seconds). */
const SHRINK = 0.6;

export interface BitStart {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** how big it is (metres across) */
  size: number;
  /** how long it lasts (seconds) */
  life: number;
  colour: THREE.ColorRepresentation;
}

interface Bit extends BitStart {
  age: number;
  /** how it tumbles: about this line, this fast (radians per second) */
  axis: THREE.Vector3;
  spin: number;
  turn: THREE.Quaternion;
}

/** One step of a bit's flight: falls, moves and bounces off the ground at `ground`. Changes `bit` in place. */
export function flyBit(bit: { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number }, dt: number, ground: number): boolean {
  bit.vy -= GRAVITY * dt;
  bit.x += bit.vx * dt;
  bit.y += bit.vy * dt;
  bit.z += bit.vz * dt;
  const floor = ground + bit.size * 0.3;
  if (bit.y >= floor) return false;
  bit.y = floor;
  bit.vy = Math.abs(bit.vy) < 1 ? 0 : -bit.vy * BOUNCE;
  bit.vx *= SKID;
  bit.vz *= SKID;
  return true;
}

export class Debris {
  readonly mesh: THREE.InstancedMesh;
  private readonly bits: (Bit | null)[] = new Array(MOST_BITS).fill(null);
  private next = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly colour = new THREE.Color();
  private readonly hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  private readonly place = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly step = new THREE.Quaternion();

  /** `glow` draws bright, unlit sparks (from scraping along a wall) rather than chips. */
  constructor(options: { glow?: boolean } = {}) {
    // Flat, chunky chips rather than cubes; sparks are little streaks.
    const material = options.glow ? new THREE.MeshBasicMaterial() : new THREE.MeshLambertMaterial({ flatShading: true });
    const shape = options.glow ? new THREE.BoxGeometry(0.5, 0.5, 2) : new THREE.BoxGeometry(1, 0.35, 0.7);
    this.mesh = new THREE.InstancedMesh(shape, material, MOST_BITS);
    this.mesh.name = options.glow ? 'drive-sparks' : 'drive-debris';
    this.mesh.frustumCulled = false;
    for (let i = 0; i < MOST_BITS; i++) {
      this.mesh.setMatrixAt(i, this.hidden);
      this.mesh.setColorAt(i, this.colour.set('#ffffff'));
    }
  }

  /** How many bits are showing. */
  get count(): number {
    return this.bits.filter(Boolean).length;
  }

  add(start: BitStart): void {
    const i = this.next;
    this.next = (this.next + 1) % MOST_BITS;
    const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    const turn = new THREE.Quaternion().setFromAxisAngle(axis, Math.random() * Math.PI * 2);
    this.bits[i] = { ...start, age: 0, axis, spin: 6 + Math.random() * 10, turn };
    this.mesh.setColorAt(i, this.colour.set(start.colour));
    this.mesh.instanceColor!.needsUpdate = true;
  }

  /** Moves every bit on by `dt` seconds; `groundAt` gives the height of the ground under a spot. */
  update(dt: number, groundAt: (x: number, z: number) => number): void {
    let changed = false;
    for (let i = 0; i < MOST_BITS; i++) {
      const bit = this.bits[i];
      if (!bit) continue;
      changed = true;
      bit.age += dt;
      if (bit.age >= bit.life) {
        this.bits[i] = null;
        this.mesh.setMatrixAt(i, this.hidden);
        continue;
      }
      const resting = bit.vx === 0 && bit.vy === 0 && bit.vz === 0;
      if (!resting) {
        if (flyBit(bit, dt, groundAt(bit.x, bit.z))) bit.spin *= 0.5;
        if (bit.vy === 0 && Math.hypot(bit.vx, bit.vz) < 0.3) { bit.vx = bit.vz = 0; bit.spin = 0; }
        if (bit.spin > 0) bit.turn.multiply(this.step.setFromAxisAngle(bit.axis, bit.spin * dt));
      }
      const left = bit.life - bit.age;
      const size = bit.size * Math.min(1, left / SHRINK);
      this.matrix.compose(this.place.set(bit.x, bit.y, bit.z), bit.turn, this.scale.setScalar(size));
      this.mesh.setMatrixAt(i, this.matrix);
    }
    if (changed) this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    this.bits.fill(null);
    for (let i = 0; i < MOST_BITS; i++) this.mesh.setMatrixAt(i, this.hidden);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
