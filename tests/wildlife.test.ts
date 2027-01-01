import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { boltFrom, deerIn, duckAt, ducklings, duckWaters, herds, herdsOut, HerdLife } from '../src/wildlife';
import { deerShape, duckShape } from '../src/wildlifePicture';
import { wildGround, type WildGround } from '../src/wildGround';

const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
const edge = { minX: -2708, maxX: 2707, minZ: -2487, maxZ: 2484 };
const inTown = (x: number, z: number) => Math.abs(x) < 2650 && Math.abs(z) < 2430;
const wild = wildGround(map, edge);
const open: WildGround = { cells: new Uint8Array(), cols: 100, rows: 100, minX: -300, minZ: -300, at: () => 1 };

describe('ducks', () => {
  const waters = duckWaters(map, inTown);

  it('live on the river all through town, and on some ponds', () => {
    expect(waters.filter((w) => !w.pond).length).toBeGreaterThan(25);
    expect(waters.filter((w) => w.pond).length).toBeGreaterThan(8);
  });

  it('stay out of the sewage works’ tanks', () => {
    expect(waters.filter((w) => w.pond && Math.hypot(w.x + 955, w.z + 780) < 130)).toEqual([]);
  });

  it('keep to their stretch of water, swimming the way they face', () => {
    for (const water of waters.slice(0, 6)) for (let n = 0; n < water.ducks; n++) for (let t = 0; t < 200; t += 7) {
      const at = duckAt(water, n, t), on = duckAt(water, n, t + 0.05), x = at.x - water.x, z = at.z - water.z;
      expect(Math.abs(x * water.dx + z * water.dz)).toBeLessThanOrEqual(water.along);
      expect(Math.abs(z * water.dx - x * water.dz)).toBeLessThanOrEqual(water.across);
      const way = Math.atan2(on.x - at.x, on.z - at.z);
      if (Math.hypot(on.x - at.x, on.z - at.z) > 0.01) expect(Math.cos(way - at.heading)).toBeGreaterThan(0.9);
    }
  });

  it('have ducklings only in spring', () => {
    expect(ducklings('spring', 0)).toBeGreaterThan(3);
    expect(ducklings('summer', 0)).toBe(0);
  });
});

describe('deer', () => {
  const found = herds(map, wild, 14);

  it('graze on open ground, well apart, the same herds every visit', () => {
    expect(found.length).toBeGreaterThan(8);
    for (const h of found) expect(wild.at(h.x, h.z)).toBeGreaterThan(0.9);
    for (const a of found) for (const b of found) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(250);
    expect(herds(map, wild, 14)).toEqual(found);
  });

  it('are mostly out at dawn and dusk', () => {
    expect(herdsOut(7)).toBe(1);
    expect(herdsOut(19)).toBe(1);
    expect(herdsOut(13)).toBeLessThan(0.5);
  });

  it('bolt away from a car, watch, then wander home', () => {
    const life = new HerdLife({ x: 0, z: 0, deer: 3, rank: 0 }, open, 0), car = { x: 0, z: -30, speed: 12, onFoot: false };
    life.update(0.1, car);
    expect(life.state).toBe('bolting');
    for (let t = 0; t < 10; t += 0.1) life.update(0.1, car);
    expect(life.state).toBe('watching');
    expect(life.z).toBeGreaterThan(50);
    for (let t = 0; t < 120; t += 0.1) life.update(0.1, null);
    expect(life.state).toBe('grazing');
    expect(Math.hypot(life.x, life.z)).toBeLessThan(0.1);
  });

  it('don’t mind a parked car, or you on foot until you’re close', () => {
    const life = new HerdLife({ x: 0, z: 0, deer: 3, rank: 0 }, open, 0);
    life.update(0.1, { x: 0, z: -20, speed: 0, onFoot: false });
    life.update(0.1, { x: 0, z: -25, speed: 3, onFoot: true });
    expect(life.state).toBe('grazing');
    life.update(0.1, { x: 0, z: -12, speed: 3, onFoot: true });
    expect(life.state).toBe('bolting');
  });

  it('never run into town', () => {
    const north: WildGround = { ...open, at: (_x, z) => (z < 10 ? 1 : 0) };
    const way = boltFrom(north, 0, 0, 0, -30);
    if (way !== null) expect(Math.cos(way) * 70).toBeLessThan(11);
    expect(boltFrom({ ...open, at: () => 0 }, 0, 0, 0, -30)).toBeNull();
  });

  it('have fawns in summer and antlers only in summer and fall', () => {
    expect(deerIn(0, 1, 'summer')).toBe('fawn');
    expect(deerIn(0, 1, 'fall')).toBe('doe');
    expect(deerIn(0, 0, 'fall')).toBe('buck');
    expect(deerIn(0, 0, 'winter')).toBe('doe');
  });
});

it('draws them with few enough shapes for a phone', () => {
  for (const kind of ['drake', 'hen', 'duckling'] as const) expect(duckShape(kind).getAttribute('position').count / 3).toBeLessThan(900);
  for (const pose of ['grazing', 'looking', 'bounding'] as const) expect(deerShape('buck', pose).getAttribute('position').count / 3).toBeLessThan(2600);
});
