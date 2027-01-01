import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapArea, MapBuilding, MapData, MapRoad } from '../src/data';
import { addTracedFields } from '../src/tracedFields';
import { wildFlowerSpots, WILD_BLOOMS } from '../src/wildFlowers';
import { wildGround } from '../src/wildGround';

const box = { minX: 0, minZ: 0, maxX: 600, maxZ: 600 };
const square = (x0: number, z0: number, x1: number, z1: number) => [x0, z0, x1, z0, x1, z1, x0, z1, x0, z0];
const empty = { buildings: [], roads: [], areas: [] };

describe('where the grass grows wild', () => {
  it('is open ground, away from buildings, streets and everything mapped', () => {
    const wild = wildGround({
      buildings: [{ p: square(100, 100, 120, 120), h: 5 } as MapBuilding],
      roads: [{ k: 'minor', w: 7, p: [0, 300, 600, 300] } as MapRoad],
      areas: [{ k: 'park', p: square(400, 400, 500, 500) } as MapArea],
    }, box);
    expect(wild.at(250, 150)).toBe(1);
    expect(wild.at(110, 110)).toBe(0); // in the house
    expect(wild.at(127, 110)).toBeLessThan(0.02); // in its yard
    expect(wild.at(200, 303)).toBeLessThan(0.2); // on the verge
    expect(wild.at(450, 450)).toBe(0); // in the middle of the park
    expect(wild.at(200, 330)).toBe(1);
  });

  it('leaves small scraps mown', () => {
    const ring: MapRoad = { k: 'path', w: 2, p: square(200, 200, 300, 300) } as MapRoad;
    const wild = wildGround({ ...empty, roads: [ring] }, box);
    expect(wild.at(250, 250)).toBe(0);
    expect(wild.at(100, 100)).toBe(1);
  });

  it('thins out into the lawn rather than stopping dead', () => {
    const wild = wildGround({ ...empty, areas: [{ k: 'park', p: square(0, 0, 300, 600) } as MapArea] }, box);
    const across = [300, 306, 312, 318, 330].map((x) => wild.at(x, 300));
    expect(across[0]).toBeLessThan(0.3);
    expect(across[4]).toBe(1);
    expect(across.some((w) => w > 0.2 && w < 0.8)).toBe(true);
  });

  it("covers the town's open slopes but not its lawns", () => {
    const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    addTracedFields(map);
    const wild = wildGround(map, { minX: -2708, minZ: -2487, maxX: 2707, maxZ: 2484 });
    expect(wild.at(1560, 960)).toBeGreaterThan(0.9); // the hillside over the Moscow highway
    expect(wild.at(-1600, -500)).toBe(0); // the wheat west of Military Hill
    for (const [x, z] of [[930, 60], [1263, -90], [60, 130]]) expect(wild.at(x, z), `${x},${z}`).toBe(0); // campus, the stadium, downtown
  });
});

describe('the wildflowers', () => {
  const wild = wildGround({ ...empty, areas: [{ k: 'park', p: square(0, 0, 300, 600) } as MapArea] }, box);
  const spots = wildFlowerSpots(wild, (x) => x / 10);

  it('stand on the wild ground only, the same on every visit', () => {
    expect(spots.length).toBeGreaterThan(50);
    for (const s of spots) { expect(wild.at(s.x, s.z)).toBeGreaterThan(0.7); expect(s.y).toBe(s.x / 10); }
    expect(wildFlowerSpots(wild, (x) => x / 10)).toEqual(spots);
  });

  it('are thinned out on phones', () => {
    expect(wildFlowerSpots(wild, () => 0, 0.5).length).toBeLessThan(spots.length * 0.65);
  });

  it('are at their fullest in spring, and none bloom yellow in winter', () => {
    for (const season of ['summer', 'fall', 'winter'] as const) expect(WILD_BLOOMS[season].spikes.share).toBeLessThan(WILD_BLOOMS.spring.spikes.share);
    expect(WILD_BLOOMS.winter.daisies.share).toBe(0);
  });
});
