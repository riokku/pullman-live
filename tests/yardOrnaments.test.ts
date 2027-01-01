import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { YardOrnaments, YARD_THINGS, yardSpots } from '../src/yardOrnaments';
import { YARD_SHAPES, type YardThing } from '../src/yardShapes';

/** Houses 10 m wide and 8 deep in a row, facing south onto a street. */
const doors = Array.from({ length: 200 }, (_, i) => ({ x: i * 30, z: 0, nx: 0, nz: 1 }));
const inHouse = (x: number, z: number) => z < 0 && z > -8 && Math.abs(x - Math.round(x / 30) * 30) < 5;
const open = (x: number, z: number) => !inHouse(x, z) && z < 12;
const spots = yardSpots(doors, open);
const seasons = ['spring', 'summer', 'fall', 'winter', 'snow'] as const;

describe("what's in the yards", () => {
  it('stands clear of the house and the street, front things in front and back things behind', () => {
    expect(spots.length).toBeGreaterThan(200);
    for (const { kind, x, z } of spots) {
      const { room, yard } = YARD_THINGS[kind];
      expect(yard === 'front' ? z > 0 : z < -5, kind).toBe(true);
      for (const [dx, dz] of [[room, 0], [-room, 0], [0, room], [0, -room]]) expect(open(x + dx, z + dz), kind).toBe(true);
    }
  });

  it('leaves the way to the front door clear', () => {
    for (const { kind, x } of spots) if (YARD_THINGS[kind].yard === 'front') expect(Math.abs(x - Math.round(x / 30) * 30)).toBeGreaterThan(1.2);
  });

  it('never has two things in one place at once', () => {
    for (const when of seasons) {
      const out = spots.filter((s) => YARD_THINGS[s.kind].out.includes(when));
      out.forEach((a, i) => { for (const b of out.slice(i + 1, i + 8)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(YARD_THINGS[a.kind].room * 1.3); });
    }
  });

  it('is the same on every visit', () => expect(yardSpots(doors, open)).toEqual(spots));

  it('uses every kind of thing, and each has a shape that stands on the ground', () => {
    for (const kind of Object.keys(YARD_THINGS) as YardThing[]) {
      // (The driveways' things are placed by `drivewayLife.ts`, the apartments' by `apartmentLife.ts`.)
      expect(spots.some((s) => s.kind === kind), kind).toBe(['front', 'back'].includes(YARD_THINGS[kind].yard));
      const shape = YARD_SHAPES[kind]();
      shape.computeBoundingBox();
      expect(Math.abs(shape.boundingBox!.min.y), kind).toBeLessThan(0.12);
      expect(shape.getAttribute('position').count / 3, kind).toBeLessThan(1400);
    }
  });
});

describe('drawing them', () => {
  const ornaments = new YardOrnaments(() => 5, false);
  ornaments.furnish(spots);
  const count = (kind: YardThing) => { const m = ornaments.group.getObjectByName(`yard-${kind}`) as THREE.InstancedMesh; return m.visible ? m.count : 0; };
  const hit = spots.filter((s) => s.kind === 'gnome')[3], camera = new THREE.Vector3(hit.x + 40, 30, 20);

  it('changes with the seasons', () => {
    ornaments.setSeason('summer', false);
    ornaments.update(camera, 0.1);
    expect([count('snowman'), count('pumpkins')]).toEqual([0, 0]);
    expect(count('chairs') + count('picnic') + count('barbecue')).toBeGreaterThan(0);
    ornaments.setSeason('winter', true);
    ornaments.update(camera, 0.1);
    expect(count('snowman') + count('sled')).toBeGreaterThan(0);
    expect(count('chairs')).toBe(0);
  });

  it('draws nothing far from the camera', () => {
    ornaments.update(new THREE.Vector3(3000, 2000, 20), 0.1);
    expect((Object.keys(YARD_THINGS) as YardThing[]).every((k) => count(k) === 0)).toBe(true);
  });

  it('sends what a car hits flying, and stands it up again afterwards', () => {
    ornaments.setSeason('summer', false);
    ornaments.update(camera, 0.1);
    const mesh = ornaments.group.getObjectByName('yard-gnome') as THREE.InstancedMesh, m = new THREE.Matrix4();
    const standing = () => Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); return [m.elements[12], m.elements[14]]; }).some(([x, z]) => Math.hypot(x - hit.x, z - hit.z) < 0.01);
    expect(standing()).toBe(true);
    for (let i = 0; i < 20; i++) ornaments.update(camera, 0.05, { x: hit.x, z: hit.z, heading: 0, speed: 12 });
    expect(standing()).toBe(false);
    ornaments.tidy();
    expect(standing()).toBe(true);
  });

  it('leaves chalk where it is when a car drives over it', () => {
    const chalk = new YardOrnaments(() => 5, false), here = new THREE.Vector3(0, 10, 0);
    chalk.furnish([{ kind: 'chalk', x: 0, z: 0, heading: 0 }, { kind: 'hoop', x: 3, z: 0, heading: 0 }]);
    const place = (kind: YardThing) => { const m = new THREE.Matrix4(); (chalk.group.getObjectByName(`yard-${kind}`) as THREE.InstancedMesh).getMatrixAt(0, m); return m.elements[14]; };
    for (const x of [0, 3]) for (let i = 0; i < 10; i++) chalk.update(here, 0.05, { x, z: 0, heading: 0, speed: 12 });
    expect(place('chalk')).toBe(0);
    expect(place('hoop')).toBeGreaterThan(0.3);
  });
});
