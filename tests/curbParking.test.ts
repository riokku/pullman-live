import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { AmbientLife } from '../src/ambient';
import { curbSpots, CurbsideCars, type CurbSpot, CURB_STRETCHES, parkAtCurbs, widenStreets } from '../src/curbParking';
import type { MapData } from '../src/data';
import { distanceToSegment } from '../src/lines';
import { PARKED_LENGTH, PARKED_WIDTH } from '../src/parkedCars';
import type { Terrain } from '../src/terrain';

vi.stubGlobal('innerHeight', 720);

const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
const transit = JSON.parse(readFileSync('public/data/transit.json', 'utf8')) as { stops: { x: number; z: number }[]; shapes: Record<string, { p: number[] }> };
const busLines = Object.values(transit.shapes).map((s) => s.p);
const distanceTo = (p: readonly number[], x: number, z: number) => {
  let d = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) d = Math.min(d, distanceToSegment(x, z, p[i], p[i + 1], p[i + 2], p[i + 3]));
  return d;
};
let spots: CurbSpot[];
beforeAll(() => {
  widenStreets(map.roads);
  spots = curbSpots(map.roads, { driveways: [], stops: transit.stops, hydrants: [], busLines });
});

describe('cars parked along the curbs', () => {
  it('finds places on every stretch', () => {
    const bare = CURB_STRETCHES.filter((s) => !curbSpots(map.roads, { driveways: [], stops: transit.stops, hydrants: [], busLines }, [s]).length);
    expect(bare.map((s) => `${s.street} ${s.from}`)).toEqual([]);
    expect(spots.length).toBeGreaterThan(300);
  });

  it('stands them inside the street, by the curb, off the buses’ way and clear of stops', () => {
    for (const s of spots) {
      const inside = map.roads.filter((r) => r.k === 'minor').some((r) => distanceTo(r.p, s.x, s.z) < r.w / 2 - PARKED_WIDTH / 2);
      expect(inside, `${s.x},${s.z}`).toBe(true);
      expect(Math.min(...busLines.map((p) => distanceTo(p, s.x, s.z)))).toBeGreaterThan(2.4);
      expect(Math.min(...transit.stops.map((o) => Math.hypot(o.x - s.x, o.z - s.z)))).toBeGreaterThanOrEqual(15);
    }
  });

  it('keeps driveways clear, and never stands one car in another', () => {
    const [s] = curbSpots(map.roads, { driveways: [], stops: [], hydrants: [], busLines: [] }, [CURB_STRETCHES[0]]);
    // A driveway that stops at the sidewalk beside the first place.
    const ox = -s.inZ, oz = s.inX, way = { x0: s.x + ox * 12, z0: s.z + oz * 12, x1: s.x + ox * 3, z1: s.z + oz * 3, width: 3 };
    const left = curbSpots(map.roads, { driveways: [way], stops: [], hydrants: [], busLines: [] }, [CURB_STRETCHES[0]]);
    expect(Math.min(...left.map((o) => Math.hypot(o.x - way.x1, o.z - way.z1)))).toBeGreaterThan(4);
    spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(3)));
  });

  it('has the traffic go round them without a scrape', () => {
    const cars = parkAtCurbs(spots, () => true);
    const life = new AmbientLife(map, { heightAt: () => 0, step: 8 } as unknown as Terrain, false);
    life.goRound(new CurbsideCars(cars));
    let passed = 0, passedSlanted = 0;
    const scrapes: string[] = [];
    for (let frame = 0; frame < 900; frame++) {
      life.update(1 / 15, 17, new THREE.Vector3(450, 0, -250), 120, 0);
      const s = life.carSpots;
      for (let o = 0; o < s.length; o += 5) {
        if (s[o + 4] === 0) continue;
        for (const c of cars) {
          const dx = c.x - s[o], dz = c.z - s[o + 2], hx = Math.sin(s[o + 3]), hz = Math.cos(s[o + 3]);
          if (Math.abs(dx) > 7 || Math.abs(dz) > 7) continue;
          const along = Math.abs(Math.sin(c.heading) * hx + Math.cos(c.heading) * hz);
          // Going along the street, beside one that's parked along it or on the slant.
          const slanted = Math.abs(along - Math.cos((55 * Math.PI) / 180)) < 0.04;
          if ((along < 0.98 && !slanted) || Math.abs(dx * hx + dz * hz) > 2) continue;
          passed++;
          if (slanted) passedSlanted++;
          const between = Math.abs(dx * hz - dz * hx), touching = PARKED_WIDTH / 2 + (PARKED_WIDTH * along + PARKED_LENGTH * Math.sqrt(1 - Math.min(1, along) ** 2)) / 2;
          if (between < touching) scrapes.push(`${s[o].toFixed(0)},${s[o + 2].toFixed(0)}: ${(touching - between).toFixed(2)}${slanted ? ' slanted' : ''}`);
        }
      }
    }
    expect(passed).toBeGreaterThan(200);
    expect(passedSlanted).toBeGreaterThan(50);
    expect(scrapes.length / passed, scrapes.slice(0, 12).join(' | ')).toBeLessThan(0.002);
  });
});
