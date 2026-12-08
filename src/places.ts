import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapPlace } from './data';
import { placeCategory } from './palette';
import type { Terrain } from './terrain';

/** Coloured map pins over stores, restaurants and other places you can visit. */
export class PlacePins {
  readonly mesh: THREE.InstancedMesh;
  readonly places: MapPlace[];
  private readonly terrain: Terrain;
  private highlighted = -1;
  private shown: boolean[] | null = null;

  constructor(places: MapPlace[], terrain: Terrain) {
    this.places = places;
    this.terrain = terrain;
    const head = new THREE.SphereGeometry(1.3, 12, 8).translate(0, 5.2, 0);
    const point = new THREE.ConeGeometry(0.75, 2.6, 10).rotateX(Math.PI).translate(0, 3.6, 0);
    const stick = new THREE.CylinderGeometry(0.1, 0.1, 2.6, 5).translate(0, 1.3, 0);
    const geometry = mergeGeometries([head, point, stick])!;
    this.mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial(), places.length);
    this.mesh.name = 'places';
    const colour = new THREE.Color();
    places.forEach((place, i) => this.mesh.setColorAt(i, colour.set(placeCategory(place.k).colour)));
    this.update(null);
  }

  highlight(index: number): void {
    this.highlighted = index;
  }

  /** Shows only the pins this says yes to (pass null to show them all). The picked pin always stays. */
  filter(show: ((place: MapPlace, index: number) => boolean) | null): void {
    this.shown = show ? this.places.map(show) : null;
  }

  isShown(index: number): boolean {
    return !this.shown || this.shown[index] || index === this.highlighted;
  }

  /** Keeps pins a readable size at any zoom. */
  update(camera: THREE.Camera | null): void {
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion();
    this.places.forEach((place, i) => {
      p.set(place.x, this.terrain.heightAt(place.x, place.z), place.z);
      let scale = camera ? THREE.MathUtils.clamp(camera.position.distanceTo(p) / 180, 1, 5) : 1;
      if (i === this.highlighted) scale *= 1.5;
      else if (!this.isShown(i)) scale = 0;
      this.mesh.setMatrixAt(i, m.compose(p, q, s.setScalar(scale)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.computeBoundingSphere();
  }
}

/** A Google Maps link that opens the place's page (Maps URLs: free, no API key). */
export function googleMapsLink(name: string, address?: string): string {
  const query = [name, address, 'Pullman, WA'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
