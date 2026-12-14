import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { inNewerNeighbourhood, type StreetAges } from '../src/streetAges';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/data/${file}`, import.meta.url), 'utf8'));

describe('street ages', () => {
  it('look up the square a spot is in, and count off the grid as older', () => {
    const ages: StreetAges = { cell: 50, west: -100, north: -50, newer: ['01', '10'] };
    expect(inNewerNeighbourhood(ages, -90, -40)).toBe(false);
    expect(inNewerNeighbourhood(ages, -10, -40)).toBe(true);
    expect(inNewerNeighbourhood(ages, -60, 20)).toBe(true);
    expect(inNewerNeighbourhood(ages, -10, 20)).toBe(false);
    expect(inNewerNeighbourhood(ages, 500, 20)).toBe(false);
    expect(inNewerNeighbourhood(ages, -10, 900)).toBe(false);
  });

  it('match the 1975 photo map in real neighbourhoods', () => {
    const ages: StreetAges = read('street-ages.json');
    // Not there in 1975: the Sunnyside Park streets on the south-west side.
    expect(inNewerNeighbourhood(ages, -978, 1934)).toBe(true); // SW Wallowa St
    expect(inNewerNeighbourhood(ages, -1164, 1848)).toBe(true); // SW Cayuse St
    // There in 1975: downtown, Pioneer Hill, College Hill and Military Hill.
    expect(inNewerNeighbourhood(ages, -12, 162)).toBe(false); // E Main St
    expect(inNewerNeighbourhood(ages, -41, 194)).toBe(false); // SE Paradise St
    expect(inNewerNeighbourhood(ages, 701, -367)).toBe(false); // NE B St
    expect(inNewerNeighbourhood(ages, -35, -1756)).toBe(false); // NW Larry St
  });
});
