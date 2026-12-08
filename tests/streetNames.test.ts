import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { labelSpots, shortStreetName } from '../src/streetNames';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as MapData;

describe('shortStreetName', () => {
  it('shortens like a street sign', () => {
    expect(shortStreetName('Northeast Main Street')).toBe('NE Main St');
    expect(shortStreetName('East College Avenue')).toBe('E College Ave');
    expect(shortStreetName('Grand Avenue Greenway')).toBe('Grand Avenue Greenway');
    expect(shortStreetName('Street')).toBe('Street');
  });
});

describe('labelSpots', () => {
  const spots = labelSpots(map.roads);
  it('labels the main streets', () => {
    expect(spots.some((s) => s.name === 'E Main St')).toBe(true);
    expect(spots.some((s) => s.name === 'NE Stadium Way')).toBe(true);
  });
  it('keeps labels of the same street apart', () => {
    for (const a of spots) {
      for (const b of spots) {
        if (a !== b && a.name === b.name) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(260);
      }
    }
  });
});
