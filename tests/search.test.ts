import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData, TransitData } from '../src/data';
import { SearchIndex } from '../src/search';

const transit = JSON.parse(readFileSync(new URL('../public/data/transit.json', import.meta.url), 'utf8')) as TransitData;
const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as MapData;
const index = new SearchIndex(map, transit);

describe('SearchIndex', () => {
  it('puts names that start with the search first', () => {
    expect(index.search('reunion')[0].label).toBe('Reunion Coffee');
  });

  it('finds cafes when you search for coffee, even without "coffee" in the name', () => {
    const cafes = map.places.filter((p) => p.k === 'cafe').map((p) => p.n);
    const found = index.search('coffee', 50).map((r) => r.label);
    for (const name of cafes) expect(found).toContain(name);
  });

  it("doesn't repeat a shop as a building of the same name", () => {
    const zoe = index.search('zoe coffee');
    expect(zoe.filter((r) => r.label === 'Zoe Coffee and Kitchen')).toHaveLength(1);
  });

  it('finds bus stops, each name once', () => {
    const results = index.search('transfer station');
    expect(results.filter((r) => r.kind === 'stop' && r.label === 'Transfer Station')).toHaveLength(1);
  });

  it('finds bus routes in the search box, but not for the trip planner', () => {
    const blue = transit.routes.find((r) => r.name === 'Blue')!;
    const results = index.search('blue', 8, { routes: true });
    expect(results[0]).toMatchObject({ kind: 'route', label: 'Blue', routeId: blue.id, detail: 'Bus route' });
    expect(index.search('blue route', 8, { routes: true })[0].kind).toBe('route');
    expect(index.search('blue').some((r) => r.kind === 'route')).toBe(false);
  });

  it('needs every word typed to match', () => {
    expect(index.search('coffee zzzz')).toEqual([]);
  });
});
