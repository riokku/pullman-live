import * as THREE from 'three';

/** Traffic cars nearer than this (metres) are drawn closely; further off, with their simple shape. */
export const CAR_CLOSE_UP = 80;

/** The numbers each car carries besides where it is and its colour (see `trafficCars.ts`). */
const MOVES = ['wheelSpin', 'braking', 'indicate'] as const;

/** One look's cars: where they all are, and the two shapes that draw the ones showing. */
interface Look { everyone: THREE.InstancedMesh; near: THREE.InstancedMesh; far: THREE.InstancedMesh }

/**
 * Draws the traffic with close-up shapes near the camera and simple ones further off (decision
 * 0196). `everyone` is a mesh per look, kept up to date by whoever drives the cars but never drawn
 * itself; `far` is each look's simple shape. Each frame, `update` sorts every car showing into the
 * near or far mesh of its look, with its colour and its wheels', brakes' and signals' numbers.
 */
export class NearAndFarCars {
  readonly group = new THREE.Group();
  private readonly looks: Look[];
  /** Where the camera was when they were last drawn (none yet: they're all near). */
  private eye: THREE.Vector3 | null = null;
  private readonly colour = new THREE.Color();

  constructor(everyone: readonly THREE.InstancedMesh[], far: readonly THREE.BufferGeometry[]) {
    this.looks = everyone.map((all, k) => {
      // The near shape shares the look's own corners, with its own list of cars.
      const close = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(all.geometry.attributes)) close.setAttribute(name, attribute);
      return { everyone: all, near: this.drawn(close, all), far: this.drawn(far[k], all) };
    });
  }

  private drawn(shape: THREE.BufferGeometry, all: THREE.InstancedMesh): THREE.InstancedMesh {
    const cars = all.instanceMatrix.count;
    for (const name of MOVES) shape.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(cars), 1));
    const mesh = new THREE.InstancedMesh(shape, all.material, cars);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cars * 3).fill(1), 3);
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.raycast = () => {}; // never picked by taps or clicks
    mesh.onBeforeRender = (_renderer, _scene, camera) => {
      this.eye = (this.eye ?? new THREE.Vector3()).setFromMatrixPosition(camera.matrixWorld);
    };
    this.group.add(mesh);
    return mesh;
  }

  /** Shares every car showing out between the near and far shapes, once they've all moved. */
  update(): void {
    for (const { everyone, near, far } of this.looks) {
      near.count = far.count = 0;
      const at = everyone.instanceMatrix.array;
      for (let i = 0; i < everyone.instanceMatrix.count; i++) {
        const o = i * 16;
        // Hidden cars are shrunk to nothing.
        if (at[o] === 0 && at[o + 1] === 0 && at[o + 2] === 0) continue;
        const away = this.eye ? Math.hypot(at[o + 12] - this.eye.x, at[o + 13] - this.eye.y, at[o + 14] - this.eye.z) : 0;
        this.copy(everyone, i, away < CAR_CLOSE_UP ? near : far);
      }
      for (const mesh of [near, far]) {
        mesh.visible = mesh.count > 0;
        if (!mesh.visible) continue;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.needsUpdate = true;
        for (const name of MOVES) mesh.geometry.getAttribute(name).needsUpdate = true;
      }
    }
  }

  private copy(from: THREE.InstancedMesh, i: number, to: THREE.InstancedMesh): void {
    const slot = to.count++;
    const at = from.instanceMatrix.array, into = to.instanceMatrix.array;
    for (let n = 0; n < 16; n++) into[slot * 16 + n] = at[i * 16 + n];
    if (from.instanceColor) {
      from.getColorAt(i, this.colour);
      to.setColorAt(slot, this.colour);
    }
    for (const name of MOVES) {
      const moves = from.geometry.getAttribute(name);
      if (moves) (to.geometry.getAttribute(name) as THREE.InstancedBufferAttribute).setX(slot, moves.getX(i));
    }
  }

  /** Lets go of the meshes, and the simple shapes (the near ones are the looks' own). */
  dispose(): void {
    for (const { near, far } of this.looks) {
      near.dispose();
      far.dispose();
      far.geometry.dispose();
    }
  }
}
