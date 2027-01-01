import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { LASTS, showAt, SLOTS } from '../src/fireworks';
import { BAND, fireworksOn, foodStalls, fourthEvening, fourthOn, fourthPreview, LAWN, merrymakers, picnics, STAGE } from '../src/fourth';
import { pointInRing } from '../src/houseKit';
import { distanceToSegment } from '../src/lines';
import { park } from '../src/parks/sunnyside';
import { fromSurvey } from '../src/driveways';

const open = () => true;

describe('the Fourth of July', () => {
  it('is on from 5 to 11 on the day, in Pullman', () => {
    expect(fourthOn(new Date('2027-07-04T23:59:00Z'))).toBe(false);
    expect(fourthOn(new Date('2027-07-05T00:00:00Z'))).toBe(true);
    expect(fourthOn(new Date('2027-07-05T05:59:00Z'))).toBe(true);
    expect(fourthOn(new Date('2027-07-05T06:00:00Z'))).toBe(false);
    expect(fourthOn(new Date('2027-07-06T02:00:00Z'))).toBe(false);
  });

  it('has its fireworks once it\'s dark, and its button goes straight to them', () => {
    expect(fireworksOn(new Date('2027-07-05T03:00:00Z'))).toBe(false);
    for (const year of [2027, 2030]) {
      const evening = fourthEvening(new Date(Date.UTC(year, 0, 9)));
      expect(fourthOn(evening)).toBe(true); expect(fireworksOn(evening)).toBe(true);
      expect(evening.getUTCFullYear()).toBe(year);
    }
  });

  it('can be asked for in the address', () => {
    expect([fourthPreview('?july4=on'), fourthPreview('?july4=off'), fourthPreview('')]).toEqual([true, false, undefined]);
  });

  it('spreads its blankets clear of each other, with an aisle down the middle', () => {
    for (const phone of [false, true]) {
      const spots = picnics(open, phone);
      expect(spots.length).toBeGreaterThan(phone ? 12 : 25);
      spots.forEach((a, i) => {
        expect(Math.abs(a.x - STAGE.x)).toBeGreaterThanOrEqual(2);
        for (const b of spots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(3);
      });
    }
    expect(picnics(() => false, false)).toEqual([]);
  });

  it("fits on Sunnyside Park's open grass, with room for the food", () => {
    const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    const trees = fromSurvey((JSON.parse(readFileSync('public/data/trees.json', 'utf8')) as { trees: number[] }).trees);
    const clear = (x: number, z: number, r: number) => trees.every((t) => Math.hypot(t.x - x, t.z - z) > r + 0.5);
    expect(picnics(clear, false).length).toBeGreaterThan(25);
    expect(foodStalls(clear).length).toBeGreaterThanOrEqual(4);
    expect(clear(STAGE.x, STAGE.z, 5)).toBe(true);
    // (The path the map has over the lawn isn't really there: the park leaves it out.)
    const notThere = park.without!.walks![0];
    const ways = map.roads.filter((r) => r.p.some((v, i) => i % 2 === 0 && Math.hypot(v - STAGE.x, r.p[i + 1] - STAGE.z) < 200) && !r.p.some((v, i) => i % 2 === 0 && i > 0 && distanceToSegment(notThere[0], notThere[1], r.p[i - 2], r.p[i - 1], v, r.p[i + 1]) < 1));
    for (const s of picnics(clear, false)) for (const r of ways) for (let i = 2; i < r.p.length; i += 2) expect(distanceToSegment(s.x, s.z, r.p[i - 2], r.p[i - 1], r.p[i], r.p[i + 1])).toBeGreaterThan(r.w / 2 + 1);
    for (const b of map.buildings.filter((o) => Math.hypot(o.p[0] - STAGE.x, o.p[1] - STAGE.z) < 90)) expect(pointInRing([STAGE.x, STAGE.z], Array.from({ length: b.p.length / 2 }, (_, i): [number, number] => [b.p[i * 2], b.p[i * 2 + 1]]))).toBe(false);
  });

  it('puts the band on the stage and everyone else off it', () => {
    const all = merrymakers(picnics(open, false), foodStalls(open), false);
    const on = ({ x, z }: { x: number; z: number }) => Math.abs(x - STAGE.x) < STAGE.wide / 2 && Math.abs(z - STAGE.z) < STAGE.deep / 2;
    expect(all.slice(0, BAND).every(on)).toBe(true);
    expect(all.slice(BAND).some(on)).toBe(false);
    expect(all.some((g) => g.held === 'sparkler')).toBe(true);
    for (const g of all.slice(BAND)) expect(g.z).toBeGreaterThan(LAWN.z0 - 2);
  });
});

describe('the fireworks', () => {
  it('keep going up, each with a slot of its own until it has gone', () => {
    const seen = new Set<string>();
    for (let t = 0; t < 90; t += 0.1) {
      const shells = showAt(t);
      expect(shells).toHaveLength(SLOTS);
      const up = shells.filter((s) => s !== null);
      if (t > 1) expect(up.length, `at ${t.toFixed(1)} s`).toBeGreaterThan(0);
      for (const s of up) { expect(s.age).toBeGreaterThanOrEqual(0); expect(s.age).toBeLessThan(LASTS); seen.add(s.kind); }
    }
    expect(seen.size).toBe(5);
  });

  it('never cut a shell short for the next one', () => {
    const before = showAt(0);
    let last = before;
    for (let t = 0.05; t < 60; t += 0.05) {
      const now = showAt(t);
      last.forEach((was, i) => { const is = now[i]; if (was && is && is.age < was.age) expect(was.age).toBeGreaterThan(LASTS - 0.2); });
      last = now;
    }
  });

  it('let the last ones finish when the show stops', () => {
    expect(showAt(12, 10).some((s) => s)).toBe(true);
    expect(showAt(12, 10).every((s) => !s || s.age >= 2)).toBe(true);
    expect(showAt(10.1 + LASTS, 10).every((s) => !s)).toBe(true);
  });
});
