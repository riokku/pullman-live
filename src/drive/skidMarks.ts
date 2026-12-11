import * as THREE from 'three';

/** How many stretches of tyre mark are kept; the oldest go first. */
const MOST_MARKS = 900;
/** A tyre mark's width (metres). */
const TYRE_WIDTH = 0.32;

/**
 * Dark tyre marks left on the road while the car drifts: short flat strips
 * from where each back wheel was to where it is now. The newest replace the
 * oldest, so there are never too many, and they're cleared when you stop.
 */
export class SkidMarks {
  readonly mesh: THREE.InstancedMesh;
  private next = 0;
  private readonly m = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly size = new THREE.Vector3();

  /** `opacity`: how dark the marks are (a drift's are 0.6; the lighter scuffs of running wide, less). */
  constructor(opacity = 0.6, name = 'drive-skid-marks') {
    const material = new THREE.MeshBasicMaterial({
      color: '#1e1e1e', transparent: true, opacity, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, MOST_MARKS);
    this.mesh.name = name;
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
  }

  /** How many strips are showing. */
  get count(): number {
    return this.mesh.count;
  }

  /** A strip of tyre mark from (x0, z0) to (x1, z1), at ground height y. */
  add(x0: number, z0: number, x1: number, z1: number, y: number): void {
    const dx = x1 - x0, dz = z1 - z0;
    const length = Math.hypot(dx, dz);
    if (length < 0.01) return;
    this.turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.atan2(dx, dz));
    this.m.compose(this.at.set((x0 + x1) / 2, y + 0.05, (z0 + z1) / 2), this.turn, this.size.set(TYRE_WIDTH, 1, length + 0.05));
    this.mesh.setMatrixAt(this.next, this.m);
    this.next = (this.next + 1) % MOST_MARKS;
    this.mesh.count = Math.min(MOST_MARKS, this.mesh.count + 1);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    this.mesh.count = 0;
    this.next = 0;
  }
}
