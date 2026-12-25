import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MapArea, MapRoad } from '../src/data';
import { blockCar, clearSpaces, LOT_FULLNESS, lotFullness, PARKED_COLOURS, PARKED_LENGTH, ParkedCars, parkCars, parkingSpaces, standingOn, USUALLY } from '../src/parkedCars';
import { insideRing, SPACE_WIDTH, spaceLines } from '../src/parkingLots';
import { loadTrafficLooks } from '../src/trafficCars';

const rectangle = (x0: number, z0: number, x1: number, z1: number) => [x0, z0, x1, z0, x1, z1, x0, z1, x0, z0];
// A 200 m × 24 m lot with one aisle down its middle, far from any lot in the photos.
const lot = rectangle(-2500, 0, -2300, 24);
const lines = spaceLines({ roads: [{ k: 'service', w: 6, p: [-2500, 12, -2300, 12], a: 1 } as MapRoad], areas: [{ k: 'parking', p: lot } as MapArea] });
const spaces = parkingSpaces(lines);
const anywhere = () => true;

describe('the spaces cars park in', () => {
  it('are the gaps between neighbouring lines, one fewer than the lines on each side', () => {
    expect(spaces).toHaveLength(lines.length - 2);
    for (const s of spaces) {
      expect(insideRing(s.x, s.z, lot)).toBe(true);
      // In is away from the aisle.
      expect(Math.sign(s.inZ)).toBe(Math.sign(s.z - 12));
      const beside = lines.filter((l) => Math.abs(l.x0 - s.x) < SPACE_WIDTH / 2 + 0.01 && Math.sign(l.z0 - 12) === Math.sign(s.z - 12));
      expect(beside).toHaveLength(2);
    }
  });

  it('leave out ones a car would not fit in', () => {
    const tight = [{ x0: 0, z0: 0, x1: 0, z1: 4 }, { x0: SPACE_WIDTH, z0: 0, x1: SPACE_WIDTH, z1: 4 }];
    expect(parkingSpaces(tight)).toEqual([]);
  });
});

describe('parked cars', () => {
  const cars = parkCars(spaces, anywhere);

  it('are the same every time, one to a space, about as many as usual', () => {
    expect(parkCars(spaces, anywhere)).toEqual(cars);
    for (const [i, a] of cars.entries()) for (const b of cars.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2.3);
    // Over a wide area, that is: in any one lot they bunch up.
    const wide = Array.from({ length: 2500 }, (_, i) => ({ x: -9000 + (i % 50) * 37, z: -9000 + Math.floor(i / 50) * 37, inX: 0, inZ: 1, length: 5 }));
    expect(Math.abs(parkCars(wide, anywhere).length / wide.length - USUALLY)).toBeLessThan(0.04);
  });

  it('line up with their spaces, most of them nose in', () => {
    let nose = 0;
    for (const c of cars) {
      expect(Math.abs(Math.cos(c.heading))).toBeGreaterThan(0.998);
      if (Math.sign(Math.cos(c.heading)) === Math.sign(c.z - 12)) nose++;
    }
    expect(nose / cars.length).toBeGreaterThan(0.6);
  });

  it('fill each lot as the photos show', () => {
    for (const { x, z, full } of LOT_FULLNESS) {
      const here = Array.from({ length: 900 }, (_, i) => ({ x: x + (i % 30) - 15, z: z + Math.floor(i / 30) - 15, inX: 0, inZ: 1, length: 5 }));
      const share = parkCars(here, anywhere).length / 900;
      expect(Math.abs(share - lotFullness(x, z))).toBeLessThan(0.3);
      if (full < 0.1) expect(share).toBeLessThan(0.15);
    }
    expect(lotFullness(-2400, 12)).toBe(USUALLY);
  });

  it('are fewer on phones, and never anywhere a computer has none', () => {
    const some = parkCars(spaces, anywhere, 0.5);
    expect(some.length).toBeLessThan(cars.length);
    for (const c of some) expect(cars).toContainEqual(c);
  });

  it('come in colours whose shares add up', () => {
    expect(PARKED_COLOURS.reduce((sum, c) => sum + c[1], 0)).toBeCloseTo(1);
  });

  it('keep off trees, islands and paths', () => {
    const clear = clearSpaces([{ x: 0, z: 2, r: 0.5 }], [rectangle(9, -5, 11, 5)], [{ k: 'path', w: 2, p: [20, -10, 20, 10] } as MapRoad]);
    expect(clear(0, 0, 0, 1)).toBe(false);
    expect(clear(10, 0, 0, 1)).toBe(false);
    expect(clear(20.5, 0, 0, 1)).toBe(false);
    expect(clear(5, 0, 0, 1)).toBe(true);
  });

  it('tilt with the slope of the lot, nose up when it climbs', () => {
    const at = standingOn({ x: 10, z: 10, heading: 0 }, (_x, z) => z * 0.1);
    const nose = new THREE.Vector3(0, 0, 1).transformDirection(at), up = new THREE.Vector3(0, 1, 0).transformDirection(at);
    expect(nose.y).toBeCloseTo(0.0995, 3);
    expect(up.y).toBeGreaterThan(0.99);
    expect(new THREE.Vector3().setFromMatrixPosition(at).y).toBeCloseTo(1.03);
    expect(at.determinant()).toBeCloseTo(1);
  });

  it('are drawn closely nearby, simply further off and as blocks beyond', async () => {
    const row = [0, 100, 500].map((x) => ({ x, z: 0, heading: 0, look: 0, colour: '#ffffff' }));
    const parked = new ParkedCars(row, () => 0, await loadTrafficLooks(), { close: 50, simple: 200 }, () => {});
    parked.update(new THREE.Vector3(0, 5, 0));
    const counts = () => (parked.group.children as THREE.InstancedMesh[]).map((m) => m.count);
    expect(counts()).toEqual([1, 1, 0, 0, 0, 0, 1, 2]);
    parked.update(new THREE.Vector3(500, 5, 0));
    expect(counts()).toEqual([1, 0, 0, 0, 0, 0, 2, 1]);
    // Marked as changing, so a fight leaves them whole: thinned, the next pick would run past their end.
    for (const mesh of parked.group.children as THREE.InstancedMesh[]) expect(mesh.instanceMatrix.usage).toBe(THREE.DynamicDrawUsage);
  });

  it('have a far-off shape as long as the real one, in a few faces', () => {
    const shape = blockCar();
    shape.computeBoundingBox();
    expect(shape.boundingBox!.max.z - shape.boundingBox!.min.z).toBeCloseTo(PARKED_LENGTH);
    expect(shape.getAttribute('position').count / 3).toBeLessThan(30);
    // Every face looks outwards or up, never in.
    const at = shape.getAttribute('position'), n = shape.getAttribute('normal');
    for (let i = 0; i < at.count; i++) expect(at.getX(i) * n.getX(i) + (at.getY(i) - 0.5) * n.getY(i) + at.getZ(i) * n.getZ(i)).toBeGreaterThan(-0.05);
  });
});
