import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData, MapRoad } from '../src/data';
import type { Driveway } from '../src/driveways';
import { insideRing } from '../src/parkingLots';
import { laneShapes, lanePaving, lotLanes, lotMouths } from '../src/lotLanes';
import { REAL_YARDS, type RealYards } from '../src/realYards';

const lot = [0, 0, 30, 0, 30, 20, 0, 20];
const yards: RealYards[] = [{ ...REAL_YARDS[0], ground: [{ p: lot, s: 'asphalt' }, { p: lot.map((v, i) => (i % 2 ? v : v + 100)), s: 'gravel' }] }];
const lane = (p: number[], k: MapRoad['k'] = 'service') => ({ k, w: 4.5, p }) as MapRoad;
const way = (x: number, surface: Driveway['surface']) => ({ x0: x, z0: 5, x1: x, z1: 25, surface }) as Driveway;

describe('lanes and driveways on a traced lot', () => {
  it('are part of it if they run on asphalt of their own, but not on gravel, and never a street', () => {
    const across = lane([5, -10, 5, 18]), past = lane([28, 18, 28, 90]), street = lane([10, -10, 10, 18], 'minor'), onGravel = lane([105, -10, 105, 18]);
    const paved = way(20, 'asphalt'), poured = way(25, 'concrete'), elsewhere = way(60, 'asphalt');
    const found = lotLanes(yards, [across, past, street, onGravel], [paved, poured, elsewhere]);
    expect([...found.roads]).toEqual([across]);
    expect([...found.driveways]).toEqual([paved]);
    expect(lanePaving(found).every((p) => p.s === 'driveAsphalt')).toBe(true);
  });

  it('are laid their full width along every stretch and round each bend', () => {
    const shapes = laneShapes([0, 0, 10, 0, 10, 10], 4);
    const covered = (x: number, z: number) => shapes.some(({ p }) => insideRing(x, z, p));
    for (const [x, z] of [[5, 1.9], [5, -1.9], [8.1, 5], [11.9, 5], [11.2, -1.2]]) expect(covered(x, z)).toBe(true);
    for (const [x, z] of [[5, 2.1], [5, -2.1], [12.1, 5], [-0.1, 0]]) expect(covered(x, z)).toBe(false);
  });

  it('carry a lot on to the curb where it opens onto a street close by, and nowhere else', () => {
    // The lot's west side runs along a 4.5 m wide street 5.5 m away.
    const mouth = [{ ...yards[0], ground: [{ p: [0, 0, 10, 4, 10, 12, 0, 10], s: 'asphalt' as const }] }];
    const [one, ...others] = lotMouths(mouth, [lane([-5.5, -50, -5.5, 50], 'minor')], []);
    expect(others).toEqual([]);
    expect([Math.min(one.p[0], one.p[2], one.p[4], one.p[6]), Math.max(one.p[0], one.p[2], one.p[4], one.p[6])]).toEqual([-3.25, 0]);
    // One further off is left as it was traced.
    expect(lotMouths(mouth, [lane([-9, -50, -9, 50], 'minor')], [])).toEqual([]);
  });

  it('are found all over town', () => {
    const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    expect(lotLanes(REAL_YARDS, map.roads, []).roads.size).toBeGreaterThan(30);
  });
});
