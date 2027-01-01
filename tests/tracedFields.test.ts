import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AREA, toLocal } from '../src/area';
import type { MapData } from '../src/data';
import { pointInRing } from '../src/houseKit';
import { addTracedFields, TRACED_FIELDS } from '../src/tracedFields';
import { isCropField, ringArea } from '../src/wheatFields';

const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
const ring = (p: readonly number[]) => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]] as [number, number]);
const fields = TRACED_FIELDS.map(({ name, p }) => ({ name, p, ring: ring(p) }));
const fieldAt = (x: number, z: number) => fields.find((f) => pointInRing([x, z], f.ring))?.name;

describe('the wheat fields traced from photos', () => {
  it('are closed outlines on the map, each at least a good-sized plot', () => {
    const { x: west, z: north } = toLocal(AREA.north, AREA.west), { x: east, z: south } = toLocal(AREA.south, AREA.east);
    for (const { name, p } of fields) {
      expect(p.slice(0, 2), name).toEqual(p.slice(-2));
      expect(ringArea([...p]), name).toBeGreaterThan(4000);
      for (const [x, z] of ring(p)) expect(x >= west && x <= east && z >= north && z <= south, `${name} ${x},${z}`).toBe(true);
    }
  });

  it('cover no building', () => {
    const covered = map.buildings.filter((b) => fieldAt(b.p[0], b.p[1])).map((b) => `${fieldAt(b.p[0], b.p[1])} ${b.p[0]},${b.p[1]}`);
    expect(covered).toEqual([]);
  });

  it('keep off the streets', () => {
    const over = map.roads.filter((r) => r.k === 'major' || r.k === 'minor').flatMap((r) => ring(r.p).filter(([x, z]) => fieldAt(x, z)).map(([x, z]) => `${fieldAt(x, z)}: ${r.n} ${x},${z}`));
    expect(over).toEqual([]);
  });

  it('join the map as crop fields', () => {
    const areas: MapData['areas'] = [];
    addTracedFields({ areas });
    expect(areas).toHaveLength(TRACED_FIELDS.length);
    expect(areas.every(isCropField)).toBe(true);
  });
});
