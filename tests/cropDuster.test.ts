import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CropDuster, dusterOut, flightOver, LOW, sprayedField, type Flying } from '../src/cropDuster';
import type { MapData } from '../src/data';
import type { Terrain } from '../src/terrain';
import { addTracedFields } from '../src/tracedFields';
import { cropFields, isCanola } from '../src/wheatFields';

/** Rolling hills, 12 m from top to bottom. */
const hills = { heightAt: (x: number, z: number) => 20 + 6 * Math.sin(x / 70) * Math.cos(z / 90) } as Terrain;
const field = [0, 0, 500, 0, 500, 300, 0, 300, 0, 0];

describe('the crop duster', () => {
  const way = flightOver(field, hills), next = (i: number): Flying => way[(i + 1) % way.length];

  it('never comes near the ground', () => {
    for (const p of way) expect(p.y - hills.heightAt(p.x, p.z)).toBeGreaterThan(LOW * 0.9);
  });

  it('flies one smooth loop, with no jumps or sudden turns', () => {
    way.forEach((p, i) => {
      const q = next(i), turn = Math.abs(Math.atan2(Math.sin(q.heading - p.heading), Math.cos(q.heading - p.heading)));
      expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(13);
      expect(Math.abs(q.y - p.y)).toBeLessThan(4);
      expect(turn).toBeLessThan(0.2);
      expect(Math.abs(q.lean - p.lean)).toBeLessThan(0.3);
    });
  });

  it('sprays low over the field, and never past its edge', () => {
    const spraying = way.filter((p) => p.spraying);
    expect(spraying.length).toBeGreaterThan(way.length * 0.35);
    for (const p of spraying) { expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x).toBeLessThanOrEqual(500); expect(p.z).toBeGreaterThanOrEqual(0); expect(p.z).toBeLessThanOrEqual(300); }
  });

  it('comes out on dry spring days only', () => {
    const noon = new Date('2027-05-12T19:00:00Z'), night = new Date('2027-05-12T06:00:00Z');
    expect(dusterOut('spring', false, noon)).toBe(true);
    expect(dusterOut('spring', true, noon)).toBe(false);
    expect(dusterOut('spring', false, night)).toBe(false);
    expect(dusterOut('summer', false, noon)).toBe(false);
  });

  it('has a field to work near the town, and it isn’t canola', () => {
    const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    addTracedFields(map);
    const chosen = sprayedField(map);
    expect(chosen).not.toBeNull();
    expect(isCanola(cropFields(map).find(({ area }) => area.p === chosen)!.seed)).toBe(false);
  });

  it('is put away in the food fight', () => {
    const duster = new CropDuster(way, false);
    duster.update(2, () => true);
    expect(duster.group.visible).toBe(true);
    duster.away = true;
    duster.update(0.1, () => true);
    expect(duster.group.visible).toBe(false);
  });
});
