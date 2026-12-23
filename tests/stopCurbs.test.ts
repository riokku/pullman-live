import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData, MapRoad, TransitData } from '../src/data';
import { stretchGrid } from '../src/lines';
import { insideRing } from '../src/parkingLots';
import { nearestEdge, stopsBehindCurbs } from '../src/transit/stopCurbs';

const read = <T>(name: string): T => JSON.parse(readFileSync(`public/data/${name}.json`, 'utf8')) as T;
// A street 9 m wide running north, with buses going north along it.
const street: MapRoad = { k: 'minor', w: 9, p: [0, 0, 0, -1000] };
const town = (...at: [number, number][]) => ({
  stops: at.map(([x, z], i) => ({ id: `${i}`, name: `${i}`, x, z })),
  shapes: { s: { p: [0, 0, 0, -1000], d: [0, 1000] } },
  trips: [{ id: 't', route: 'r', service: 'x', shape: 's', headsign: '', block: '', times: at.map(([, z], i) => [i, 0, -z, 1]) as [number, number, number, number][] }],
});

describe('bus stop signs behind the curb', () => {
  it('moves a sign on the edge straight back, on its own side', () => {
    const data = town([4.6, -100], [-4.6, -200]);
    expect(stopsBehindCurbs(data, [street])).toBe(2);
    expect(data.stops.map(({ x, z }) => [x, z])).toEqual([[5.4, -100], [-5.4, -200]]);
  });

  it('puts a sign out in the traffic on the side of the bus doors', () => {
    const data = town([-1, -100]);
    stopsBehindCurbs(data, [street]);
    expect(data.stops[0]).toMatchObject({ x: 5.4, z: -100 });
  });

  it('leaves a sign that already stands clear where it is', () => {
    const data = town([5.2, -100], [30, -300]);
    expect(stopsBehindCurbs(data, [street])).toBe(0);
  });

  it('leaves no sign in a street anywhere in Pullman, moves none far and puts none in a building', () => {
    const map = read<MapData>('map'), data = read<TransitData>('transit'), before = data.stops.map(({ x, z }) => ({ x, z }));
    const moved = stopsBehindCurbs(data, map.roads);
    expect(moved).toBeGreaterThan(20);
    const streets = stretchGrid(map.roads.filter((r) => r.k !== 'path').map((r, owner) => ({ p: r.p, half: r.w / 2 + 0.9, owner })));
    expect(data.stops.filter(({ x, z }) => (nearestEdge(streets, x, z)?.past ?? 1) < 0.4).map((s) => s.name)).toEqual([]);
    expect(Math.max(...data.stops.map(({ x, z }, i) => Math.hypot(x - before[i].x, z - before[i].z)))).toBeLessThan(10);
    expect(data.stops.filter(({ x, z }) => map.buildings.some((b) => insideRing(x, z, b.p))).map((s) => s.name)).toEqual([]);
  });
});
