import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { LANDMARKS } from '../src/landmarks';

const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;

/** Buildings that have been torn down, though OpenStreetMap may still map them (decision 0127). */
const TORN_DOWN = ['Johnson Hall'];

describe('torn-down buildings', () => {
  it.each(TORN_DOWN)('%s is not in the map data', (name) => {
    expect(map.buildings.filter((b) => b.n === name)).toEqual([]);
  });

  it.each(TORN_DOWN)('%s has no landmark model', (name) => {
    expect(LANDMARKS.filter((l) => l.name === name)).toEqual([]);
  });

  it('the fetch script leaves them out too', () => {
    expect(readFileSync('tools/fetch-map.mjs', 'utf8')).toContain('[184798720,');
  });
});
