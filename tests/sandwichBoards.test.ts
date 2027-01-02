import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { benchPlaces } from '../src/benches';
import { hoopPlaces } from '../src/bikeRacks';
import type { MapData } from '../src/data';
import { sidewalkStretches } from '../src/downtownSidewalks';
import { lampPlaces } from '../src/lampPosts';
import { binPlaces } from '../src/litterBins';
import { BOARD_CLEAR, BOARDS, boardOut, boardSpots, cafeTableSpots, customers, DOOR_CLEAR, TABLE_CLEAR, TABLES, tablesOut } from '../src/sandwichBoards';
import { MAIN, mainAt, streetTreePlaces } from '../src/streetTrees';

const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
const trees = streetTreePlaces(map.roads), lamps = lampPlaces(map.roads, trees), walks = sidewalkStretches(map.roads, map.buildings), benches = benchPlaces(walks, trees, lamps);
const things = [...trees, ...lamps, ...benches, ...hoopPlaces(benches, map.buildings, trees, lamps), ...binPlaces(lamps, [...trees, ...benches])];
const boards = boardSpots(walks, map.places, things), tables = cafeTableSpots(walks, map.places, [...things, ...boards]);
const main = map.roads.filter((r) => r.n === MAIN && r.k !== 'path');
const shop = (name: string) => map.places.find((p) => p.n === name)!;
const inside = (p: readonly number[], x: number, z: number) => { let hit = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit; return hit; };

describe('sandwich boards', () => {
  it('stand outside every shop that has one, on its own side of Main Street and off the road', () => {
    expect(boards.map((b) => b.board.shop)).toEqual(BOARDS.map((b) => b.shop));
    for (const b of boards) {
      const at = shop(b.board.shop), middle = mainAt(main, b.x)!;
      expect(Math.hypot(at.x - b.x, at.z - b.z), b.board.shop).toBeLessThan(12);
      expect(Math.sign(b.z - middle.z)).toBe(Math.sign(at.z - mainAt(main, at.x)!.z));
      expect(Math.hypot(b.x - middle.x, b.z - middle.z)).toBeGreaterThan(middle.width / 2 - 1);
      expect(map.buildings.some(({ p }) => inside(p, b.x, b.z))).toBe(false);
    }
  });

  it('keep clear of everything else on the sidewalk and each other', () => {
    for (const b of boards) for (const t of [...things, ...boards]) if (t !== b) expect(Math.hypot(t.x - b.x, t.z - b.z)).toBeGreaterThanOrEqual(BOARD_CLEAR);
  });

  it('are out only while the shop’s open', () => {
    const coffee = boards.find((b) => b.board.shop === "Neill's Coffee & Ice Cream")!.hours, dinner = boards.find((b) => b.board.shop.includes('Cypress'))!.hours, TUESDAY = 2, SUNDAY = 0;
    expect([7, 12, 19, 21].map((h) => boardOut(coffee, TUESDAY, h * 60))).toEqual([true, true, true, false]);
    expect([12, 18, 23].map((h) => boardOut(dinner, TUESDAY, h * 60))).toEqual([false, true, false]);
    expect(boardOut(dinner, SUNDAY, 18 * 60)).toBe(false);
    // Every shop's hours can be read, and have it out at some time in the week.
    for (const b of boards) expect(Array.from({ length: 7 * 24 }, (_, h) => boardOut(b.hours, Math.floor(h / 24), (h % 24) * 60)).some(Boolean), b.board.shop).toBe(true);
  });
});

describe('café tables', () => {
  it('stand two to a café, clear of its door and of everything else', () => {
    expect(tables).toHaveLength(TABLES.length * 2);
    for (const { door } of TABLES) if (door !== undefined) for (const t of tables) expect(Math.abs(t.x - door)).toBeGreaterThanOrEqual(DOOR_CLEAR);
    for (const t of tables) {
      for (const o of [...things, ...boards]) expect(Math.hypot(t.x - o.x, t.z - o.z)).toBeGreaterThanOrEqual(TABLE_CLEAR);
      expect(map.buildings.some(({ p }) => inside(p, t.x, t.z))).toBe(false);
      // A wall just behind.
      expect(map.buildings.some(({ p }) => inside(p, t.x - Math.sin(t.heading) * 1.4, t.z - Math.cos(t.heading) * 1.4))).toBe(true);
    }
  });

  it('have three customers to a café, each facing their table', () => {
    const own = tables.slice(0, 2), people = customers(own);
    expect(people).toHaveLength(3);
    for (const p of people) expect(own.some((t) => Math.hypot(p.x + Math.sin(p.face) * 0.68 - t.x, p.z + Math.cos(p.face) * 0.68 - t.z) < 0.01)).toBe(true);
  });

  it('are put away for the winter and when it snows', () => {
    expect([tablesOut('summer', false), tablesOut('winter', false), tablesOut('spring', true)]).toEqual([true, false, false]);
  });
});
