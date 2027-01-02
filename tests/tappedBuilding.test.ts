import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fixBuildings } from '../src/buildingFixes';
import type { MapBuilding, MapData, MapPlace } from '../src/data';
import { TappedBuilding } from '../src/tappedBuilding';

const square = (x: number, n?: string): MapBuilding => ({ p: [x, 0, x + 10, 0, x + 10, 10, x, 10], h: 5, k: 'yes', n }) as MapBuilding;
const shop = (n: string, x: number, z: number): MapPlace => ({ n, k: 'cafe', x, z }) as MapPlace;

describe('tapping a building', () => {
  const buildings = [square(0, 'Green Nugget'), square(20), square(40), square(60, 'Adams Mall'), square(80, 'Bryan Hall')];
  const places = [shop('Green Nugget', 5, 5), shop('Flowers', 22, 5), shop('Books', 28, 5), shop('Tacos', 62, 5), shop('Pitas', 66, 5)];
  const tapped = new TappedBuilding(buildings, places);

  it('opens the shop a building is', () => expect(tapped.opens(0, 1, 1)).toEqual({ kind: 'place', index: 0 }));

  it('opens the nearest of the shops in a building with no name', () => {
    expect(tapped.opens(1, 20, 0)).toEqual({ kind: 'place', index: 1 });
    expect(tapped.opens(1, 30, 0)).toEqual({ kind: 'place', index: 2 });
  });

  it('opens nothing where there’s neither a name nor a shop', () => expect(tapped.opens(2, 45, 5)).toBeNull());

  it('opens a named building’s own card, which lists the shops inside by name', () => {
    expect(tapped.opens(3, 62, 5)).toEqual({ kind: 'building', index: 3 });
    expect(tapped.inside(3).map((i) => places[i].n)).toEqual(['Pitas', 'Tacos']);
    expect(tapped.inside(4)).toEqual([]);
  });

  it('opens the real shops in Pullman, such as Jack in the Box', () => {
    const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    fixBuildings(map.buildings);
    const real = new TappedBuilding(map.buildings, map.places);
    for (const name of ['Jack in the Box', 'Taco Bell', 'Palouse Treasures']) {
      const opens = real.opens(map.buildings.findIndex((b) => b.n === name), 0, 0);
      expect(opens?.kind === 'place' && map.places[opens.index].n).toBe(name);
    }
  });
});
