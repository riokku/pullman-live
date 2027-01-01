import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { pointInRing } from '../src/houseKit';
import { BUS, busesAt, LOOPS, schoolCrowd, schoolPreview, schoolRun } from '../src/schoolRun';

/** A time in Pullman, in summer time unless `winter`. */
const at = (day: string, time: string, winter = false) => new Date(`${day}T${time}:00${winter ? '-08:00' : '-07:00'}`);
const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;

describe('the school run', () => {
  it('comes before the first bell and after the last, on school days', () => {
    expect(schoolRun(at('2026-10-01', '08:10'))).toBe('arriving');
    expect(schoolRun(at('2026-10-01', '08:20'))).toBeNull();
    expect(schoolRun(at('2026-10-01', '11:00'))).toBeNull();
    expect(schoolRun(at('2026-10-01', '14:55'))).toBe('leaving');
    expect(schoolRun(at('2026-10-01', '15:15'))).toBeNull();
    expect(schoolRun(at('2027-02-02', '08:10', true))).toBe('arriving');
  });

  it('is half an hour later on Monday mornings', () => {
    expect(schoolRun(at('2026-10-05', '08:10'))).toBeNull();
    expect(schoolRun(at('2026-10-05', '08:40'))).toBe('arriving');
    expect(schoolRun(at('2026-10-05', '14:55'))).toBe('leaving');
  });

  it('has weekends, the summer and the holidays off', () => {
    expect(schoolRun(at('2026-10-03', '08:10'))).toBeNull();
    expect(schoolRun(at('2026-07-15', '08:10'))).toBeNull();
    expect(schoolRun(at('2026-11-26', '08:10', true))).toBeNull();
    expect(schoolRun(at('2026-11-27', '08:10', true))).toBeNull();
    expect(schoolRun(at('2026-11-19', '08:10', true))).toBe('arriving');
    expect(schoolRun(at('2026-12-28', '08:40', true))).toBeNull();
  });

  it('can be asked for in the address', () => {
    expect(schoolPreview('?school=on')).toBe('arriving');
    expect(schoolPreview('?school=home')).toBe('leaving');
    expect(schoolPreview('?school=off')).toBeNull();
    expect(schoolPreview('')).toBeUndefined();
  });

  it("parks the buses on the schools' own driveways, clear of the buildings and each other", () => {
    for (const loop of LOOPS) {
      const buses = busesAt(loop);
      for (const bus of buses) {
        const near = map.roads.filter((r) => r.k === 'service').some((r) => r.p.some((_, i) => i % 2 === 0 && i + 3 < r.p.length && toLine(bus.x, bus.z, r.p.slice(i, i + 4)) < 7));
        expect(near, loop.school).toBe(true);
        for (const along of [-BUS.long / 2, 0, BUS.long / 2]) for (const across of [-BUS.wide / 2, BUS.wide / 2]) {
          const x = bus.x + Math.sin(bus.heading) * along + Math.cos(bus.heading) * across, z = bus.z + Math.cos(bus.heading) * along - Math.sin(bus.heading) * across;
          expect(map.buildings.some((b) => inside(b.p, x, z)), loop.school).toBe(false);
        }
      }
      for (let i = 1; i < buses.length; i++) expect(Math.hypot(buses[i].x - buses[i - 1].x, buses[i].z - buses[i - 1].z)).toBeGreaterThan(BUS.long);
    }
  });

  it('keeps everybody out of the walls and the buses, with fewer on phones', () => {
    const buses = LOOPS.flatMap(busesAt);
    for (const run of ['arriving', 'leaving'] as const) {
      const all = schoolCrowd(run, false);
      expect(schoolCrowd(run, true).length).toBeLessThan(all.length);
      for (const { x, z } of all) {
        expect(map.buildings.some((b) => inside(b.p, x, z))).toBe(false);
        for (const b of buses) {
          const dx = x - b.x, dz = z - b.z, along = dx * Math.sin(b.heading) + dz * Math.cos(b.heading), across = dx * Math.cos(b.heading) - dz * Math.sin(b.heading);
          expect(Math.abs(along) < BUS.long / 2 && Math.abs(across) < BUS.wide / 2 + 0.3).toBe(false);
        }
      }
    }
  });
});

const inside = (ring: readonly number[], x: number, z: number) => pointInRing([x, z], Array.from({ length: ring.length / 2 }, (_, i) => [ring[i * 2], ring[i * 2 + 1]]));

function toLine(x: number, z: number, [x0, z0, x1, z1]: number[]): number {
  const dx = x1 - x0, dz = z1 - z0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x0 + dx * t - x, z0 + dz * t - z);
}
