import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ARROW_HEIGHT, BUS_LAMPS, SIGN, buildBus, busLight, designOf } from '../src/transit/busModel';
import { FACE, furLight, WRAP } from '../src/transit/busWrap';

describe('storybook bus', () => {
  const bus = buildBus();
  const box = (g: THREE.BufferGeometry) => (g.computeBoundingBox(), g.boundingBox!);

  it('splits into the painted livery and the rest, both carrying the painted light', () => {
    for (const part of [bus.livery, bus.rest]) {
      expect(part.index).toBeNull();
      expect(part.getAttribute('color').count).toBe(part.getAttribute('position').count);
    }
    // The livery's colours are only the light (a tint), so the painting shows through.
    const livery = bus.livery.getAttribute('color');
    for (let i = 0; i < livery.count; i += 97) expect(Math.abs(livery.getX(i) - livery.getZ(i))).toBeLessThan(0.2);
  });

  it('is a toy-sized city bus standing on the ground, facing north', () => {
    const all = box(bus.livery).clone().union(box(bus.rest));
    expect(all.min.y).toBeCloseTo(0, 2);
    expect(all.max.z - all.min.z).toBeGreaterThan(10);
    expect(all.max.z - all.min.z).toBeLessThan(11);
    // Its roof stands about 3.3 m tall.
    expect(box(bus.rest).max.y).toBeGreaterThan(3.25);
    // Its route's sign is at the north (-z) end, just clear of its board over the windscreen.
    const ray = new THREE.Raycaster(new THREE.Vector3(0.3, SIGN.y, -8), new THREE.Vector3(0, 0, 1));
    const board = ray.intersectObject(new THREE.Mesh(bus.rest, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })))[0].point.z;
    expect(board - SIGN.z).toBeGreaterThan(0);
    expect(board - SIGN.z).toBeLessThan(0.02);
  });

  it('paints the light warm on top and cool underneath', () => {
    const low = busLight(0.2), high = busLight(3.2);
    expect(high.r).toBeGreaterThan(low.r);
    expect(low.b).toBeGreaterThan(low.r);
    expect(high.r).toBeGreaterThan(high.b);
  });

  it('stays within a triangle budget, as every bus on the map is drawn with it', () => {
    const triangles = (bus.livery.getAttribute('position').count + bus.rest.getAttribute('position').count) / 3;
    expect(triangles).toBeLessThan(5000);
  });

  it('is skinned all round, with nothing inside out', () => {
    const seen = (side: THREE.Side) => [bus.livery, bus.rest].map((g) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side })));
    const outsides = seen(THREE.FrontSide), both = seen(THREE.DoubleSide), ray = new THREE.Raycaster();
    const middle = new THREE.Vector3();
    for (let turn = 0; turn < 360; turn += 7) {
      for (const from of [1.2, 3, 9]) {
        for (const [y, z] of [[1, -3], [1.6, 0], [2.4, 3]]) {
          const angle = THREE.MathUtils.degToRad(turn);
          const eye = new THREE.Vector3(Math.sin(angle) * 14, from, Math.cos(angle) * 14);
          ray.set(eye, middle.set(0, y, z).sub(eye).normalize());
          const first = ray.intersectObjects(both)[0], outside = ray.intersectObjects(outsides)[0];
          expect(outside?.distance).toBeCloseTo(first.distance, 5);
        }
      }
    }
  });

  it('keeps its doors clear of the wheels and bumpers', () => {
    const meshes = [bus.livery, bus.rest].map((g) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
    const ray = new THREE.Raycaster();
    // The doors are on the kerb side, the right of a bus facing north (+x); tyres and bumpers stand out past the body.
    for (const [from, to] of [[-4.5, -3.44], [-0.03, 1.03]]) {
      for (let z = from; z <= to; z += 0.1) {
        for (const y of [0.55, 0.8, 1.2, 1.8, 2.3]) {
          ray.set(new THREE.Vector3(5, y, z), new THREE.Vector3(-1, 0, 0));
          expect(ray.intersectObjects(meshes)[0].point.x).toBeLessThan(1.32);
        }
      }
    }
  });

  it('shines after dark from its windows, sign and lamps, and nowhere else', () => {
    const glow = bus.rest.getAttribute('glow'), position = bus.rest.getAttribute('position');
    const at = new THREE.Vector3();
    let lit = 0;
    for (let i = 0; i < glow.count; i++) {
      if (glow.getX(i) === 0) continue;
      lit++;
      at.fromBufferAttribute(position, i);
      // On the skin of the bus, above the bumpers and under the roof.
      expect(Math.abs(at.x) > 1.15 || Math.abs(at.z) > 4.8).toBe(true);
      expect(at.y).toBeGreaterThan(0.6);
      expect(at.y).toBeLessThan(2.95);
    }
    expect(lit).toBeGreaterThan(300);
    expect(lit).toBeLessThan(glow.count / 2);
    expect(bus.livery.getAttribute('glow')).toBeUndefined();
  });

  it('lays the painting over the windows along the sides, but not the doors or the windows at the ends', () => {
    const film = bus.rest.getAttribute('film'), position = bus.rest.getAttribute('position');
    let filmed = 0;
    for (let i = 0; i < film.count; i++) {
      if (film.getX(i) === 0) continue;
      filmed++;
      expect(film.getX(i)).toBeLessThan(0.6); // still see-through
      expect(Math.abs(position.getX(i))).toBeGreaterThan(1.15);
      // The driver's window, on the left at the front, is clear.
      if (position.getX(i) < 0) expect(position.getZ(i)).toBeGreaterThan(-2.95);
    }
    expect(filmed).toBeGreaterThan(100);
  });

  it('is covered from end to end and top to bottom by the painting', () => {
    const livery = box(bus.livery);
    expect(WRAP.length).toBeCloseTo(10, 5);
    expect(livery.min.y).toBeGreaterThan(WRAP.low);
    expect(livery.max.y).toBeLessThan(WRAP.high);
  });

  it("paints the cougar's face the same on both sides of its nose, with a pale muzzle and dark eyes", () => {
    const plain = () => 0.5;
    expect(furLight(FACE - 0.42, 1.02, plain)).toBeCloseTo(furLight(FACE + 0.42, 1.02, plain), 5);
    expect(furLight(FACE + 0.42, 1.02, plain)).toBeGreaterThan(0.78);
    expect(furLight(FACE + 0.92, 2.83, plain)).toBeLessThan(0.27);
  });

  it("puts the lamps' glows on the modelled lamps, warm ones in front and red ones behind", () => {
    const mesh = new THREE.Mesh(bus.rest, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const glow = bus.rest.getAttribute('glow'), ray = new THREE.Raycaster();
    for (const [lamps, end] of [[BUS_LAMPS.front, -1], [BUS_LAMPS.back, 1]] as const) {
      for (const [x, y, z] of lamps) {
        ray.set(new THREE.Vector3(x, y, end * 8), new THREE.Vector3(0, 0, -end));
        const hit = ray.intersectObject(mesh)[0];
        expect(Math.abs(hit.point.z - z)).toBeLessThan(0.08);
        const corner = hit.face!.a;
        expect(glow.getX(corner)).toBeGreaterThan(0.5);
        if (end > 0) expect(glow.getY(corner)).toBeLessThan(0.1);
        else expect(glow.getY(corner)).toBeGreaterThan(0.8);
      }
    }
  });

  it("leaves the map's heading arrow showing on top of the roof", () => {
    // The arrow lies over the front half of the roof, from 1.4 m to 4.2 m ahead of the middle (-z), 1.05 m either side.
    const meshes = [bus.livery, bus.rest].map((g) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
    const ray = new THREE.Raycaster();
    for (const x of [-1.0, -0.5, 0, 0.5, 1.0]) {
      for (const z of [-4.2, -3.5, -2.8, -2.1, -1.4]) {
        ray.set(new THREE.Vector3(x, 10, z), new THREE.Vector3(0, -1, 0));
        const top = ray.intersectObjects(meshes)[0]?.point.y ?? 0;
        // The roof is right under the arrow, and nothing on it stands in the way.
        expect(top).toBeGreaterThan(3.25);
        expect(top).toBeLessThan(ARROW_HEIGHT);
      }
    }
  });
});

describe('the two paint designs', () => {
  it('puts the hills on the 25- buses and the cougar on every other, known or not', () => {
    // Both numbers are in the live feed's sample (tests/vehiclepositions-sample.pb).
    expect(designOf('25-324')).toBe('hills');
    expect(designOf('315')).toBe('cougar');
    expect(designOf('325')).toBe('cougar');
    expect(designOf(undefined)).toBe('cougar');
  });

  it('keeps one shape, but runs the hills over the last window on each side alone', () => {
    const cougar = buildBus('cougar').rest, hills = buildBus('hills').rest;
    const filmed = (rest: typeof cougar) => { const film = rest.getAttribute('film'); return Array.from({ length: film.count }, (_, i) => i).filter((i) => film.getX(i) > 0); };
    expect(hills.getAttribute('position').array).toEqual(cougar.getAttribute('position').array);
    // The bus faces north (-z), so its back is at +z.
    expect(filmed(hills).length).toBeGreaterThan(0);
    for (const i of filmed(hills)) expect(hills.getAttribute('position').getZ(i)).toBeGreaterThan(3);
    expect(filmed(cougar).some((i) => cougar.getAttribute('position').getZ(i) < 0)).toBe(true);
  });
});
