import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { StillThings } from '../src/stillThings';
import { TILE } from '../src/townTiles';

const ball = new THREE.SphereGeometry(1, 24, 16);
const spots = [[10, 10], [TILE * 3 + 5, 20], [30, 40], [-TILE * 2 - 9, 700], [TILE * 3 + 60, 90]];

function posts(): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(ball, new THREE.MeshBasicMaterial(), spots.length);
  spots.forEach(([x, z], i) => { mesh.setMatrixAt(i, new THREE.Matrix4().setPosition(x, 2, z)); mesh.setColorAt(i, new THREE.Color(i / 10, 0, 0)); });
  mesh.name = 'posts';
  return mesh;
}
const partsOf = (o: THREE.Object3D) => o.children as THREE.InstancedMesh[];
const placesOf = (part: THREE.InstancedMesh) => Array.from({ length: part.count }, (_, i) => { const m = new THREE.Matrix4(); part.getMatrixAt(i, m); return [m.elements[12], m.elements[14]]; });

describe('small things drawn in blocks', () => {
  it('draws every thing once, in its own colour, in the part for its block', () => {
    const whole = posts();
    new StillThings().add(whole);
    const parts = partsOf(whole);
    expect(parts).toHaveLength(3);
    expect(whole.layers.mask).toBe(0);
    expect(parts.flatMap(placesOf).sort()).toEqual([...spots].sort());
    const colour = new THREE.Color();
    for (const part of parts) placesOf(part).forEach(([x, z], k) => {
      part.getColorAt(k, colour);
      expect(colour.r).toBeCloseTo(spots.findIndex((s) => s[0] === x && s[1] === z) / 10);
    });
  });

  it('hides parts too far off to see, or draws them simply', () => {
    const gone = posts(), simple = posts(), far = new THREE.PlaneGeometry(), still = new StillThings();
    still.add(gone, { from: 300 });
    still.add(simple, { from: 300, shape: far });
    still.update(new THREE.Vector3(20, 5, 20));
    expect(partsOf(gone).map((p) => p.visible)).toEqual([true, false, false]);
    expect(partsOf(simple).map((p) => p.visible)).toEqual([true, true, true]);
    expect(partsOf(simple).map((p) => p.geometry === far)).toEqual([false, true, true]);
    still.update(new THREE.Vector3(TILE * 3, 5, 20));
    expect(partsOf(gone).map((p) => p.visible)).toEqual([false, true, false]);
    expect(partsOf(simple)[1].geometry).toBe(ball);
  });

  it('follows its whole when the seasons change how that looks', () => {
    const whole = posts(), snowy = new THREE.MeshBasicMaterial();
    new StillThings().add(whole);
    whole.material = snowy;
    whole.castShadow = true;
    for (const part of partsOf(whole)) { expect(part.material).toBe(snowy); expect(part.castShadow).toBe(true); }
  });

  it('splits loose lines too, keeping both ends together', () => {
    const points = [[0, 5, 0], [10, 5, 0], [TILE * 2 + 1, 5, 0], [TILE * 2 + 9, 6, 0], [20, 5, 3], [30, 5, 3]];
    const wires = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))), new THREE.LineBasicMaterial());
    new StillThings().add(wires, { from: 200 });
    const parts = wires.children as THREE.LineSegments[];
    expect(parts.map((p) => p.geometry.attributes.position.count)).toEqual([4, 2]);
    expect([...parts[1].geometry.attributes.position.array]).toEqual([...points[2], ...points[3]]);
  });

  it('hides far blocks of things that came in blocks already', () => {
    const blocks = new THREE.Group(), still = new StillThings();
    for (const x of [0, 1000]) blocks.add(new THREE.Mesh(new THREE.BoxGeometry().translate(x, 0, 0)));
    still.hideFar(blocks, 500);
    still.update(new THREE.Vector3(0, 5, 0));
    expect(blocks.children.map((b) => b.visible)).toEqual([true, false]);
  });

  it('leaves small kinds alone', () => {
    const few = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 4);
    new StillThings().add(few);
    expect(few.children).toHaveLength(0);
    expect(few.layers.mask).toBe(1);
  });
});
