import * as THREE from 'three';
import { toLocal } from './area';
import type { Terrain } from './terrain';

export type LocateResult =
  | { ok: true; x: number; z: number; accuracy: number; inTown: boolean }
  | { ok: false; reason: 'denied' | 'unavailable' | 'unsupported' };

/**
 * Finds where you are, only when you ask, and shows it as a blue dot.
 * The position stays in this browser tab: it is never sent anywhere.
 */
export class Locator {
  readonly group = new THREE.Group();
  /** The last place you were found, in map units, if it's inside the map. */
  here: { x: number; z: number } | null = null;
  private readonly dot: THREE.Mesh;
  private readonly halo: THREE.Mesh;
  private watchId: number | null = null;

  constructor(private readonly terrain: Terrain) {
    this.group.name = 'my-location';
    this.group.visible = false;
    this.dot = new THREE.Mesh(
      new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#1f6fe5', depthTest: false }),
    );
    const ring = new THREE.Mesh(
      new THREE.CircleGeometry(1.35, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false }),
    );
    this.halo = new THREE.Mesh(
      new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#1f6fe5', transparent: true, opacity: 0.15, depthWrite: false }),
    );
    ring.renderOrder = 10;
    this.dot.renderOrder = 11;
    this.dot.position.y = ring.position.y = 0.05;
    this.group.add(this.halo, ring, this.dot);
  }

  locate(): Promise<LocateResult> {
    if (!('geolocation' in navigator)) return Promise.resolve({ ok: false, reason: 'unsupported' });
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const result = this.place(position);
          // Keep the dot moving as you walk, while the page is open.
          if (this.watchId === null) this.watchId = navigator.geolocation.watchPosition((p) => this.place(p), () => {}, { enableHighAccuracy: true, maximumAge: 10_000 });
          resolve(result);
        },
        (error) => resolve({ ok: false, reason: error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable' }),
        { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
      );
    });
  }

  private place(position: GeolocationPosition): LocateResult & { ok: true } {
    const { x, z } = toLocal(position.coords.latitude, position.coords.longitude);
    const t = this.terrain;
    const inTown = x > t.minX && x < t.maxX && z > t.minZ && z < t.maxZ;
    const accuracy = position.coords.accuracy;
    this.here = inTown ? { x, z } : null;
    this.group.visible = inTown;
    if (inTown) {
      this.group.position.set(x, t.heightAt(x, z) + 0.6, z);
      this.halo.scale.setScalar(Math.min(Math.max(accuracy, 5), 300));
    }
    return { ok: true, x, z, accuracy, inTown };
  }

  /** Keeps the dot a readable size at any zoom. */
  update(camera: THREE.Camera): void {
    if (!this.group.visible) return;
    const scale = THREE.MathUtils.clamp(camera.position.distanceTo(this.group.position) / 60, 2, 40);
    this.dot.scale.setScalar(scale);
    (this.dot.parent!.children[1] as THREE.Mesh).scale.setScalar(scale);
  }
}
