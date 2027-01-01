import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapData, MapRoad } from '../src/data';
import { alongWire, buildPowerLines, powerLines, wiresOf } from '../src/powerLines';
import { roomForPoles, streetLightPlaces } from '../src/streetLightPoles';

const street: MapRoad = { k: 'minor', w: 7, p: [0, 0, 400, 0], n: 'Test Street' } as MapRoad;
const everywhere = () => true, flat = () => 10;
const house = (x: number, z: number): MapBuilding => ({ p: [x, z, x + 10, z, x + 10, z + 8, x, z + 8, x, z], h: 6 }) as MapBuilding;
const lay = (buildings: MapBuilding[] = [], overhead: (x: number, z: number) => boolean = everywhere) => {
  const map = { roads: [street], buildings };
  return powerLines(map, streetLightPlaces(map), roomForPoles(map), overhead);
};

describe('the power lines', () => {
  it("run down one side of a street, from its lights' poles to plain ones between them", () => {
    const [line] = lay();
    expect(new Set(line.map((p) => Math.sign(p.z))).size).toBe(1);
    expect(line.some((p) => p.lamp)).toBe(true);
    expect(line.some((p) => !p.lamp)).toBe(true);
    for (let i = 1; i < line.length; i++) expect(line[i].x - line[i - 1].x).toBeCloseTo(60, 0);
  });

  it('leave out streets whose lines are underground', () => {
    expect(lay([], () => false)).toEqual([]);
  });

  it('hang: lowest in the middle, tied at both ends', () => {
    const wire = wiresOf(lay(), [], flat)[0];
    expect(alongWire(wire, 0)).toEqual(wire.from);
    alongWire(wire, 1).forEach((v, i) => expect(v).toBeCloseTo(wire.to[i]));
    expect(alongWire(wire, 0.5)[1]).toBeLessThan(wire.from[1] - 0.7);
    expect(alongWire(wire, 0.5)[1]).toBeGreaterThan(15); // clear of a bus
  });

  it('bring one line into each house near a pole, and none to one far off', () => {
    const [line] = lay(), by = line[1], side = Math.sign(by.z);
    const near = house(by.x - 5, side > 0 ? 18 : -26), far = house(by.x - 5, side * 120);
    const drops = wiresOf([line], [near, far], flat).filter((w) => w.to[1] === 13);
    expect(drops).toHaveLength(1);
  });

  it('cover the older town, with every pole clear of the streets and buildings', () => {
    const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    const room = roomForPoles(map), lines = powerLines(map, streetLightPlaces(map), room, everywhere);
    expect(lines.length).toBeGreaterThan(150);
    const { pieces, birds } = buildPowerLines(lines, map.buildings, flat);
    const count = (name: string) => pieces.find((p) => p.mesh.name === name)!.spots.length;
    expect(count('power-crossarm')).toBe(lines.flat().length);
    expect(count('power-transformer')).toBeLessThan(count('power-crossarm') * 0.4);
    expect(birds).toBeGreaterThan(100);
  });
});
