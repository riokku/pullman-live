import * as THREE from 'three';
import type { MapControls } from 'three/examples/jsm/controls/MapControls.js';

/**
 * Keeps the camera on one bus as it drives. Zooming and turning still work;
 * dragging the map (panning) stops following.
 */
export class BusFollower {
  private readonly controls: MapControls;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly isOnMap: (object: THREE.Object3D) => boolean;
  private object: THREE.Object3D | null = null;
  /** true while gliding to a fixed spot rather than following a bus */
  private visiting = false;
  private readonly spot = new THREE.Object3D();
  private readonly expected = new THREE.Vector3();
  private readonly step = new THREE.Vector3();
  /** seconds left of the smooth move to the bus when following starts */
  private flying = 0;
  /** Called when following starts or stops; `busGone` is true when it stopped because the bus left the map (its run ended). */
  onChange?: (object: THREE.Object3D | null, busGone?: boolean) => void;

  constructor(controls: MapControls, camera: THREE.PerspectiveCamera, isOnMap: (object: THREE.Object3D) => boolean) {
    this.controls = controls;
    this.camera = camera;
    this.isOnMap = isOnMap;
  }

  get following(): THREE.Object3D | null {
    return this.visiting ? null : this.object;
  }

  /** how far from its target the camera should settle (metres) */
  private viewDistance = 220;
  /** which way from its target the camera should settle, or null to keep the way it's looking */
  private from: THREE.Vector3 | null = null;

  /** Glides the view over to a spot on the map, such as a stop picked from a list, from about `distance` away. */
  flyTo(x: number, y: number, z: number, distance = 220, from: THREE.Vector3 | null = null): void {
    this.viewDistance = distance;
    this.from = from?.clone().normalize() ?? null;
    if (this.object && !this.visiting) this.stop();
    this.spot.position.set(x, y, z);
    this.object = this.spot;
    this.visiting = true;
    this.flying = 1.6;
    this.controls.zoomToCursor = false;
  }

  start(object: THREE.Object3D): void {
    this.visiting = false;
    this.from = null;
    this.viewDistance = 220;
    this.object = object;
    this.flying = 1.5;
    // Zooming toward the cursor would slide the view off the bus.
    this.controls.zoomToCursor = false;
    this.onChange?.(object);
  }

  stop(busGone = false): void {
    if (!this.object) return;
    const wasVisiting = this.visiting;
    this.object = null;
    this.visiting = false;
    this.controls.zoomToCursor = true;
    if (!wasVisiting) this.onChange?.(null, busGone);
  }

  /** Moves the view with the bus. Call before the controls update. */
  beforeControls(dt: number): void {
    const object = this.object;
    if (!object) return;
    if (this.visiting && this.flying <= 0) {
      this.stop();
      return;
    }
    if (!this.visiting && (!this.isOnMap(object) || !object.visible)) {
      this.stop(!this.isOnMap(object));
      return;
    }
    const target = this.controls.target;
    const settling = this.flying > 0;
    this.flying -= dt;
    const k = settling ? 1 - Math.exp(-dt * 4) : 1;
    this.step.subVectors(object.position, target).multiplyScalar(k);
    target.add(this.step);
    this.camera.position.add(this.step);
    if (settling) {
      // Come in close enough to see the bus (or pull out far enough to see the whole spot).
      const offset = this.step.subVectors(this.camera.position, target);
      const length = offset.length();
      const want = this.visiting ? this.viewDistance : Math.min(length, this.viewDistance);
      if (this.from) { offset.divideScalar(length).lerp(this.from, k).normalize().multiplyScalar(length); this.camera.position.copy(target).add(offset); }
      if (Math.abs(length - want) > 5) this.camera.position.copy(target).addScaledVector(offset, THREE.MathUtils.lerp(length, want, k) / length);
    }
    this.expected.copy(target);
  }

  /** Stops following if the person dragged the map. Call after the controls update. */
  afterControls(): void {
    if (!this.object || this.flying > 0) return;
    const t = this.controls.target;
    if (Math.hypot(t.x - this.expected.x, t.z - this.expected.z) > 0.5) this.stop();
  }
}
