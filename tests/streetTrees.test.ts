import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapRoad } from '../src/data';
import { BEHIND_CURB, GRATE_SIZE, MAIN_STREET_TREES, streetTreePlaces, streetTreeSpots } from '../src/streetTrees';
import { keptTrees, type TreeSpot } from '../src/trees';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { roads: MapRoad[]; buildings: MapBuilding[] };
const places = streetTreePlaces(map.roads);

/** How far a point is from a road's middle line. */
function fromLine(p: readonly number[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
    const l2 = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - (ax + (bx - ax) * t), z - (az + (bz - az) * t)));
  }
  return best;
}

/** Where a road's middle line is at this x. */
function zOn(p: readonly number[], x: number): number {
  for (let i = 0; i + 3 < p.length; i += 2) {
    if (p[i] !== p[i + 2] && x >= Math.min(p[i], p[i + 2]) && x <= Math.max(p[i], p[i + 2])) return p[i + 1] + ((p[i + 3] - p[i + 1]) * (x - p[i])) / (p[i + 2] - p[i]);
  }
  return NaN;
}

function insideBuilding(x: number, z: number): boolean {
  return map.buildings.some(({ p }) => {
    let inside = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) inside = !inside;
    }
    return inside;
  });
}

describe("Main Street's street trees", () => {
  it('plants every tree read off the photo', () => {
    expect(places).toHaveLength(MAIN_STREET_TREES.length);
    // Each stands where the photo shows it along the street (stepping back from the curb moves it a little sideways).
    places.forEach((t, k) => expect(Math.abs(t.x - MAIN_STREET_TREES[k])).toBeLessThan(0.6));
  });

  it('stands each one on the north sidewalk, a step behind the curb', () => {
    const main = map.roads.filter((r) => r.n === 'East Main Street');
    for (const t of places) {
      const road = main.reduce((best, r) => (fromLine(r.p, t.x, t.z) < fromLine(best.p, t.x, t.z) ? r : best));
      expect(fromLine(road.p, t.x, t.z)).toBeCloseTo(road.w / 2 + BEHIND_CURB, 1);
      // North of the street: Main runs east-west, so north is smaller z.
      expect(t.z).toBeLessThan(zOn(road.p, t.x));
    }
  });

  it('keeps every grate off the roads and out of the buildings', () => {
    for (const t of places) {
      for (const road of map.roads) {
        if (road.k === 'path') continue;
        expect(fromLine(road.p, t.x, t.z), `tree at x ${t.x} by ${road.n ?? road.k}`).toBeGreaterThan(road.w / 2 + GRATE_SIZE / 2);
      }
      for (const [dx, dz] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        expect(insideBuilding(t.x + (dx * GRATE_SIZE) / 2, t.z + (dz * GRATE_SIZE) / 2), `tree at x ${t.x}`).toBe(false);
      }
    }
  });

  it('spaces them out like the real ones, at least 7 m apart', () => {
    for (let i = 1; i < places.length; i++) {
      expect(Math.hypot(places[i].x - places[i - 1].x, places[i].z - places[i - 1].z)).toBeGreaterThan(7);
    }
  });

  it('turns each grate square to the street', () => {
    for (const t of places) {
      // Main runs nearly east-west here: a heading near ±90°.
      expect(Math.abs(Math.cos(t.heading))).toBeLessThan(0.2);
    }
  });

  it('makes young, leafy trees, the same for every visitor', () => {
    const spots = streetTreeSpots(places, () => 0);
    for (const s of spots) {
      expect(s.conifer).toBe(false);
      expect(s.height).toBeGreaterThanOrEqual(4.4);
      expect(s.height).toBeLessThanOrEqual(5.4);
      expect(s.radius).toBeLessThan(s.height / 2);
    }
    expect(streetTreeSpots(places, () => 0)).toEqual(spots);
  });

  it('keeps them on every device, though they are smaller than the trees left out', () => {
    const planted = streetTreeSpots(places, () => 0);
    const tall: TreeSpot[] = Array.from({ length: 50 }, (_, k) => ({ x: k, z: 0, y: 0, height: 8 + k, radius: 3, conifer: false, shade: 0 }));
    const kept = keptTrees([...tall, ...planted], 30, new Set(planted));
    expect(kept).toHaveLength(30);
    for (const t of planted) expect(kept).toContain(t);
    // The rest of the room goes to the tallest of the others.
    expect(Math.min(...kept.filter((t) => !planted.includes(t)).map((t) => t.height))).toBe(8 + 50 - (30 - planted.length));
  });
});
