import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { FlatPoints, MapData } from '../src/data';
import { distanceToSegment } from '../src/lines';
import { insideRing } from '../src/parkingLots';
import { plantParkBed } from '../src/parkPlanting';
import { ballField, racketCourt } from '../src/parkSports';
import { clearOfParks, fixParks, levelPonds, type Park, parkFloodlights, PARKS, realPieces, trunkClearOfParks } from '../src/parks';
import { reachOf, thingShape } from '../src/parkThings';
import type { Terrain } from '../src/terrain';

const real = () => JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as MapData;
const square = (x: number, z: number, half: number): FlatPoints => [x - half, z - half, x + half, z - half, x + half, z + half, x - half, z + half, x - half, z - half];
const small = (over: Partial<MapData>): MapData => ({ attribution: '', roads: [], buildings: [], areas: [], waterways: [], rails: [], places: [], ...over });

describe('putting the map right for a park', () => {
  const park: Park = {
    name: 'Test',
    without: { buildings: [[0, 0]], areas: [{ k: 'water', at: [50, 0] }], walks: [[5, 5]] },
    resurfaced: [{ at: [20, 20], s: 'g', w: 3 }],
    walks: [{ p: [0, 0, 9, 0], w: 2, s: 'c' }],
    ponds: [[100, 0, 110, 0, 110, 10, 100, 10]],
    regrassed: [[400, 0]],
    fences: [{ k: 'chain', p: [380, 0, 420, 0], cap: true }],
    playgrounds: [{ at: [200, 0], p: [195, -5, 205, -5, 205, 5], pieces: [{ kind: 'rider', x: 201, z: -3, heading: 0 }] }],
  };
  const map = small({
    buildings: [{ p: square(0, 0, 3), h: 4, k: 'yes' }, { p: square(30, 0, 3), h: 4, k: 'yes' }],
    areas: [{ k: 'water', p: square(50, 0, 3) }, { k: 'park', p: square(50, 0, 30) }, { k: 'pitch', s: 'baseball', p: square(400, 0, 9) }, { k: 'pitch', s: 'tennis', p: square(450, 0, 9) }],
    roads: [{ k: 'path', w: 2, p: [5, 5, 9, 9] }, { k: 'path', w: 2, p: [20, 20, 25, 25] }, { k: 'minor', w: 7, p: [5, 5, 20, 20] }],
    playgrounds: [square(200, 0, 8), square(300, 0, 8)],
  });
  fixParks(map, [park]);

  it('takes off only what is named, and never a street', () => {
    expect(map.buildings).toHaveLength(1);
    expect(map.areas.filter((a) => a.k === 'park')).toHaveLength(1);
    expect(map.roads.filter((r) => r.k === 'minor')).toHaveLength(1);
    expect(map.roads.some((r) => r.k === 'path' && r.p[0] === 5)).toBe(false);
  });

  it('adds walks and closed ponds, and gives walks their real surface', () => {
    expect(map.roads.some((r) => r.s === 'c' && r.p[2] === 9)).toBe(true);
    const [pond] = map.areas.filter((a) => a.k === 'water');
    expect(pond.p.slice(-2)).toEqual([100, 0]);
    expect(map.roads.find((r) => r.k === 'path' && r.p[0] === 20)).toMatchObject({ s: 'g', w: 3 });
  });

  it('takes the painted lines off only the fields laid out here, and fences are not planted as bushes', () => {
    expect(map.areas.filter((a) => a.k === 'pitch').map((a) => a.s)).toEqual(['grass', 'tennis']);
    expect(map.barriers).toHaveLength(1);
    expect(clearOfParks([park])(390, 0.5, 0.3)).toBe(false);
    expect(clearOfParks([park])(390, 4, 0.3)).toBe(true);
  });

  it('swaps in the real play equipment, and leaves other playgrounds alone', () => {
    const made = [{ kind: 'tower' as const, x: 200, z: -4, heading: 0, colour: 0 }, { kind: 'tower' as const, x: 300, z: 0, heading: 0, colour: 0 }];
    expect(realPieces(made, map.playgrounds!, [park]).map((p) => [p.kind, p.x])).toEqual([['tower', 300], ['rider', 201]]);
  });

  it('makes the ground level under a pond and just past its shore, and nowhere else', () => {
    const heights = new Map<string, number>();
    const terrain = {
      step: 2, heightAt: (x: number) => x / 10,
      levelTo: (x0: number, z0: number, x1: number, z1: number, at: (x: number, z: number) => number | null) => {
        for (let x = Math.ceil(x0); x <= x1; x++) for (let z = Math.ceil(z0); z <= z1; z++) { const y = at(x, z); if (y !== null) heights.set(`${x},${z}`, y); }
      },
    } as unknown as Terrain;
    levelPonds(map, terrain, [{ name: 'Test', levelled: [[105, 5]] }]);
    expect(new Set(heights.values()).size).toBe(1);
    expect(heights.has('99,5')).toBe(true);
    expect(heights.has('112,12')).toBe(true);
    expect(heights.has('113,13')).toBe(false);
  });

  it('levels the ponds outside the parks too, but not one the map drew across a slope', () => {
    const pond = (x: number) => ({ areas: [{ k: 'water', p: square(x, 0, 20) }] }) as unknown as MapData;
    const moved = (slope: number) => {
      let count = 0;
      const terrain = { step: 2, heightAt: (x: number) => x * slope, levelTo: () => { count++; } } as unknown as Terrain;
      levelPonds(pond(500), terrain, []);
      return count;
    };
    expect(moved(0.02)).toBe(1);
    expect(moved(0.4)).toBe(0);
  });
});

describe('ball fields and courts', () => {
  const middle = (p: FlatPoints) => [0, 1].map((k) => p.filter((_, i) => i % 2 === k).reduce((a, b) => a + b, 0) / (p.length / 2));

  it('stand the bases in a square between home and second', () => {
    const [home, first, third, second] = ballField({ home: [10, 20], second: [10, -6], dirt: [square(10, 8, 15)], foul: 60 }).slice(-4).map(({ p }) => middle(p));
    for (const [[x, z], [wx, wz]] of [[home, [10, 20]], [first, [23, 7]], [third, [-3, 7]], [second, [10, -6]]]) {
      expect(x).toBeCloseTo(wx);
      expect(z).toBeCloseTo(wz);
    }
  });

  it('lay courts at their real size, and only lines for one painted over another', () => {
    const [court] = racketCourt('tennis', 0, 0, 0, 1);
    expect(Math.max(...court.p.filter((_, i) => i % 2 === 1))).toBeCloseTo(11.885);
    expect(racketCourt('pickleball', 0, 0, 1, 0, null).every((q) => q.s === 'chalk')).toBe(true);
  });
});

describe('the parks', () => {
  it('name things the map really has, so a fresh map that moves them is noticed', () => {
    for (const park of PARKS) {
      const map = real(), has = (p: FlatPoints, x: number, z: number) => p.some((_, i) => i % 2 === 0 && i + 3 < p.length && distanceToSegment(x, z, p[i], p[i + 1], p[i + 2], p[i + 3]) < 0.5);
      for (const [x, z] of park.without?.buildings ?? []) expect(map.buildings.some((b) => insideRing(x, z, b.p)), `${park.name} building ${x},${z}`).toBe(true);
      for (const { k, at } of park.without?.areas ?? []) expect(map.areas.some((a) => a.k === k && insideRing(at[0], at[1], a.p)), `${park.name} ${k} ${at}`).toBe(true);
      for (const [x, z] of [...(park.without?.walks ?? []), ...(park.resurfaced ?? []).map((r) => r.at)]) expect(map.roads.filter((r) => r.k === 'path' && has(r.p, x, z)), `${park.name} walk ${x},${z}`).not.toHaveLength(0);
      for (const [x, z] of park.regrassed ?? []) expect(map.areas.some((a) => a.k === 'pitch' && insideRing(x, z, a.p)), `${park.name} pitch ${x},${z}`).toBe(true);
      for (const at of park.without?.playgrounds ?? []) expect((map.playgrounds ?? []).some((p) => insideRing(at[0], at[1], p)), `${park.name} playground ${at}`).toBe(true);
      for (const [x, z] of park.paved ?? []) expect(map.areas.some((a) => a.k === 'parking' && insideRing(x, z, a.p)), `${park.name} lot ${x},${z}`).toBe(true);
      for (const { at, fresh } of park.playgrounds ?? []) expect((map.playgrounds ?? []).some((p) => insideRing(at[0], at[1], p)), `${park.name} playground ${at}`).toBe(!fresh);
    }
  });

  it('build every structure with a sound shape that stands on the ground', () => {
    for (const thing of PARKS.flatMap((p) => p.things ?? [])) {
      const shape = thingShape(thing);
      shape.computeBoundingBox();
      const { min, max } = shape.boundingBox!;
      expect([min.x, min.y, max.y].every(Number.isFinite), thing.kind).toBe(true);
      // (The shade sail hangs from its own frame.)
      if (thing.kind !== 'shadeSail') expect(min.y, thing.kind).toBeLessThan(0.3);
    }
  });

  it('light the field in front of each floodlight, from the top of its pole', () => {
    const [light] = parkFloodlights([{ name: 'Test', things: [{ kind: 'fieldLight', x: 10, z: 20, heading: Math.PI / 2 }] }]);
    expect(light.up).toBeGreaterThan(15);
    expect(light.field.x).toBeCloseTo(34);
    expect(light.field.z).toBeCloseTo(20);
  });

  it('keep the survey\'s bushes and trunks out of the structures', () => {
    const [first] = PARKS.flatMap((p) => p.things ?? []).filter((t) => reachOf(t) > 2);
    expect(clearOfParks()(first.x, first.z, 0.5)).toBe(false);
    expect(trunkClearOfParks(first.x, first.z)).toBe(false);
    expect(clearOfParks()(first.x + 5000, first.z, 0.5)).toBe(true);
  });
});

describe('a planted bed', () => {
  const p: FlatPoints = [0, 0, 20, 0, 20, 10, 0, 10], walk = { k: 'path' as const, w: 2, p: [10, -5, 10, 15] };
  const flowers = plantParkBed({ p, plants: ['susan', 'sage'] }, [walk], [{ x: 4, z: 5 }]);

  it('is planted inside its edge, off the walk and away from trunks, the same on every visit', () => {
    expect(flowers.length).toBeGreaterThan(100);
    for (const f of flowers) {
      expect(insideRing(f.x, f.z, p)).toBe(true);
      expect(Math.abs(f.x - 10)).toBeGreaterThan(1.29);
      expect(Math.hypot(f.x - 4, f.z - 5)).toBeGreaterThan(0.59);
    }
    expect(plantParkBed({ p, plants: ['susan', 'sage'] }, [walk], [{ x: 4, z: 5 }])).toEqual(flowers);
  });
});
