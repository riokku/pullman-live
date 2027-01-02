import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { addBrickRoad, BRICK_CORNER, BRICK_ROAD, paving } from '../src/brickStreets';
import type { MapData } from '../src/data';
import { placeCategory } from '../src/palette';
import { joinStreets } from '../src/streetJoins';

const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
const length = (p: readonly number[]) => p.reduce((sum, _, i) => (i % 2 || i < 2 ? sum : sum + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])), 0);

describe('the brick streets', () => {
  // (As they're drawn: with their ends turned to meet.)
  const laid = joinStreets(map.roads).filter((r) => r.k !== 'path').map((road) => ({ road, pieces: paving(road) }));

  it('lays bricks on two blocks and nowhere else', () => {
    const bricks = laid.filter(({ pieces }) => pieces.some((p) => p.brick));
    expect(bricks.map(({ road }) => road.n).sort()).toEqual(['Northeast Maple Street', 'Northeast Palouse Street']);
    for (const { pieces } of bricks) {
      const brick = pieces.find((p) => p.brick)!;
      expect(length(brick.p)).toBeGreaterThan(80);
      expect(length(brick.p)).toBeLessThan(105);
      const ends = [brick.p.slice(0, 2), brick.p.slice(-2)].map(([x, z]) => Math.hypot(x - BRICK_CORNER[0], z - BRICK_CORNER[1]));
      expect(Math.min(...ends)).toBeLessThan(1);
    }
  });

  it('leaves no gap where the bricks end', () => {
    for (const { road, pieces } of laid) {
      expect(pieces.reduce((sum, { p }) => sum + length(p), 0)).toBeCloseTo(length(road.p), 3);
      if (pieces.length === 2) expect([pieces[0].p.slice(-2), pieces[0].p.slice(0, 2)]).toContainEqual(pieces[0].p.at(-1) === pieces[1].p[1] ? pieces[1].p.slice(0, 2) : pieces[1].p.slice(-2));
    }
  });

  it('puts one sign on the map, after the others so no links to them change', () => {
    const places = [...map.places], own = { places };
    addBrickRoad(own);
    expect(own.places.slice(0, map.places.length)).toEqual(map.places);
    expect(own.places.at(-1)).toBe(BRICK_ROAD);
    expect(placeCategory(BRICK_ROAD.k).label).toBe('Things to do');
  });
});
