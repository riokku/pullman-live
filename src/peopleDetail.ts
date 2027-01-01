import * as THREE from 'three';
import { buildPeople, outdoors } from './peopleKit';

/** People nearer than this (metres) are drawn as closely as they come... */
export const CLOSE_UP = 14;
/** ...and nearer than this, less so; further off, with their simple shape. */
export const NEARBY = 55;

/** The per-person numbers that go along with where they are (see `walkCycle`, `gestureArms` and `bendJoints`), and how many of each. */
const MOVES = { stride: 2, gesture: 2, bend: 3 } as const;
const MOVE_NAMES = Object.keys(MOVES) as (keyof typeof MOVES)[];

/** One look's people: where they all are, and the three shapes that draw the ones in view. */
interface Look { which: number; everyone: THREE.InstancedMesh; close: THREE.InstancedMesh; near: THREE.InstancedMesh; far: THREE.InstancedMesh }

/**
 * Draws a crowd with finer shapes the nearer people are to the camera (decisions 0191 and 0246).
 * `everyone` is a mesh per look (some may be missing) in its close-up shape, kept up to date by
 * whoever moves the people but never drawn itself; `near` and `far` are each look's simpler shapes.
 * Each frame, `update` sorts everybody showing into one of their look's meshes, so the hidden ones
 * cost nothing.
 */
export class NearAndFar {
  readonly group = new THREE.Group();
  private readonly looks: Look[] = [];
  /** Where the camera was when they were last drawn (none yet: nobody's close up). */
  private eye: THREE.Vector3 | null = null;

  constructor(everyone: readonly (THREE.InstancedMesh | undefined)[], near: readonly THREE.BufferGeometry[], far: readonly THREE.BufferGeometry[]) {
    far.forEach((shape, k) => {
      const all = everyone[k];
      if (!all) { shape.dispose(); near[k].dispose(); return; }
      // The close shape shares the look's own corners, with its own list of people.
      const close = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(all.geometry.attributes)) close.setAttribute(name, attribute);
      close.setIndex(all.geometry.index);
      this.looks.push({ which: k, everyone: all, close: this.drawn(close, all), near: this.drawn(near[k], all), far: this.drawn(shape, all) });
    });
  }

  private drawn(shape: THREE.BufferGeometry, all: THREE.InstancedMesh): THREE.InstancedMesh {
    const people = all.instanceMatrix.count;
    for (const name of MOVE_NAMES) {
      if (all.geometry.getAttribute(name)) shape.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(people * MOVES[name]), MOVES[name]));
    }
    const mesh = new THREE.InstancedMesh(shape, all.material, people);
    if (all.instanceColor) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(people * 3), 3);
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

  /** Changes what everyone has on to suit the weather (see `outdoors`), for townspeople only: nobody moves, and each keeps the colour they wear. */
  changeClothes(): void {
    const people = outdoors();
    for (const detail of ['close', 'near', 'far'] as const) {
      const shapes = buildPeople(detail, people);
      for (const look of this.looks) {
        const mesh = look[detail], was = mesh.geometry, now = shapes[look.which];
        for (const name of MOVE_NAMES) {
          const moves = was.getAttribute(name);
          if (moves) now.setAttribute(name, moves);
        }
        mesh.geometry = now;
        was.dispose();
      }
    }
  }

  /** Shares everybody showing out between the shapes, once they've all moved. */
  update(): void {
    for (const { everyone, close, near, far } of this.looks) {
      close.count = near.count = far.count = 0;
      const at = everyone.instanceMatrix.array;
      for (let i = 0; i < everyone.instanceMatrix.count; i++) {
        const o = i * 16;
        // Hidden people are shrunk to nothing.
        if (at[o] === 0 && at[o + 1] === 0 && at[o + 2] === 0) continue;
        const away = this.eye ? Math.hypot(at[o + 12] - this.eye.x, at[o + 13] - this.eye.y, at[o + 14] - this.eye.z) : CLOSE_UP;
        this.copy(everyone, i, away < CLOSE_UP ? close : away < NEARBY ? near : far);
      }
      for (const mesh of [close, near, far]) {
        mesh.visible = mesh.count > 0;
        if (!mesh.visible) continue;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        for (const name of MOVE_NAMES) {
          const moves = mesh.geometry.getAttribute(name);
          if (moves) moves.needsUpdate = true;
        }
      }
    }
  }

  private copy(from: THREE.InstancedMesh, i: number, to: THREE.InstancedMesh): void {
    const slot = to.count++;
    const at = from.instanceMatrix.array, into = to.instanceMatrix.array;
    for (let n = 0; n < 16; n++) into[slot * 16 + n] = at[i * 16 + n];
    if (from.instanceColor && to.instanceColor) to.instanceColor.setXYZ(slot, from.instanceColor.getX(i), from.instanceColor.getY(i), from.instanceColor.getZ(i));
    for (const name of MOVE_NAMES) {
      const moves = from.geometry.getAttribute(name);
      if (!moves) continue;
      const mine = to.geometry.getAttribute(name);
      for (let k = 0; k < MOVES[name]; k++) mine.setComponent(slot, k, moves.getComponent(i, k));
    }
  }
}
