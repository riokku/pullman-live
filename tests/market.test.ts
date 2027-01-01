import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { posture, strolling } from '../src/crowd';
import type { MapData } from '../src/data';
import { pointInRing } from '../src/houseKit';
import { distanceToSegment } from '../src/lines';
import { BUSKER, marketAfternoon, marketGoers, marketOn, marketPreview, marketStalls, WARES } from '../src/market';

const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
const stalls = marketStalls();

describe("the farmers' market", () => {
  it('is on from 3:30 to 6:30 on Wednesdays, mid-May to mid-October, in Pullman', () => {
    // 2027-06-16 is a Wednesday; Pullman is 7 hours behind UTC in summer.
    expect(marketOn(new Date('2027-06-16T22:29:00Z'))).toBe(false);
    expect(marketOn(new Date('2027-06-16T22:30:00Z'))).toBe(true);
    expect(marketOn(new Date('2027-06-17T01:29:00Z'))).toBe(true);
    expect(marketOn(new Date('2027-06-17T01:30:00Z'))).toBe(false);
    expect(marketOn(new Date('2027-06-15T23:00:00Z'))).toBe(false);
    expect(marketOn(new Date('2027-05-12T23:00:00Z'))).toBe(false);
    expect(marketOn(new Date('2027-05-19T23:00:00Z'))).toBe(true);
    expect(marketOn(new Date('2027-10-13T23:00:00Z'))).toBe(true);
    expect(marketOn(new Date('2027-10-20T23:00:00Z'))).toBe(false);
  });

  it('can be asked for in the address', () => {
    expect(marketPreview('?market=on')).toBe(true);
    expect(marketPreview('?market=off')).toBe(false);
    expect(marketPreview('')).toBeUndefined();
  });

  it('sells everything, no stall facing one like it', () => {
    expect(new Set(stalls.map((s) => s.wares))).toEqual(new Set(WARES));
    for (const s of stalls) for (const o of stalls) if (s.x === o.x && s !== o) expect(s.wares).not.toBe(o.wares);
  });

  it('stands clear of the streets, lanes, paths and the visitor center', () => {
    const corners = stalls.flatMap(({ x, z }) => [-1.5, 1.5].flatMap((a) => [-1.5, 1.5].map((b) => [x + a, z + b] as [number, number])));
    const near = map.roads.filter((r) => r.p.some((v, i) => i % 2 === 0 && Math.hypot(v - 221, r.p[i + 1] - 108) < 250)), buildings = map.buildings.filter((b) => Math.hypot(b.p[0] - 221, b.p[1] - 108) < 100);
    for (const [x, z] of [...corners, [BUSKER.x, BUSKER.z] as [number, number]]) {
      for (const r of near) for (let i = 2; i < r.p.length; i += 2) expect(distanceToSegment(x, z, r.p[i - 2], r.p[i - 1], r.p[i], r.p[i + 1]), `${r.k} by ${x}, ${z}`).toBeGreaterThan(r.w / 2);
      for (const b of buildings) expect(pointInRing([x, z], Array.from({ length: b.p.length / 2 }, (_, i): [number, number] => [b.p[i * 2], b.p[i * 2 + 1]]))).toBe(false);
    }
  });

  it('has somebody behind every table, and nobody walking through anybody', () => {
    for (const phone of [false, true]) {
      const goers = marketGoers(stalls, phone), still = goers.filter((g) => g.act !== 'stroll');
      expect(goers.filter((g) => g.act === 'serve')).toHaveLength(stalls.length);
      for (const [i, a] of still.entries()) for (const b of still.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.6);
      for (const s of goers.filter((g) => g.act === 'stroll')) for (let d = 0; d <= s.far!; d += 0.25) for (const a of still) expect(Math.hypot(s.x + d - a.x, s.z - a.z)).toBeGreaterThan(0.6);
    }
    expect(marketGoers(stalls, true).length).toBeLessThan(marketGoers(stalls, false).length * 0.8);
  });

  it('is shown on a summer market day when its button is pressed on any other', () => {
    for (let year = 2026; year < 2040; year++) {
      const shown = marketAfternoon(new Date(Date.UTC(year, 0, 1, 11)));
      expect(marketOn(shown)).toBe(true);
      expect(shown.getUTCMonth()).toBe(6);
    }
  });
});

describe('people at an event', () => {
  it('stroll out and back, stopping at each end', () => {
    let last = strolling(0, 12, 0), turned = 0;
    for (let t = 0.05; t < 60; t += 0.05) {
      const now = strolling(t, 12, 0);
      expect(now.along).toBeGreaterThanOrEqual(0); expect(now.along).toBeLessThanOrEqual(12);
      expect(Math.abs(now.along - last.along)).toBeLessThan(0.05);
      if (now.way !== last.way) { turned++; expect(now.walking).toBeLessThan(0.2); }
      last = now;
    }
    expect(turned).toBeGreaterThan(1);
  });

  it('keep their arms and elbows within reach', () => {
    for (const act of ['chat', 'browse', 'serve', 'strum', 'watch', 'stroll', 'drink'] as const) for (let t = 0; t < 20; t += 0.3) {
      const b = posture(act, t, 3);
      for (const arm of [b.left, b.right]) { expect(arm).toBeGreaterThanOrEqual(0); expect(arm).toBeLessThan(2); }
      for (const elbow of [b.leftElbow, b.rightElbow]) { expect(elbow).toBeGreaterThanOrEqual(0); expect(elbow).toBeLessThan(2.4); }
    }
  });
});
