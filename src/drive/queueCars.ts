import * as THREE from 'three';
import { TRAFFIC_CARS, buildCar } from '../carKit';
import { carFinish, lightBrakes, paintByInstance, rollWheels, trafficLook } from '../trafficCars';
import type { ShapeLine } from '../transit/track';
import { pointOn } from './busRun';
import { vehicleCircles } from './obstacles';
import { MOST_WAITING, type Queue, type WaitingCar } from './queue';
import type { VehicleCircle } from './traffic';

/** The cars stuck behind your tractor (see `queue.ts`), looking just like the town's traffic. */

const PAINTS = ['#2a9d8f', '#f2b632', '#b8402f', '#e9dcc0', '#5b7fa6', '#7a9a4c'];
/** Enough for a full line behind you and another driving off ahead. */
const DRAWN = MOST_WAITING * 2 + 2;
const LENGTH = 4.4, WIDTH = 1.8;
/** How far apart the points under a car are, to tilt it with the hill (metres). */
const HALF_BASE = 1.4;

interface DrawnCar { mesh: THREE.InstancedMesh; spin: THREE.InstancedBufferAttribute; braking: THREE.InstancedBufferAttribute; wheel: number }

export class QueueCars {
  readonly group = new THREE.Group();
  private readonly drawn: DrawnCar[];
  private readonly spot = new THREE.Object3D();
  private queue: Queue | null = null;

  constructor(private readonly way: ShapeLine, private readonly groundAt: (x: number, z: number) => number) {
    this.group.name = 'queue-cars';
    const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
    paintByInstance(paint);
    carFinish(paint);
    rollWheels(paint);
    lightBrakes(paint);
    const looks = TRAFFIC_CARS.map((spec) => trafficLook(buildCar(spec)));
    this.drawn = Array.from({ length: DRAWN }, (_, i) => {
      const look = looks[i % looks.length], shape = look.clone();
      const spin = new THREE.InstancedBufferAttribute(new Float32Array(1), 1), braking = new THREE.InstancedBufferAttribute(new Float32Array(1), 1);
      shape.setAttribute('wheelSpin', spin);
      shape.setAttribute('braking', braking);
      const mesh = new THREE.InstancedMesh(shape, paint, 1);
      mesh.setColorAt(0, new THREE.Color(PAINTS[i % PAINTS.length]));
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return { mesh, spin, braking, wheel: look.userData.wheelRadius as number };
    });
  }

  /** Where a car is in town, and which way it faces. */
  place(car: WaitingCar): { x: number; z: number; heading: number } {
    const { x, z, heading } = pointOn(this.way, Math.max(0, car.at));
    // Not yet at the start of the line: straight back from it.
    const short = Math.min(0, car.at);
    return { x: x - Math.cos(heading) * car.across + Math.sin(heading) * short, z: z + Math.sin(heading) * car.across + Math.cos(heading) * short, heading };
  }

  update(dt: number, queue: Queue): void {
    this.queue = queue;
    for (const { mesh } of this.drawn) mesh.visible = false;
    for (const car of queue.cars) {
      const { mesh, spin, braking, wheel } = this.drawn[car.id % DRAWN];
      const { x, z, heading } = this.place(car);
      const dx = Math.sin(heading) * HALF_BASE, dz = Math.cos(heading) * HALF_BASE;
      const front = this.groundAt(x + dx, z + dz), back = this.groundAt(x - dx, z - dz);
      this.spot.position.set(x, (front + back) / 2, z);
      this.spot.rotation.set(-Math.atan2(front - back, 2 * HALF_BASE), heading, 0, 'YXZ');
      this.spot.updateMatrix();
      mesh.setMatrixAt(0, this.spot.matrix);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = true;
      spin.setX(0, (spin.getX(0) + (car.speed * dt) / wheel) % (Math.PI * 2));
      braking.setX(0, car.braking ? 1 : 0);
      spin.needsUpdate = braking.needsUpdate = true;
    }
  }

  /** The parts of the cars to bump into near (x, z). */
  near(x: number, z: number, within: number): VehicleCircle[] {
    return (this.queue?.cars ?? []).flatMap((car) => {
      const at = this.place(car);
      if (Math.hypot(at.x - x, at.z - z) > within) return [];
      return vehicleCircles(at.x, at.z, at.heading, LENGTH, WIDTH).map((c) => ({ ...c, mx: at.x, mz: at.z }));
    });
  }
}
