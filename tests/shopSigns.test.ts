import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { MapPlace } from '../src/data';
import type { Terrain } from '../src/terrain';

vi.spyOn(THREE.TextureLoader.prototype, 'load').mockReturnValue(new THREE.Texture());
const { PlacePins } = await import('../src/places');

const cafe: MapPlace = { n: 'Cafe', k: 'cafe', x: 0, z: 0 };
const kiosk: MapPlace = { n: 'Kiosk', k: 'kiosk', x: 50, z: 0 };
const flat = { heightAt: () => 10 } as unknown as Terrain;

describe('shop signs', () => {
  it('stand on the roof of the building a place is in, and on the ground elsewhere', () => {
    const building = new THREE.Mesh(new THREE.BoxGeometry(20, 8, 20).translate(0, 14, 0), new THREE.MeshBasicMaterial());
    const pins = new PlacePins([cafe, kiosk], flat);
    pins.standOnRoofs(building);
    pins.update(null);
    const heights = [0, 1].map((i) => {
      const m = new THREE.Matrix4();
      pins.mesh.getMatrixAt(i, m);
      return new THREE.Vector3().setFromMatrixPosition(m).y;
    });
    expect(heights[0]).toBeCloseTo(18);
    expect(heights[1]).toBeCloseTo(10);
  });
});
