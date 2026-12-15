import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData, MapRoad } from '../src/data';
import { CLEAR_OF_STREET, clearOfStreetThings, hydrantShape, hydrantSpots, postBoxShape, postBoxSpots, streetSpot } from '../src/hydrantsAndPostBoxes';

const road = (p: number[], w = 8): MapRoad => ({ k: 'minor', w, p }) as MapRoad;
const street = { roads: [road([-50, 0, 50, 0])], buildings: [] };

describe('streetSpot', () => {
  it('leaves something already clear of the street where it is, facing the street', () => {
    const spot = streetSpot(5, 7, street)!;
    expect(spot.x).toBeCloseTo(5);
    expect(spot.z).toBeCloseTo(7);
    // Its front (+z turned by heading) points back towards the street (−z).
    expect(Math.cos(spot.heading)).toBeCloseTo(-1);
  });

  it('steps something mapped on the street back to the side it was on', () => {
    const spot = streetSpot(5, -3, street)!;
    expect(spot.z).toBeLessThanOrEqual(-(4 + CLEAR_OF_STREET) + 1e-6);
    expect(spot.z).toBeGreaterThan(-6);
    expect(Math.cos(spot.heading)).toBeCloseTo(1);
  });

  it('keeps out of buildings', () => {
    const building = { p: [0, 4.2, 10, 4.2, 10, 20, 0, 20] } as MapData['buildings'][number];
    const spot = streetSpot(5, 3.5, { roads: street.roads, buildings: [building] });
    expect(spot).toBeNull();
  });

  it('ignores paths', () => {
    const spot = streetSpot(5, 0.2, { roads: [{ k: 'path', w: 2, p: [-50, 0, 50, 0] } as MapRoad], buildings: [] })!;
    expect(spot.z).toBeCloseTo(0.2);
  });
});

describe("Pullman's hydrants and post boxes", () => {
  const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;

  it('places every mapped hydrant clear of the streets', () => {
    const spots = hydrantSpots(map);
    expect(map.hydrants!.length / 2).toBe(80);
    expect(spots.length).toBe(80);
  });

  it('keeps whose each post box is', () => {
    const boxes = postBoxSpots(map);
    // One is mapped in the middle of a shop (indoors), so it's left out.
    expect(map.postBoxes!.length).toBe(6);
    expect(boxes.length).toBe(5);
    expect(boxes.filter((b) => b.o === 'f').length).toBe(1);
    expect(boxes.filter((b) => b.o === 'u').length).toBe(1);
  });
});

describe('shapes', () => {
  it('stay small, within the props budget', () => {
    expect(hydrantShape().getAttribute('position').count / 3).toBeLessThan(2000);
    for (const company of [undefined, 'f', 'u'] as const) expect(postBoxShape(company).getAttribute('position').count / 3).toBeLessThan(2000);
  });

  it('stand on the ground at about their real heights', () => {
    const tall = (g: ReturnType<typeof hydrantShape>) => { g.computeBoundingBox(); return g.boundingBox!; };
    expect(tall(hydrantShape()).min.y).toBeCloseTo(0, 2);
    expect(tall(hydrantShape()).max.y).toBeGreaterThan(0.7);
    expect(tall(postBoxShape()).max.y).toBeCloseTo(1.3, 1);
  });
});

describe('clearOfStreetThings', () => {
  it('keeps bushes off hydrants and post boxes', () => {
    const clear = clearOfStreetThings([{ x: 0, z: 0, heading: 0 }]);
    expect(clear(0.5, 0, 0.6)).toBe(false);
    expect(clear(3, 0, 0.6)).toBe(true);
  });
});
