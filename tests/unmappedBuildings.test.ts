import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { landmarkBuildings, LANDMARKS } from '../src/landmarks';

const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
const NAME = 'USDA-ARS Plant Bioscience Research Building';

describe('buildings OpenStreetMap does not map yet (decision 0127)', () => {
  it('the new USDA-ARS building is in the map data once', () => {
    expect(map.buildings.filter((b) => b.n === NAME)).toHaveLength(1);
  });

  it('its landmark model stands on that outline', () => {
    const i = LANDMARKS.findIndex((l) => l.name === NAME);
    expect(i).toBeGreaterThanOrEqual(0);
    const index = landmarkBuildings(map.buildings)[i];
    expect(map.buildings[index].n).toBe(NAME);
  });

  it('the map fetch adds it too', () => {
    expect(readFileSync('tools/fetch-map.mjs', 'utf8')).toContain(`n: '${NAME}'`);
  });

  it('what is left of Johnson Hall still stands beside it', () => {
    expect(map.buildings.filter((b) => b.n === 'Johnson Hall')).toHaveLength(1);
  });
});
