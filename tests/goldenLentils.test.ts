import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { FOUND_WITHIN, LENTILS, Scrapbook } from '../src/drive/goldenLentils';
import { BuildingIndex } from '../src/drive/obstacles';
import { RoadIndex } from '../src/drive/roads';

const memory = () => {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, kept };
};
const [FIRST, SECOND] = LENTILS;

describe('the scrapbook', () => {
  it('fills a page when you drive up to a lentil, once', () => {
    const book = new Scrapbook(memory());
    expect(book.pickUp(FIRST.x + FOUND_WITHIN + 1, FIRST.z)).toBeNull();
    expect(book.pickUp(FIRST.x + FOUND_WITHIN - 1, FIRST.z)).toBe(FIRST);
    expect(book.pickUp(FIRST.x, FIRST.z)).toBeNull();
    expect([book.found, book.has(FIRST), book.has(SECOND)]).toEqual([1, true, false]);
  });

  it('points out the nearest one still hidden', () => {
    const book = new Scrapbook(memory());
    expect(book.near(FIRST.x + 40, FIRST.z, 70)).toBe(FIRST);
    expect(book.near(FIRST.x + 40, FIRST.z, 30)).toBeNull();
    book.pickUp(FIRST.x, FIRST.z);
    expect(book.near(FIRST.x + 40, FIRST.z, 70)).toBeNull();
    expect(book.near(FIRST.x, FIRST.z, Infinity)).not.toBeNull();
  });

  it('is kept in this browser, and can be started again', () => {
    const storage = memory(), book = new Scrapbook(storage);
    for (const { x, z } of LENTILS) book.pickUp(x, z);
    expect(book.full).toBe(true);
    expect(new Scrapbook(storage).full).toBe(true);
    book.startAgain();
    expect(new Scrapbook(storage).found).toBe(0);
  });

  it('starts empty when something else is saved there, or nothing can be', () => {
    const storage = memory();
    new Scrapbook(storage).pickUp(FIRST.x, FIRST.z);
    const key = [...storage.kept.keys()][0];
    for (const text of ['nonsense', '{}', '["no-such-lentil", 3]', 'null']) {
      storage.kept.set(key, text);
      expect(new Scrapbook(storage).found, text).toBe(0);
    }
    expect(new Scrapbook(null).pickUp(FIRST.x, FIRST.z)).toBe(FIRST);
  });
});

describe('the golden lentils', () => {
  const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
  const roads = new RoadIndex(map.roads), buildings = new BuildingIndex(map.buildings, map.roads);

  it('are a dozen, each with its own name, hint and a story short enough to read', () => {
    expect(LENTILS).toHaveLength(12);
    expect(new Set(LENTILS.map((l) => l.id)).size).toBe(12);
    for (const { title, hint, story } of LENTILS) {
      expect(title.length, title).toBeLessThan(30);
      expect(hint, title).not.toContain(title);
      expect(story.split(/\s+/).length, title).toBeLessThanOrEqual(56);
    }
  });

  it('are hidden off the road, clear of the walls, where a car can reach them', () => {
    const STEP = 2, CAR = 1.4;
    for (const { id, x, z } of LENTILS) {
      expect(roads.onRoad(x, z), id).toBe(false);
      expect(buildings.push(x, z, 2.5), id).toBeNull();
      // Out from the lentil in every direction a car fits, until there's a road.
      const seen = new Set(['0,0']), next: [number, number][] = [[0, 0]];
      let reached = false;
      while (next.length && !reached) {
        const [i, j] = next.shift()!;
        reached = roads.onRoad(x + i * STEP, z + j * STEP);
        for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
          if (Math.hypot(a, b) * STEP > 150 || seen.has(`${a},${b}`) || buildings.push(x + a * STEP, z + b * STEP, CAR)) continue;
          seen.add(`${a},${b}`);
          next.push([a, b]);
        }
      }
      expect(reached, id).toBe(true);
    }
  });
});
