import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { streetSides } from '../src/curbs';
import type { MapData } from '../src/data';
import { BOTH_SIDES, noteSidewalks } from '../src/surveyedSidewalks';

describe('sidewalks seen in the photos', () => {
  it('finds each street on the map, and gives it a curb along both sides', () => {
    const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    const before = map.roads.map((r) => r.sw);
    noteSidewalks(map.roads);
    const noted = map.roads.flatMap((r, i) => (r.sw !== before[i] ? [i] : []));
    expect(noted).toHaveLength(BOTH_SIDES.length);
    const sides = streetSides(map);
    for (const i of noted) expect([sides[i]?.left, sides[i]?.right], map.roads[i].n).not.toContain('n');
  });

  it('leaves what OpenStreetMap says alone', () => {
    const roads = [{ k: 'minor' as const, w: 7, p: [810, -228, 514, -236], n: 'Northeast Linden Street', sw: 'n?' }];
    noteSidewalks(roads);
    expect(roads[0].sw).toBe('ny');
  });
});
