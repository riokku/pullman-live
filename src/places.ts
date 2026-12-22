import * as THREE from 'three';
import type { MapPlace } from './data';
import { PLACE_CATEGORIES, placeCategory } from './palette';
import { patchShader } from './shaderPatch';
import type { Terrain } from './terrain';
import shopSigns from './ui/shop-signs.webp';

/** A sign's size (metres) before it's scaled for the view, post and roof included. */
const WIDTH = 4.6;
const HEIGHT = WIDTH * (176 / 120);
/** How far signs lean back to face a camera looking down on them: 0 stands upright, 1 faces it squarely. */
const LEAN = 0.75;

/**
 * Little shop signs on posts over stores, restaurants and other places you can visit: each a flat
 * picture that turns to face you, with its category's colour and emblem (drawn by tools/menu-art/).
 */
export class PlacePins {
  readonly mesh: THREE.InstancedMesh;
  readonly places: MapPlace[];
  /** The height each sign stands at: the ground, or the roof of the building the place is in. */
  private standing: number[];
  private highlighted = -1;
  private shown: boolean[] | null = null;

  constructor(places: MapPlace[], terrain: Terrain) {
    this.places = places;
    this.standing = places.map((place) => terrain.heightAt(place.x, place.z));
    const geometry = new THREE.PlaneGeometry(WIDTH, HEIGHT).translate(0, HEIGHT / 2, 0);
    const labels = PLACE_CATEGORIES.map((c) => c.label as string);
    geometry.setAttribute('signKind', new THREE.InstancedBufferAttribute(
      Float32Array.from(places, (place) => labels.indexOf(placeCategory(place.k).label)), 1));
    this.mesh = new THREE.InstancedMesh(geometry, signMaterial(), places.length);
    this.mesh.name = 'places';
    this.update(null);
  }

  /** Lifts the signs of places inside buildings onto the roofs, where they can be seen and tapped. */
  standOnRoofs(buildings: THREE.Mesh): void {
    const down = new THREE.Raycaster();
    down.firstHitOnly = true;
    const from = new THREE.Vector3(), direction = new THREE.Vector3(0, -1, 0);
    this.standing = this.places.map((place, i) => {
      down.set(from.set(place.x, this.standing[i] + 500, place.z), direction);
      const roof = down.intersectObject(buildings, false)[0];
      return roof ? Math.max(roof.point.y, this.standing[i]) : this.standing[i];
    });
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

  /** Keeps signs a readable size at any zoom, and turned to face you. */
  update(camera: THREE.Camera | null): void {
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion();
    if (camera) {
      const right = p.set(1, 0, 0).applyQuaternion(camera.quaternion);
      const turn = Math.atan2(-right.z, right.x);
      const lookingDown = Math.asin(THREE.MathUtils.clamp(-camera.getWorldDirection(p).y, -1, 1));
      q.setFromEuler(new THREE.Euler(-lookingDown * LEAN, turn, 0, 'YXZ'));
    }
    this.places.forEach((place, i) => {
      p.set(place.x, this.standing[i], place.z);
      let scale = camera ? THREE.MathUtils.clamp(camera.position.distanceTo(p) / 180, 1, 5) : 1;
      if (i === this.highlighted) scale *= 1.5;
      else if (!this.isShown(i)) scale = 0;
      this.mesh.setMatrixAt(i, m.compose(p, q, s.setScalar(scale)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.computeBoundingSphere();
  }
}

/** One picture holds every category's sign, side by side; each sign shows its own. It keeps its own light, so signs read at night. */
function signMaterial(): THREE.Material {
  const map = new THREE.TextureLoader().load(shopSigns);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({ map, alphaTest: 0.3, alphaToCoverage: true });
  patchShader(material, 'shop-signs', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float signKind;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.x = (vMapUv.x + signKind) / ${PLACE_CATEGORIES.length}.0;`);
  });
  return material;
}

/** A Google Maps link that opens the place's page (Maps URLs: free, no API key). */
export function googleMapsLink(name: string, address?: string): string {
  const query = [name, address, 'Pullman, WA'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
