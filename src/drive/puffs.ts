import * as THREE from 'three';

/**
 * Little low-poly puffs for drive mode: tyre smoke in a drift, dust kicked
 * up off the road, and a cloud when the car lands a jump. Each puff swells,
 * drifts up and away, slows, then shrinks to nothing. Drawn as one
 * instanced mesh; when every puff is in use, the oldest is reused.
 */

/** At most this many puffs at once. */
export const MOST_PUFFS = 160;

export interface PuffStart {
  x: number;
  y: number;
  z: number;
  /** its velocity as it leaves (m/s) */
  vx: number;
  vy: number;
  vz: number;
  /** its biggest size (metres across) */
  size: number;
  /** how long it lasts (seconds) */
  life: number;
  colour: THREE.ColorRepresentation;
}

interface Puff extends PuffStart {
  age: number;
}

/** Puffs slow down like this, per second. */
const DRAG = 2.2;
/** A puff swells to full size over this share of its life, then shrinks over the last part. */
const SWELL = 0.25;
const FADE = 0.4;

/** How big a puff is (a share of its full size) at `share` of the way through its life. */
export function puffScale(share: number): number {
  if (share <= 0 || share >= 1) return 0;
  if (share < SWELL) return 0.35 + 0.65 * (share / SWELL);
  if (share > 1 - FADE) return (1 - share) / FADE;
  return 1;
}

export class Puffs {
  readonly mesh: THREE.InstancedMesh;
  private readonly puffs: (Puff | null)[] = new Array(MOST_PUFFS).fill(null);
  /** Where the next puff goes: round and round, reusing the oldest. */
  private next = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly colour = new THREE.Color();
  private readonly hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  private readonly stretch = new THREE.Vector3();

  /**
   * `mist` draws pale, see-through spray (water or snow thrown up by the
   * wheels): unlit and rounder, so it reads as mist rather than stones in grey weather.
   */
  constructor(options: { mist?: boolean } = {}) {
    // A little see-through, so they read as smoke and dust rather than stones.
    const material = options.mist
      ? new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false })
      : new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.6, depthWrite: false });
    // Rounded and smoothly shaded, so they read as puffs rather than stones.
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), material, MOST_PUFFS);
    this.mesh.name = options.mist ? 'drive-spray' : 'drive-puffs';
    this.mesh.frustumCulled = false;
    for (let i = 0; i < MOST_PUFFS; i++) {
      this.mesh.setMatrixAt(i, this.hidden);
      this.mesh.setColorAt(i, this.colour.set('#ffffff'));
    }
    this.mesh.count = 0;
  }

  /** How many puffs are showing. */
  get count(): number {
    return this.puffs.filter(Boolean).length;
  }

  add(start: PuffStart): void {
    const i = this.next;
    this.next = (this.next + 1) % MOST_PUFFS;
    this.puffs[i] = { ...start, age: 0 };
    this.mesh.setColorAt(i, this.colour.set(start.colour));
    this.mesh.instanceColor!.needsUpdate = true;
    this.drawOnlyPuffs();
  }

  /** Moves every puff on by `dt` seconds. */
  update(dt: number): void {
    const slowing = Math.exp(-DRAG * dt);
    let changed = false;
    this.puffs.forEach((p, i) => {
      if (!p) return;
      changed = true;
      p.age += dt;
      if (p.age >= p.life) {
        this.puffs[i] = null;
        this.mesh.setMatrixAt(i, this.hidden);
        return;
      }
      p.vx *= slowing; p.vz *= slowing;
      p.vy = p.vy * slowing + 0.4 * dt; // smoke keeps rising a little
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const size = p.size * puffScale(p.age / p.life);
      // Turned a little as it goes, so a row of puffs doesn't look stamped out.
      this.matrix.makeRotationY(i + p.age).scale(this.stretch.set(size, size * 0.8, size)).setPosition(p.x, p.y, p.z);
      this.mesh.setMatrixAt(i, this.matrix);
    });
    if (!changed) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.drawOnlyPuffs();
  }

  /** The graphics card isn't sent the empty places after the last puff: most of the time, that's all of them. */
  private drawOnlyPuffs(): void {
    let last = MOST_PUFFS;
    while (last > 0 && !this.puffs[last - 1]) last--;
    this.mesh.count = last;
  }

  /** Clears every puff away (when driving stops). */
  clear(): void {
    this.puffs.fill(null);
    for (let i = 0; i < MOST_PUFFS; i++) this.mesh.setMatrixAt(i, this.hidden);
    this.mesh.count = 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
