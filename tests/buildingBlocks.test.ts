import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { drawInBlocks } from '../src/buildingBlocks';

/** Three buildings of two triangles each: two near each other, and one far away whose triangles are split up in the list. */
function town() {
  const triangle = (x: number, z: number) => [x, 0, z, x + 5, 0, z, x, 8, z];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    ...triangle(900, 900), ...triangle(10, 10), ...triangle(12, 10), ...triangle(40, 20), ...triangle(42, 20), ...triangle(905, 900),
  ], 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(54), 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, triangleOwner: new Uint32Array([2, 0, 0, 1, 1, 2]) };
}

describe('the buildings in blocks', () => {
  it('draws every triangle once, with its building, and not the whole mesh as well', () => {
    const layer = town();
    const blocks = drawInBlocks(layer).children as THREE.Mesh[];
    expect(layer.mesh.visible).toBe(false);
    expect(blocks.map((b) => [...b.geometry.index!.array])).toEqual([[0, 1, 2, 15, 16, 17], [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]]);
  });

  it('keeps the order the whole mesh draws its triangles in', () => {
    const layer = town();
    layer.mesh.geometry.setIndex([15, 16, 17, 9, 10, 11, 3, 4, 5, 0, 1, 2, 12, 13, 14, 6, 7, 8]);
    const blocks = drawInBlocks(layer).children as THREE.Mesh[];
    expect(blocks.map((b) => [...b.geometry.index!.array])).toEqual([[15, 16, 17, 0, 1, 2], [9, 10, 11, 3, 4, 5, 12, 13, 14, 6, 7, 8]]);
  });

  it('shares the whole mesh\'s numbers, material and shadows', () => {
    const layer = town();
    for (const block of drawInBlocks(layer).children as THREE.Mesh[]) {
      expect(block.geometry.getAttribute('position')).toBe(layer.mesh.geometry.getAttribute('position'));
      expect(block.geometry.getAttribute('color')).toBe(layer.mesh.geometry.getAttribute('color'));
      expect(block.material).toBe(layer.mesh.material);
      expect(block.castShadow && block.receiveShadow).toBe(true);
    }
  });

  it('knows how far each block reaches, so none is skipped while in view', () => {
    const blocks = drawInBlocks(town()).children as THREE.Mesh[];
    const at = new THREE.Vector3();
    for (const { geometry } of blocks) for (const corner of geometry.index!.array) {
      at.fromBufferAttribute(geometry.getAttribute('position'), corner);
      expect(geometry.boundingSphere!.distanceToPoint(at)).toBeLessThan(1e-3);
    }
  });

  it('still lets a tap find the building', () => {
    const layer = town();
    const blocks = drawInBlocks(layer);
    (layer.mesh.material as THREE.Material).side = THREE.DoubleSide;
    const hits = new THREE.Raycaster(new THREE.Vector3(11, 1, 50), new THREE.Vector3(0, 0, -1)).intersectObjects([layer.mesh, blocks], true);
    expect(hits[0].object).toBe(layer.mesh);
    expect(layer.triangleOwner[Math.floor(hits[0].face!.a / 3)]).toBe(0);
  });
});
