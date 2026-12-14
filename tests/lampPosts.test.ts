import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapRoad } from '../src/data';
import {
  CLEAR_OF_TREES, DOWNTOWN, GLOBE_HEIGHT, LAMP_BEHIND_CURB, bannerShape, basketsShape, buildLampPosts, lampPlaces, lampPostShape, ownLamps,
} from '../src/lampPosts';
import { MAIN, mainAt, streetTreePlaces } from '../src/streetTrees';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { roads: MapRoad[]; buildings: MapBuilding[] };
const trees = streetTreePlaces(map.roads);
const places = lampPlaces(map.roads, trees);
const main = map.roads.filter((r) => r.n === MAIN && r.k !== 'path');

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

/** How far a point is beyond the edge of Main's nearest piece (negative inside the street). */
function beyondMainEdge(x: number, z: number): number {
  return Math.min(...main.map((r) => fromLine(r.p, x, z) - r.w / 2));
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

function triangles(geometry: { getAttribute(name: string): { count: number } }): number {
  return geometry.getAttribute('position').count / 3;
}

describe("downtown Main's lamp posts", () => {
  it('line both sidewalks from Grand to Spring', () => {
    expect(places.length).toBeGreaterThanOrEqual(20);
    for (const { x } of places) {
      expect(x).toBeGreaterThanOrEqual(DOWNTOWN.fromX);
      expect(x).toBeLessThanOrEqual(DOWNTOWN.toX);
    }
    // North of the street's middle, and south of it.
    const middleZ = (x: number) => mainAt(main, x)!.z;
    expect(places.filter((p) => p.z < middleZ(p.x)).length).toBeGreaterThanOrEqual(10);
    expect(places.filter((p) => p.z > middleZ(p.x)).length).toBeGreaterThanOrEqual(10);
  });

  it('stand on the sidewalk, a little behind the curb', () => {
    for (const { x, z } of places) {
      expect(Math.abs(beyondMainEdge(x, z) - LAMP_BEHIND_CURB), `lamp at x ${x.toFixed(1)}`).toBeLessThan(0.6);
      expect(insideBuilding(x, z), `lamp at x ${x.toFixed(1)}`).toBe(false);
    }
  });

  it('keep clear of the street trees and of crossing streets', () => {
    for (const { x, z } of places) {
      for (const t of trees) expect(Math.hypot(t.x - x, t.z - z)).toBeGreaterThanOrEqual(CLEAR_OF_TREES - 1e-6);
      for (const r of map.roads) {
        if (r.n === MAIN || r.k === 'path') continue;
        expect(fromLine(r.p, x, z), `lamp at x ${x.toFixed(1)} on ${r.n ?? 'an unnamed road'}`).toBeGreaterThan(r.w / 2);
      }
    }
  });

  it('turn their banners towards the street', () => {
    for (const { x, z, heading } of places) {
      // A metre along the post's +z (where the banner hangs) is nearer Main's middle.
      expect(beyondMainEdge(x + Math.sin(heading), z + Math.cos(heading))).toBeLessThan(beyondMainEdge(x, z));
    }
  });

  it('stay within the props budget, all parts together', () => {
    const total = triangles(lampPostShape()) + Math.max(triangles(bannerShape(0)), triangles(bannerShape(1))) + triangles(basketsShape());
    expect(total).toBeLessThan(2000);
  });
});

describe('building the lamp posts', () => {
  const lamps = buildLampPosts(places, () => 100);

  it('put a globe on each post, at the top', () => {
    expect(lamps.globes).toHaveLength(places.length);
    lamps.globes.forEach((g, i) => {
      expect(g.x).toBeCloseTo(places[i].x);
      expect(g.z).toBeCloseTo(places[i].z);
      expect(g.y).toBeCloseTo(100 + GLOBE_HEIGHT);
    });
  });

  it('alternate the two banners', () => {
    const count = (name: string) => (lamps.group.getObjectByName(name) as unknown as { count: number }).count;
    expect(count('lamp-banner-downtown') + count('lamp-banner-dine')).toBe(places.length);
    expect(Math.abs(count('lamp-banner-downtown') - count('lamp-banner-dine'))).toBeLessThanOrEqual(1);
  });

  it('hang the baskets out in summer only, and not in snow', () => {
    const baskets = lamps.group.getObjectByName('lamp-baskets')!;
    lamps.setSeason('summer', false);
    expect(baskets.visible).toBe(true);
    lamps.setSeason('summer', true);
    expect(baskets.visible).toBe(false);
    for (const season of ['spring', 'fall', 'winter'] as const) {
      lamps.setSeason(season, false);
      expect(baskets.visible).toBe(false);
    }
  });

  it('take the place of the usual street lights along downtown Main, and nowhere else', () => {
    const own = ownLamps(lamps);
    const mainRoad = main[0];
    const other = map.roads.find((r) => r.n && r.n !== MAIN && r.k === 'major')!;
    expect(own.covers(mainRoad, -200)).toBe(true);
    expect(own.covers(mainRoad, DOWNTOWN.toX + 100)).toBe(false);
    expect(own.covers(other, -200)).toBe(false);
    expect(own.glows).toBe(lamps.globes);
  });
});
