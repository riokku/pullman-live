import { describe, expect, it } from 'vitest';
import { bushSpots, plantBushes } from '../src/bushes';
import type { FlatPoints } from '../src/data';
import type { GroundPainter } from '../src/ground';
import { buildBedGrass, plantBed, plantLotBeds } from '../src/lotBeds';
import { insideRing } from '../src/parkingLots';
import type { SiteFix } from '../src/siteFixes';

const bed: FlatPoints = [0, 0, 20, 0, 20, 5, 0, 5];

describe('the lots\' bark beds', () => {
  it('get a few shrubs and more clumps of grass, all inside the curb', () => {
    const { shrubs, clumps } = plantBed(bed);
    expect(shrubs.length).toBeGreaterThan(5);
    expect(clumps.length).toBeGreaterThan(shrubs.length);
    for (const p of [...shrubs, ...clumps]) {
      expect(insideRing(p.x, p.z, bed)).toBe(true);
      expect(Math.min(p.x, 20 - p.x, p.z, 5 - p.z)).toBeGreaterThan(p.radius + 0.2);
    }
  });

  it('are planted the same on every visit', () => {
    expect(plantBed(bed)).toEqual(plantBed(bed));
  });

  it('have no plant growing through another, or through a tree the survey found', () => {
    const tree = { x: 10, z: 2.5, r: 0.5 }, { shrubs, clumps } = plantBed(bed, [tree]);
    const all = [...shrubs, ...clumps];
    all.forEach((a, i) => {
      expect(Math.hypot(a.x - tree.x, a.z - tree.z)).toBeGreaterThan(a.radius + tree.r);
      for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.radius + b.radius);
    });
  });

  it('are left bare where they are too thin for a plant', () => {
    expect(plantBed([0, 0, 20, 0, 20, 0.8, 0, 0.8])).toEqual({ shrubs: [], clumps: [] });
  });

  it('add their shrubs to the survey\'s bushes, and nothing to grass or concrete islands', () => {
    const fixes: SiteFix[] = [{ name: 'bark', islands: [{ p: bed, top: 'bark' }] }, { name: 'grass', islands: [{ p: bed }, { p: bed, top: 'concrete' }] }];
    const bushes = [100, 100, 1, 1, 0];
    const data: { bushes: number[]; surveyed?: number } = { bushes }, clumps = plantLotBeds(fixes, data, []);
    expect(data.surveyed).toBe(1);
    expect(bushes.length % 5).toBe(0);
    expect(bushes.length).toBeGreaterThan(5);
    expect(bushes.slice(0, 5)).toEqual([100, 100, 1, 1, 0]);
    expect(clumps[0].length).toBeGreaterThan(0);
    expect(clumps[1]).toEqual([]);
  });

  it('keep every shrub where the town\'s bushes are thinned out', () => {
    const data = { source: '', bushes: Array.from({ length: 200 }, (_, i) => [i * 5, 100, 1, 1, 0]).flat() };
    plantLotBeds([{ name: 'bark', islands: [{ p: bed, top: 'bark' }] }], data, []);
    const planted = data.bushes.length / 5 - 200;
    const { kinds } = plantBushes(bushSpots(data, () => 0), { shadowAt: () => {} } as unknown as GroundPainter, 20, 0);
    expect(kinds.reduce((n, k) => n + k.spots.length, 0)).toBe(20 + planted);
  });

  it('hide their grass under snow', () => {
    const { group, setSeason } = buildBedGrass([plantBed(bed).clumps, []], () => 0);
    expect(group.children).toHaveLength(1);
    setSeason('winter', true);
    expect(group.visible).toBe(false);
    setSeason('fall', false);
    expect(group.visible).toBe(true);
  });
});
