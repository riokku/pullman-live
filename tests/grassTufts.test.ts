import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GrassTufts, tuftShape } from '../src/grassTufts';
import { PavedGround } from '../src/pavedGround';

/** Flat ground 100 m each way, 10 m up, on a 10 m grid. */
const terrain = { minX: -100, minZ: -100, maxX: 100, maxZ: 100, step: 10, cols: 21, rows: 21, heightAt: () => 10 };

function lawn(paved = new PavedGround(terrain), long = false) {
  const geometry = new THREE.BufferGeometry();
  const points = terrain.cols * terrain.rows;
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: points }, () => [0, 1, 0]).flat(), 3));
  geometry.setAttribute('aHollow', new THREE.Float32BufferAttribute(new Float32Array(points).fill(0.5), 1));
  const ground = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial());
  return new GrassTufts(terrain, ground, paved, () => (long ? 1.9 : 1), { reach: 20, across: 8 });
}

/** Lets the grass finish filling round a point. */
function settle(grass: GrassTufts, x = 0, y = 12, z = 0) {
  for (let i = 0; i < 20; i++) grass.update(new THREE.Vector3(x, y, z));
}

/** Every tuft that shows: where it stands and how tall it is. */
function growing(grass: GrassTufts) {
  const foot = grass.mesh.geometry.getAttribute('aFoot'), tuft = grass.mesh.geometry.getAttribute('aTuft');
  return Array.from({ length: foot.count }, (_, i) => ({ x: foot.getX(i), y: foot.getY(i), z: foot.getZ(i), height: tuft.getY(i) })).filter((t) => t.height > 0);
}

/** A flat surface over part of the ground. */
function slab(width: number, depth: number, x = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2));
  mesh.position.set(x, 10, z);
  return mesh;
}

describe('ground with something laid over it', () => {
  it('is covered under the surface and just past its edge, and nowhere else', () => {
    const paved = new PavedGround(terrain);
    paved.lay(slab(10, 4, 20, 0));
    expect(paved.work(1000)).toBe(true);
    expect(paved.covers(20, 0)).toBe(true);
    expect(paved.covers(24.9, 1.9)).toBe(true);
    expect(paved.covers(26, 0)).toBe(false);
    expect(paved.covers(20, 3)).toBe(false);
    expect(paved.covers(0, 0)).toBe(false);
  });

  it('leaves out upright faces, and counts everywhere off the map as covered', () => {
    const paved = new PavedGround(terrain);
    paved.lay(new THREE.Mesh(new THREE.PlaneGeometry(10, 1)));
    paved.work(1000);
    expect(paved.covers(0, 0)).toBe(false);
    expect(paved.covers(500, 0)).toBe(true);
  });
});

describe('marking a little at a time', () => {
  it('gets there in the end, and says when', () => {
    const paved = new PavedGround(terrain);
    paved.lay(new THREE.Mesh(new THREE.PlaneGeometry(180, 180, 60, 60).rotateX(-Math.PI / 2)));
    expect(paved.work(0)).toBe(false);
    let turns = 1;
    while (!paved.work(0)) turns++;
    expect(turns).toBeGreaterThan(5);
    for (let x = -89; x < 90; x += 3.7) for (let z = -89; z < 90; z += 4.3) expect(paved.covers(x, z)).toBe(true);
    expect(paved.covers(95, 0)).toBe(false);
  });
});

describe('grass tufts', () => {
  it('stand a unit tall, from the ground up', () => {
    const shape = tuftShape();
    shape.computeBoundingBox();
    expect(shape.boundingBox!.min.y).toBe(0);
    expect(shape.boundingBox!.max.y).toBeGreaterThan(0.8);
    expect(shape.boundingBox!.max.y).toBeLessThanOrEqual(1);
  });

  it('stand on the ground all round the camera', () => {
    const grass = lawn();
    settle(grass);
    const tufts = growing(grass);
    expect(tufts.every((t) => t.y === 10)).toBe(true);
    for (const [x, z] of [[-19, 0], [19, 0], [0, -19], [0, 19]]) {
      expect(tufts.some((t) => Math.hypot(t.x - x, t.z - z) < 2)).toBe(true);
    }
  });

  it('never grow through a street, even one laid later', () => {
    const paved = new PavedGround(terrain);
    const grass = lawn(paved);
    settle(grass);
    const onStreet = () => growing(grass).filter((t) => Math.abs(t.x) < 4).length;
    expect(onStreet()).toBeGreaterThan(0);
    paved.lay(slab(8, 200));
    settle(grass);
    expect(onStreet()).toBe(0);
    expect(growing(grass).length).toBeGreaterThan(0);
  });

  it('are the same whenever you come back', () => {
    const grass = lawn();
    settle(grass);
    const before = growing(grass);
    settle(grass, 60, 12, 40);
    expect(growing(grass)).not.toEqual(before);
    settle(grass);
    expect(growing(grass)).toEqual(before);
  });

  it('grow longer where the grass is left long', () => {
    const tallest = (long: boolean) => { const grass = lawn(undefined, long); settle(grass); return Math.max(...growing(grass).map((t) => t.height)); };
    expect(tallest(true)).toBeGreaterThan(tallest(false) * 1.5);
  });

  it('are hidden from high up, and under snow', () => {
    const grass = lawn();
    settle(grass);
    expect(grass.mesh.visible).toBe(true);
    settle(grass, 0, 60);
    expect(grass.mesh.visible).toBe(false);
    grass.buried = true;
    settle(grass);
    expect(grass.mesh.visible).toBe(false);
  });
});
