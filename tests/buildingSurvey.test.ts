import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapBuilding } from '../src/data';
import { footprint } from '../src/buildings';
import { fillSurveyedTags, surveyedTag } from '../src/buildingSurvey';
import { buildOutbuilding, outbuildingKind } from '../src/outbuildingKit';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { buildings: MapBuilding[] };

describe('surveyed buildings', () => {
  it('fills in the tags of the unlabelled buildings checked by eye, and leaves the rest alone', () => {
    const buildings = structuredClone(map.buildings);
    fillSurveyedTags(buildings);
    const changed = buildings.filter((b, i) => b.k !== map.buildings[i].k);
    expect(changed.length).toBeGreaterThanOrEqual(100);
    // Only buildings OpenStreetMap leaves unlabelled (or a few plain ones like the park toilets) are changed.
    const from = new Set(map.buildings.filter((b, i) => b.k !== buildings[i].k).map((b) => b.k));
    expect([...from].every((k) => ['yes', 'toilets', 'guardhouse', 'church'].includes(k))).toBe(true);
    // Each surveyed building is found once: no two buildings answer to the same point.
    const tags = new Map<string, number>();
    for (const b of changed) tags.set(b.k, (tags.get(b.k) ?? 0) + 1);
    expect(tags.get('house')).toBe(32);
    expect(tags.get('apartments')).toBe(24);
  });

  it('knows a building only near where it was surveyed', () => {
    const square = (x: number, z: number): [number, number][] => [[x - 5, z - 5], [x + 5, z - 5], [x + 5, z + 5], [x - 5, z + 5]];
    expect(surveyedTag(square(-1724, -1132))).toBe('barn');
    expect(surveyedTag(square(-1724, -1140))).toBeNull();
  });
});

describe('tanks', () => {
  it('builds the round water tank with walls up to its rim and a low dome above', () => {
    const tank = map.buildings.find((b) => b.k === 'storage_tank')!;
    const ring = footprint(tank.p);
    expect(outbuildingKind(tank.k, ring, false)).toBe('tank');
    const mesh = buildOutbuilding('tank', { ring, base: -0.6, ground: 0, seed: 1, height: tank.h, tag: tank.k });
    const ys = mesh.positions.filter((_, i) => i % 3 === 1);
    expect(Math.min(...ys)).toBeCloseTo(-0.6);
    expect(Math.max(...ys)).toBeCloseTo(Math.min(tank.h, 7) + 1.6);
    expect(mesh.positions.length / 9).toBe(ring.length * 5);
  });
});
