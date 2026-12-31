import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { carFinish } from '../trafficCars';
import { paintedLight } from '../vehicleKit';
import { flyBit } from './debris';
import type { CheeseStack } from './cheeseStack';

/**
 * The cheese run's tins: a tower of them standing in the pickup's bed, bending as it sways (see
 * `cheeseStack.ts`), and the ones that have fallen off, which bounce away down the road. Plain gold
 * tins, bigger than life so you can count them from behind.
 */

const RADIUS = 0.36;
const TALL = 0.23;
/** The middle of the pickup's bed, in the truck's own space (metres). */
const BED = { y: 0.88, z: -1.6 };
/** The top of a full stack leans this far (radians) just before a tin goes. */
const TOP_LEAN = 0.5;
/** The bend is gentle low down and sharper towards the top. */
const BENDS = 1.6;
/** A fallen tin rolls about for this long (seconds), then shrinks away over the last part. */
const LASTS = 6;
const SHRINKS = 0.6;

/** One round tin: a gold side with a cream paper band, and a paler lid with a rim. Its foot is at 0. */
export function cheeseTin(): THREE.BufferGeometry {
  const part = (geometry: THREE.BufferGeometry, y: number, colour: string) => {
    const g = geometry.toNonIndexed().translate(0, y, 0);
    const at = g.getAttribute('position'), colours = new Float32Array(at.count * 3);
    const base = new THREE.Color(colour), light = new THREE.Color();
    for (let i = 0; i < at.count; i++) base.clone().multiply(paintedLight(at.getY(i), TALL, light)).toArray(colours, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    return g;
  };
  const ring = (radius: number, tall: number) => new THREE.CylinderGeometry(radius, radius, tall, 20);
  return mergeGeometries([
    part(ring(RADIUS * 0.96, TALL - 0.02), TALL / 2, '#e0a02e'),
    part(ring(RADIUS * 0.985, TALL * 0.46), TALL / 2, '#f6e6bd'),
    part(ring(RADIUS, 0.035), 0.0175, '#c98a22'),
    part(ring(RADIUS, 0.035), TALL - 0.0175, '#f4c351'),
  ])!;
}

interface Fallen { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; age: number; turn: THREE.Quaternion; axis: THREE.Vector3; spin: number }

export class CheeseLoad {
  readonly mesh: THREE.InstancedMesh;
  /** The tins still aboard come first; each one that falls keeps its own place in the list. */
  private readonly fallen = new Map<number, Fallen>();
  private readonly matrix = new THREE.Matrix4();
  private readonly own = new THREE.Matrix4();
  private readonly place = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly step = new THREE.Quaternion();
  private readonly size = new THREE.Vector3();
  private readonly tilt = new THREE.Euler();

  constructor(private readonly most: number) {
    const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
    carFinish(paint);
    this.mesh = new THREE.InstancedMesh(cheeseTin(), paint, most);
    this.mesh.name = 'cheese-tins';
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
  }

  /** A fresh load: nothing rolling about in the road. */
  reset(): void {
    this.fallen.clear();
  }

  /** Where tin `i` stands on the truck, bent over with the stack. */
  private standing(i: number, stack: CheeseStack, into: THREE.Matrix4): THREE.Matrix4 {
    // Each tin leans a little more than the one under it, so the tower curves.
    const side = (stack.side.pos / stack.holds) * TOP_LEAN, along = (stack.along.pos / stack.holds) * TOP_LEAN;
    let x = 0, y = BED.y, z = BED.z, bend = 0;
    for (let n = 0; n <= i; n++) {
      bend = ((n + 1) / this.most) ** BENDS;
      if (n === i) break;
      x += Math.sin(side * bend) * TALL;
      z += Math.sin(along * bend) * TALL;
      y += Math.cos(Math.hypot(side, along) * bend) * TALL;
    }
    // Not stacked perfectly: each sits a finger's width off the last.
    x += Math.sin(i * 2.4) * 0.025;
    z += Math.cos(i * 1.7) * 0.025;
    return into.compose(this.place.set(x, y, z), this.turn.setFromEuler(this.tilt.set(along * bend, i * 0.9, -side * bend)), this.size.setScalar(1));
  }

  /** The top tin has just gone (the stack no longer counts it): it flies off the way it was leaning, with the truck's speed. */
  drop(truck: THREE.Object3D, stack: CheeseStack, vx: number, vz: number): void {
    const i = stack.tins;
    truck.updateMatrixWorld();
    this.matrix.multiplyMatrices(truck.matrixWorld, this.standing(i, stack, this.own));
    this.matrix.decompose(this.place, this.turn, this.size);
    const out = new THREE.Vector3(stack.side.pos, 0, stack.along.pos).normalize().transformDirection(truck.matrixWorld);
    this.fallen.set(i, {
      x: this.place.x, y: this.place.y, z: this.place.z,
      vx: vx * 0.7 + out.x * 3.4, vy: 2.2, vz: vz * 0.7 + out.z * 3.4,
      size: RADIUS, age: 0, turn: this.turn.clone(), axis: new THREE.Vector3(out.z, 0, -out.x), spin: 9,
    });
  }

  update(dt: number, truck: THREE.Object3D, stack: CheeseStack, groundAt: (x: number, z: number) => number): void {
    truck.updateMatrixWorld();
    for (let i = 0; i < this.most; i++) {
      const loose = this.fallen.get(i);
      if (i < stack.tins) this.matrix.multiplyMatrices(truck.matrixWorld, this.standing(i, stack, this.own));
      else if (loose && loose.age < LASTS) {
        loose.age += dt;
        flyBit(loose, dt, groundAt(loose.x, loose.z) + RADIUS * 0.6);
        // It rolls as fast as it's still going.
        const rolling = Math.min(loose.spin, Math.hypot(loose.vx, loose.vz) / RADIUS + (loose.vy === 0 ? 0 : 3));
        loose.turn.premultiply(this.step.setFromAxisAngle(loose.axis, rolling * dt));
        this.matrix.compose(this.place.set(loose.x, loose.y, loose.z), loose.turn, this.size.setScalar(Math.min(1, Math.max(0, LASTS - loose.age) / SHRINKS)));
      } else this.matrix.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(i, this.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
