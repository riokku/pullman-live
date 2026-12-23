import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { curvePlace, GroundBlocks, stretchesOf } from '../src/groundBlocks';

/** Flat ground 2 km across of small triangles, in rows from north to south. */
function ground(): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(2000, 2000, 80, 80).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  mesh.name = 'land';
  return mesh;
}
const camera = (x: number, z: number, height: number) => {
  const c = new THREE.PerspectiveCamera(50, 1, 1, 10000);
  c.position.set(x, height, z);
  c.up.set(0, 0, -1);
  c.lookAt(x, 0, z);
  return c;
};
const triangles = (mesh: THREE.Mesh, from: number, to: number) => {
  const index = mesh.geometry.index!, out: string[] = [];
  for (let i = from; i < to; i += 3) out.push([0, 1, 2].map((k) => index.getX(i + k)).join());
  return out;
};
const drawn = (mesh: THREE.Mesh) => (mesh.children as THREE.Mesh[]).filter((s) => s.visible)
  .flatMap((s) => triangles(s, s.geometry.drawRange.start, s.geometry.drawRange.start + s.geometry.drawRange.count));

describe('the ground in blocks', () => {
  it('keeps every triangle, and leaves the old order to whoever holds it', () => {
    const mesh = ground(), old = mesh.geometry.index!, was = old.array.slice(), before = triangles(mesh, 0, old.count);
    new GroundBlocks().add(mesh);
    expect(old.array).toEqual(was);
    expect(triangles(mesh, 0, old.count).sort()).toEqual(before.sort());
  });

  it('draws all of it once from high up, in one stretch', () => {
    const mesh = ground(), blocks = new GroundBlocks(), all = triangles(mesh, 0, mesh.geometry.index!.count).sort();
    blocks.add(mesh);
    blocks.update(camera(0, 0, 5000));
    expect(drawn(mesh).sort()).toEqual(all);
    expect(mesh.children.filter((s) => s.visible)).toHaveLength(1);
  });

  it('draws everything in view, and much less than all of it, from close by', () => {
    const mesh = ground(), blocks = new GroundBlocks(), position = mesh.geometry.getAttribute('position');
    blocks.add(mesh);
    for (const [x, z] of [[0, 0], [430, -610], [-880, 700]]) {
      const c = camera(x, z, 200);
      blocks.update(c);
      const shown = new Set(drawn(mesh)), frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
      const every = triangles(mesh, 0, mesh.geometry.index!.count);
      const inView = every.filter((t) => t.split(',').some((i) => frustum.containsPoint(new THREE.Vector3().fromBufferAttribute(position, +i))));
      expect(inView.length).toBeGreaterThan(0);
      expect(inView.filter((t) => !shown.has(t))).toEqual([]);
      expect(shown.size).toBeLessThan(every.length / 2);
    }
  });

  it('draws nothing when all of it is out of view', () => {
    const mesh = ground(), blocks = new GroundBlocks();
    blocks.add(mesh);
    blocks.update(camera(9000, 9000, 100));
    expect(drawn(mesh)).toEqual([]);
  });

  it('leaves small things and those that cast shadows whole', () => {
    const small = new THREE.Mesh(new THREE.BoxGeometry()), caster = ground();
    caster.castShadow = true;
    for (const mesh of [small, caster]) {
      new GroundBlocks().add(mesh);
      expect(mesh.children).toHaveLength(0);
    }
  });

  it('draws each part of a mesh of several materials in its own', () => {
    const mesh = ground(), [a, b] = [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()], count = mesh.geometry.index!.count, half = count / 2;
    const parts = [triangles(mesh, 0, half).sort(), triangles(mesh, half, count).sort()];
    mesh.geometry.addGroup(0, half, 0);
    mesh.geometry.addGroup(half, half, 1);
    mesh.material = [a, b];
    const blocks = new GroundBlocks();
    blocks.add(mesh);
    blocks.update(camera(0, 0, 5000));
    const shown = (mesh.children as THREE.Mesh[]).filter((s) => s.visible);
    expect(shown.map((s) => s.material)).toEqual([a, b]);
    expect(shown.map((s) => triangles(s, s.geometry.drawRange.start, s.geometry.drawRange.start + s.geometry.drawRange.count).sort())).toEqual(parts);
  });

  it('looks like the whole mesh even when that changes later', () => {
    const mesh = ground();
    new GroundBlocks().add(mesh);
    mesh.material = new THREE.MeshBasicMaterial();
    mesh.receiveShadow = true;
    for (const stretch of mesh.children as THREE.Mesh[]) {
      expect(stretch.material).toBe(mesh.material);
      expect(stretch.receiveShadow).toBe(true);
    }
  });
});

describe('stretches', () => {
  it('join over small gaps', () => {
    expect(stretchesOf([{ start: 0, end: 300 }, { start: 600, end: 900 }])).toEqual([[0, 900]]);
  });

  it('are never more than eight, joined where the gaps are smallest', () => {
    const blocks = Array.from({ length: 10 }, (_, i) => ({ start: i * 100000 + (i === 5 ? -20000 : 0), end: i * 100000 + 10000 }));
    const out = stretchesOf(blocks);
    expect(out).toHaveLength(8);
    expect(out).toContainEqual([400000, 510000]);
  });
});

describe('the curve through the blocks', () => {
  it('goes to every block once, each next to the last', () => {
    const at = new Map<number, [number, number]>();
    for (let c = -64; c < 64; c++) for (let r = -64; r < 64; r++) at.set(curvePlace(c, r), [c, r]);
    expect(at.size).toBe(128 * 128);
    for (let i = 1; i < 128 * 128; i++) {
      const [a, b] = [at.get(i - 1)!, at.get(i)!];
      expect(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])).toBe(1);
    }
  });
});
