import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapBuilding } from '../src/data';
import { footprint } from '../src/buildings';
import { fillSurveyedTags, surveyedFront, surveyedTag } from '../src/buildingSurvey';
import { frontWall } from '../src/houseKit';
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

describe('surveyed shop fronts', () => {
  it('turns Dollar Tree to its parking lot on the west, not the service road behind it', () => {
    const store = map.buildings.find((b) => surveyedFront(footprint(b.p))?.[0] === -320)!;
    const ring = footprint(store.p);
    const wall = frontWall(ring, surveyedFront(ring), 4.5);
    const [[x0, z0], [x1, z1]] = [ring[wall], ring[(wall + 1) % ring.length]];
    // The front's outside faces west, and it is the store's long side.
    expect(-(z1 - z0) / Math.hypot(x1 - x0, z1 - z0)).toBeLessThan(-0.9);
    expect(Math.hypot(x1 - x0, z1 - z0)).toBeGreaterThan(40);
    expect(surveyedFront([[0, 0], [0, 10], [10, 10], [10, 0]])).toBeNull();
  });

  it('turns each shop checked against the aerials to face the point it was given', () => {
    const turned = map.buildings.filter((b) => surveyedFront(footprint(b.p)));
    // Eleven entries, each finding exactly one building.
    expect(turned).toHaveLength(11);
    expect(new Set(turned.map((b) => surveyedFront(footprint(b.p))!.join())).size).toBe(11);
    for (const b of turned) {
      const ring = footprint(b.p);
      const faces = surveyedFront(ring)!;
      const wall = frontWall(ring, faces, 4.5);
      const [[x0, z0], [x1, z1]] = [ring[wall], ring[(wall + 1) % ring.length]];
      const length = Math.hypot(x1 - x0, z1 - z0);
      const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
      const away = Math.hypot(faces[0] - mx, faces[1] - mz);
      // The front's outside points within about 45 degrees of the point it faces.
      expect((-(z1 - z0) * (faces[0] - mx) + (x1 - x0) * (faces[1] - mz)) / length / away).toBeGreaterThan(0.7);
    }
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
