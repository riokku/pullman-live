import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { insideRing } from '../src/parkingLots';

/** Where buildings stood that have been pulled down, though OpenStreetMap still maps them (decision 0261): x, z and OSM way id. */
const PULLED_DOWN = [[1239, 1930, 917582774]];

describe('buildings pulled down', () => {
  const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;

  it.each(PULLED_DOWN)('the one at %d, %d is off the map, and stays off when it is fetched again', (x, z, way) => {
    expect(map.buildings.filter((b) => insideRing(x, z, b.p))).toEqual([]);
    expect(readFileSync('tools/fetch-map.mjs', 'utf8')).toContain(`[${way},`);
  });
});
