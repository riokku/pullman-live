import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapRoad } from '../src/data';
import { CURB_WIDTH, streetSides } from '../src/curbs';
import { distanceToSegment } from '../src/lines';
import {
  BEHIND_CURB_WIDTH, PATH_WIDTH, SLAB, behindCurb, inDowntown, runs, sidewalkGeometry, sidewalkLines,
} from '../src/neighbourhoodSidewalks';
import type { Terrain } from '../src/terrain';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { roads: MapRoad[]; buildings: MapBuilding[] };
const sides = streetSides(map);
const lines = sidewalkLines(map.roads, sides);

const length = (p: readonly number[]) => {
  let s = 0;
  for (let i = 2; i < p.length; i += 2) s += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  return s;
};
const fromLine = (p: readonly number[], x: number, z: number) => {
  let best = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) best = Math.min(best, distanceToSegment(x, z, p[i], p[i + 1], p[i + 2], p[i + 3]));
  return best;
};

/** Flat ground, for building the strips without the real terrain (only its grid and heights are used). */
const flat = { step: 8, heightAt: () => 10 } as unknown as Terrain;

describe('splitting lines at downtown', () => {
  it('splits a line into the runs in and out of downtown, between them covering it all', () => {
    const line = [-500, 150, -300, 150, -100, 150, 100, 150, 300, 150];
    const outside = runs(line, false), inside = runs(line, true);
    expect(outside).toEqual([[-500, 150, -300, 150], [100, 150, 300, 150]]);
    expect(inside).toEqual([[-300, 150, -100, 150, 100, 150]]);
    expect(inDowntown(-100, 150)).toBe(true);
    expect(inDowntown(-100, 400)).toBe(false);
  });
});

describe('the sidewalks around town', () => {
  it('run for well over a hundred kilometres', () => {
    const total = lines.reduce((s, l) => s + length(l.p), 0);
    expect(total).toBeGreaterThan(150_000);
  });

  it('include the mapped sidewalk paths, and those behind the curbs', () => {
    expect(lines.filter((l) => l.w === PATH_WIDTH).length).toBeGreaterThan(100);
    expect(lines.filter((l) => l.w === BEHIND_CURB_WIDTH).length).toBeGreaterThan(300);
  });

  it('leave downtown to its own sidewalks', () => {
    for (const { p } of lines) {
      for (let i = 0; i + 3 < p.length; i += 2) expect(inDowntown((p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2)).toBe(false);
    }
  });

  it('lie just behind the curb, on each side that has its sidewalk there', () => {
    let checked = 0;
    map.roads.forEach((road, i) => {
      const s = sides[i];
      const behind = behindCurb(road, s ?? null);
      if (!s || road.k === 'path' || road.k === 'service' || road.b === 1) {
        expect(behind).toEqual([]);
        return;
      }
      expect(behind.length).toBe([s.left, s.right].filter((k) => k === 'y').length);
      for (const line of behind) {
        // At the middle of each stretch (the ends can be pulled about where the street turns).
        for (let k = 0; k + 3 < line.length; k += 2) {
          const x = (line[k] + line[k + 2]) / 2, z = (line[k + 1] + line[k + 3]) / 2;
          if (road.p.length === 4) {
            expect(fromLine(road.p, x, z)).toBeCloseTo(road.w / 2 + CURB_WIDTH + BEHIND_CURB_WIDTH / 2, 3);
            checked++;
          }
        }
      }
    });
    expect(checked).toBeGreaterThan(50);
  });
});

describe('their concrete', () => {
  const geometry = sidewalkGeometry([{ p: [0, 0, 30, 0, 30, 30], w: BEHIND_CURB_WIDTH }, { p: [100, 0, 100, 40], w: PATH_WIDTH }], flat);
  const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal'), uv = geometry.getAttribute('uv');

  it('lies a few centimetres over the ground, facing up', () => {
    for (let i = 0; i < position.count; i++) {
      expect(position.getY(i)).toBeGreaterThan(10.05);
      expect(position.getY(i)).toBeLessThan(10.1);
      expect(normal.getY(i)).toBeGreaterThan(0.99);
    }
  });

  it('is as wide as the sidewalk, scored into slabs along it', () => {
    // The first strip runs along x first: its first two points are its two edges, across it.
    expect(Math.hypot(position.getX(1) - position.getX(0), position.getZ(1) - position.getZ(0))).toBeCloseTo(BEHIND_CURB_WIDTH, 5);
    expect([uv.getY(0), uv.getY(1)].sort()).toEqual([0, 1]);
    let most = 0;
    for (let i = 0; i < uv.count; i++) most = Math.max(most, uv.getX(i));
    // The longer strip: 60 m of sidewalk is 40 slabs.
    expect(most).toBeCloseTo(60 / SLAB, 1);
  });
});
