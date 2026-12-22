import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { addDent, CarDamage, crackLines, dentedBy, hardness, knockOn, SCRAPE, smokiness, wornBy, DEEPEST, type Dent } from '../src/drive/damage';
import { carParts, carShape } from '../src/drive/carShapes';
import { CARS } from '../src/drive/cars';
import { CAR_MODELS, flattenCar } from '../src/drive/carModels';
import { Debris, flyBit } from '../src/drive/debris';

const OUTLINE = { halfWidth: 1, front: 2.5, back: 2.5 };

describe('how hard a knock is', () => {
  it('leaves no mark for a scrape', () => {
    expect(hardness(0)).toBe(0);
    expect(hardness(SCRAPE)).toBe(0);
    expect(hardness(0.5)).toBeGreaterThan(0);
    expect(hardness(1)).toBe(1);
  });

  it('is softer for a heavier car', () => {
    expect(hardness(0.8, 2)).toBeLessThan(hardness(0.8, 1));
    expect(hardness(0.8, 0.8)).toBeGreaterThan(hardness(0.8, 1));
  });

  it('wears the car down until it smokes, then smokes harder', () => {
    let wear = 0;
    wear = wornBy(wear, 1);
    expect(smokiness(wear)).toBe(0);
    wear = wornBy(wear, 1);
    expect(smokiness(wear)).toBeGreaterThan(0);
    const some = smokiness(wear);
    wear = wornBy(wornBy(wear, 1), 1);
    expect(wear).toBe(1);
    expect(smokiness(wear)).toBeGreaterThan(some);
    expect(smokiness(1)).toBe(1);
  });
});

describe('where a knock lands', () => {
  // `Push` points away from the thing hit, so a wall ahead pushes back along -forward.
  it('lands on the nose when driving into a wall', () => {
    const knock = knockOn(0, -1, 0, OUTLINE);
    expect(knock.side).toBe('front');
    expect(knock.z).toBeCloseTo(2.5);
    expect(knock.x).toBeCloseTo(0);
    expect(knock.inZ).toBeCloseTo(-1);
  });

  it('lands on the tail when reversing into one', () => {
    expect(knockOn(0, 1, 0, OUTLINE).side).toBe('back');
  });

  it('turns with the car', () => {
    // Facing +x, a wall at +x is ahead.
    expect(knockOn(-1, 0, Math.PI / 2, OUTLINE).side).toBe('front');
    // Facing +z, something at +x is on the car's left (its left is +x in its own space).
    const knock = knockOn(-1, 0, 0, OUTLINE);
    expect(knock.side).toBe('left');
    expect(knock.x).toBeCloseTo(1);
    // ...and something at -x is on its right.
    expect(knockOn(1, 0, 0, OUTLINE).side).toBe('right');
  });

  it('lands on a corner for a knock from an angle', () => {
    const knock = knockOn(-Math.SQRT1_2, -Math.SQRT1_2, 0, OUTLINE);
    expect(knock.side).toBe('left');
    expect(knock.x).toBeCloseTo(1);
    expect(knock.z).toBeCloseTo(1);
  });
});

describe('dents', () => {
  const dent: Dent = { x: 0, y: 0.7, z: 2.5, inX: 0, inZ: -1, depth: 0.3 };

  it('pushes the body in where it was hit, less further away, and not at all far off', () => {
    const at = dentedBy([dent], 0, 0.7, 2.5, new THREE.Vector3());
    expect(at.z).toBeLessThan(-0.2);
    const beside = dentedBy([dent], 0.9, 0.7, 2.5, new THREE.Vector3());
    expect(beside.z).toBeLessThan(0);
    expect(Math.abs(beside.z)).toBeLessThan(Math.abs(at.z));
    const tail = dentedBy([dent], 0, 0.7, -2.5, new THREE.Vector3());
    expect(tail.length()).toBe(0);
  });

  it('moves a point the same way every time, so shared corners stay together', () => {
    const a = dentedBy([dent], 0.4, 1.1, 2.1, new THREE.Vector3());
    const b = dentedBy([dent], 0.4, 1.1, 2.1, new THREE.Vector3());
    expect(a.equals(b)).toBe(true);
  });

  it('deepens a dent hit again, but never past the deepest', () => {
    const dents: Dent[] = [];
    addDent(dents, { ...dent });
    for (let i = 0; i < 10; i++) addDent(dents, { ...dent, x: 0.2 });
    expect(dents).toHaveLength(1);
    expect(dents[0].depth).toBe(DEEPEST);
  });

  it('keeps knocks far apart as separate dents', () => {
    const dents: Dent[] = [];
    addDent(dents, { ...dent });
    addDent(dents, { ...dent, z: -2.5, inZ: 1 });
    expect(dents).toHaveLength(2);
  });
});

describe('cracked windows', () => {
  it('stay on the glass', () => {
    const pane = carParts('taxi').panes.find((p) => p.side === 'back')!;
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const corners = crackLines(pane, random);
    expect(corners.length).toBeGreaterThan(0);
    expect(corners.length % 9).toBe(0);
    for (let i = 0; i < corners.length; i += 3) {
      expect(Math.abs(corners[i] - pane.x)).toBeLessThanOrEqual(pane.w / 2);
      expect(Math.abs(corners[i + 1] - pane.y)).toBeLessThanOrEqual(pane.h / 2);
      expect(corners[i + 2]).toBeLessThan(pane.z);
      expect(corners[i + 2]).toBeGreaterThan(pane.z - 0.05);
    }
  });
});

describe('a car taking knocks', () => {
  it('every car has a window on each side and a bonnet to smoke from', () => {
    for (const { kind } of CARS) {
      const parts = carParts(kind);
      expect(parts.panes.map((p) => p.side).sort()).toEqual(['back', 'front', 'left', 'right']);
      expect(parts.bonnet[1]).toBeGreaterThan(0);
    }
  });

  it('dents the body but never the tyres, and cracks the window on that side', () => {
    const geometry = carShape('taxi');
    const before = Float32Array.from(geometry.attributes.position.array);
    const give = geometry.getAttribute('give').array;
    const damage = new CarDamage();
    damage.use(geometry, carParts('taxi'));
    expect(damage.knock(0, -1, 0, 0.05, 1)).toBeNull();
    const hurt = damage.knock(0, -1, 0, 1, 1)!;
    expect(hurt.hard).toBe(1);
    expect(hurt.cracked).toBe(true);
    expect(damage.crackedSides).toEqual(['front']);
    expect(damage.cracks.visible).toBe(true);
    const after = geometry.attributes.position.array;
    let dented = 0;
    for (let v = 0; v < give.length; v++) {
      const moved = Math.hypot(after[v * 3] - before[v * 3], after[v * 3 + 1] - before[v * 3 + 1], after[v * 3 + 2] - before[v * 3 + 2]);
      if (give[v] === 0) expect(moved).toBe(0);
      else if (moved > 0.05) dented++;
    }
    expect(dented).toBeGreaterThan(10);
    // The nose is pushed in.
    geometry.computeBoundingBox();
    expect(geometry.boundingBox!.max.z).toBeLessThan(2.5);
  });

  it('starts to smoke after a few hard knocks, and is as good as new after a repair', () => {
    const geometry = carShape('hatchback');
    const before = Float32Array.from(geometry.attributes.position.array);
    const damage = new CarDamage();
    damage.use(geometry, carParts('hatchback'));
    expect(damage.knock(0, -1, 0, 1, 0.8)!.smoking).toBe(false);
    expect(damage.knock(1, 0, 0, 1, 0.8)!.smoking).toBe(true);
    expect(damage.knock(-1, 0, 0, 1, 0.8)!.smoking).toBe(false);
    expect(damage.dentCount).toBe(3);
    damage.repair();
    expect(damage.wear).toBe(0);
    expect(damage.dentCount).toBe(0);
    expect(damage.crackedSides).toEqual([]);
    expect(damage.cracks.visible).toBe(false);
    expect(Array.from(geometry.attributes.position.array)).toEqual(Array.from(before));
  });

  it('keeps a dented model\'s curves smooth, and puts its shading right in a repair', () => {
    const { build, parts } = CAR_MODELS.taxi;
    const geometry = flattenCar(build());
    const before = Float32Array.from(geometry.attributes.normal.array);
    const damage = new CarDamage();
    damage.use(geometry, parts);
    damage.knock(0, -1, 0, 1, 1);
    const dented = geometry.getAttribute('normal');
    let turned = 0;
    for (let i = 0; i < dented.count; i++) {
      expect(Math.hypot(dented.getX(i), dented.getY(i), dented.getZ(i))).toBeCloseTo(1, 3);
      if (Math.abs(dented.getX(i) - before[i * 3]) > 0.05) turned++;
    }
    expect(turned).toBeGreaterThan(50);
    damage.repair();
    expect(Array.from(geometry.attributes.normal.array)).toEqual(Array.from(before));
  });

  it('cracks follow the slope of a windscreen', () => {
    const pane = CAR_MODELS.taxi.parts.panes.find((p) => p.side === 'front')!;
    const corners = crackLines(pane, () => 0.5);
    for (let i = 0; i < corners.length; i += 3) {
      expect(corners[i + 2] - (pane.z - (corners[i + 1] - pane.y) * pane.lean!)).toBeCloseTo(0.012, 5);
    }
  });

  it('takes less from the same knock in the tractor', () => {
    const light = new CarDamage(), heavy = new CarDamage();
    light.use(carShape('hatchback'), carParts('hatchback'));
    heavy.use(carShape('tractor'), carParts('tractor'));
    light.knock(0, -1, 0, 0.6, 0.8);
    heavy.knock(0, -1, 0, 0.6, 2);
    expect(heavy.wear).toBeLessThan(light.wear);
  });
});

describe('flying bits', () => {
  it('fall, bounce lower and come to rest on the ground', () => {
    const bit = { x: 0, y: 1, z: 0, vx: 2, vy: 3, vz: 0, size: 0.2 };
    let bounces = 0;
    let highest = Infinity;
    for (let i = 0; i < 300; i++) {
      if (flyBit(bit, 1 / 60, 0) && bit.vy > 0) {
        bounces++;
        expect(bit.vy).toBeLessThan(highest);
        highest = bit.vy;
      }
      expect(bit.y).toBeGreaterThanOrEqual(0.06 - 1e-9);
    }
    expect(bounces).toBeGreaterThan(0);
    expect(bit.vy).toBe(0);
    expect(bit.y).toBeCloseTo(0.06);
  });

  it('go away once their time is up', () => {
    const debris = new Debris();
    debris.add({ x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, size: 0.2, life: 1, colour: '#ff0000' });
    expect(debris.count).toBe(1);
    debris.update(0.5, () => 0);
    expect(debris.count).toBe(1);
    debris.update(0.6, () => 0);
    expect(debris.count).toBe(0);
  });
});
