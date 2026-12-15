import { describe, expect, it } from 'vitest';
import type { MapData, MapRoad } from '../src/data';
import type { StreetSides } from '../src/curbs';
import { discOnGround, unpatchedSeed } from '../src/ribbons';
import type { Terrain } from '../src/terrain';
import { BULB_RADIUS, BULB_SETBACK, bulbArc, bulbPlaces, outsideCircles } from '../src/turningCircles';

const road = (p: number[], k: MapRoad['k'] = 'minor', w = 7): MapRoad => ({ k, w, p }) as MapRoad;
const square = (x: number, z: number, size: number): MapData['buildings'][number] => ({ p: [x, z, x + size, z, x + size, z + size, x, z + size], h: 6, k: 'house' });
const sidewalks: StreetSides = { left: 'y', right: 'y' };

describe('bulbPlaces', () => {
  it('puts a bulb at the end of a dead-end street, facing back up it', () => {
    // A court running east from x = 0 to its turning circle at x = 100.
    const [bulb] = bulbPlaces({ roads: [road([0, 0, 100, 0])], buildings: [], turns: [100, 0] }, [sidewalks]);
    expect(bulb).toMatchObject({ x: 100, z: 0, r: BULB_RADIUS, road: 0, half: 3.5, curb: true, sidewalk: true });
    expect(bulb.dx).toBeCloseTo(-1);
    expect(bulb.dz).toBeCloseTo(0);
  });

  it('makes a bulb smaller where the houses stand close, and leaves it out where there is no room', () => {
    // A house 15 m past the end: the bulb stops BULB_SETBACK short of it.
    const [bulb] = bulbPlaces({ roads: [road([0, 0, 100, 0])], buildings: [square(115, -5, 10)], turns: [100, 0] }, [sidewalks]);
    expect(bulb.r).toBeCloseTo(15 - BULB_SETBACK);
    expect(bulbPlaces({ roads: [road([0, 0, 100, 0])], buildings: [square(108, -5, 10)], turns: [100, 0] }, [sidewalks])).toEqual([]);
  });

  it('only rounds off a street that ends there: not a street running past, a service road or two streets meeting', () => {
    const turns = [100, 0];
    expect(bulbPlaces({ roads: [road([0, 0, 200, 0])], buildings: [], turns }, [sidewalks])).toEqual([]);
    expect(bulbPlaces({ roads: [road([0, 0, 100, 0], 'service', 4.5)], buildings: [], turns }, [null])).toEqual([]);
    expect(bulbPlaces({ roads: [road([0, 0, 100, 0]), road([100, 0, 100, 80])], buildings: [], turns }, [sidewalks, sidewalks])).toEqual([]);
  });

  it('has no curb or sidewalk round it out in the country', () => {
    const [bulb] = bulbPlaces({ roads: [road([0, 0, 100, 0])], buildings: [], turns: [100, 0] }, [{ left: 'n', right: 'n' }]);
    expect(bulb.curb).toBe(false);
    expect(bulb.sidewalk).toBe(false);
  });
});

describe('outsideCircles', () => {
  it('cuts a line exactly at the edge of a circle', () => {
    const pieces = outsideCircles([0, 0, 100, 0], [{ x: 50, z: 0, r: 10 }]);
    expect(pieces).toHaveLength(2);
    expect(pieces[0].slice(-2)).toEqual([40, 0]);
    expect(pieces[1].slice(0, 2)).toEqual([60, 0]);
  });

  it('drops the end of a line that runs into a circle, and leaves a line clear of it whole', () => {
    expect(outsideCircles([0, 0, 50, 0], [{ x: 50, z: 0, r: 10 }])).toEqual([[0, 0, 40, 0]]);
    expect(outsideCircles([0, 30, 100, 30], [{ x: 50, z: 0, r: 10 }])).toEqual([[0, 30, 100, 30]]);
  });
});

describe('bulbArc', () => {
  it('runs round the bulb and stops where it meets the lines either side of the street', () => {
    // The street comes in from the west (back up it is -x), its sidewalks 5 m either side.
    const arc = bulbArc({ x: 0, z: 0, dx: -1, dz: 0 }, 13, 5);
    const ends = [[arc[0], arc[1]], [arc[arc.length - 2], arc[arc.length - 1]]];
    for (const [x, z] of ends) {
      expect(Math.hypot(x, z)).toBeCloseTo(13);
      expect(Math.abs(z)).toBeCloseTo(5);
      expect(x).toBeLessThan(0);
    }
    // Every point is on the circle, and none is on the street's side between the two lines.
    for (let i = 0; i < arc.length; i += 2) {
      expect(Math.hypot(arc[i], arc[i + 1])).toBeCloseTo(13);
      expect(arc[i] < 0 && Math.abs(arc[i + 1]) < 4.99).toBe(false);
    }
  });
});

describe('discOnGround', () => {
  const ground = { step: 8, heightAt: (x: number, z: number) => 0.05 * x + 0.02 * z } as unknown as Terrain;

  it('lies on the ground, within its radius, with every triangle facing up', () => {
    const disc = discOnGround(ground, 10, 20, 12);
    for (let v = 0; v < disc.xs.length; v++) {
      expect(Math.hypot(disc.xs[v] - 10, disc.zs[v] - 20)).toBeLessThanOrEqual(12 + 1e-9);
      expect(disc.ys[v]).toBeCloseTo(ground.heightAt(disc.xs[v], disc.zs[v]));
    }
    for (let t = 0; t < disc.triangles.length; t += 3) {
      const [a, b, c] = disc.triangles.slice(t, t + 3);
      const ux = disc.xs[b] - disc.xs[a], uz = disc.zs[b] - disc.zs[a];
      const wx = disc.xs[c] - disc.xs[a], wz = disc.zs[c] - disc.zs[a];
      // The up part of (b - a) × (c - a).
      expect(uz * wx - ux * wz).toBeGreaterThan(0);
    }
  });
});

describe('unpatchedSeed', () => {
  it('gives the same seed for the same size of bulb, between 0 and 1', () => {
    const seed = unpatchedSeed(BULB_RADIUS);
    expect(seed).toBe(unpatchedSeed(BULB_RADIUS));
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThan(1);
  });
});
