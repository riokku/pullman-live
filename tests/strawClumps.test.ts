import { describe, expect, it } from 'vitest';
import { strawClumpShape, StrawClumps, strawClumpSpots } from '../src/strawClumps';
import { wildGround } from '../src/wildGround';

const wild = wildGround({ buildings: [], roads: [{ k: 'minor', w: 8, p: [0, -300, 0, 300] }], areas: [] } as never, { minX: -300, minZ: -300, maxX: 300, maxZ: 300 });
const spots = strawClumpSpots(wild, (x) => x / 10);

describe('straw standing on the slopes in winter', () => {
  it('grows only on wild ground, standing on it, the same every time', () => {
    expect(spots.length).toBeGreaterThan(1000);
    for (const { x, y } of spots) { expect(Math.abs(x)).toBeGreaterThan(9); expect(y).toBeCloseTo(x / 10); }
    expect(strawClumpSpots(wild, (x) => x / 10)).toEqual(spots);
  });

  it('is thick in places and thin in others', () => {
    const squares = new Map<string, number>();
    for (const { x, z } of spots) { const key = `${Math.floor(x / 42)}:${Math.floor(z / 42)}`; squares.set(key, (squares.get(key) ?? 0) + 1); }
    const counts = [...squares.values()].sort((a, b) => a - b);
    expect(counts[Math.floor(counts.length * 0.9)]).toBeGreaterThan(counts[Math.floor(counts.length * 0.1)] * 2);
  });

  it('is thinned out for phones', () => {
    expect(strawClumpSpots(wild, () => 0, 0.5).length / spots.length).toBeCloseTo(0.5, 1);
  });

  it('stands in winter and above any snow, and is gone the rest of the year', () => {
    const straw = new StrawClumps(spots), corners = () => straw.mesh.geometry.getAttribute('position').count, whole = strawClumpShape().getAttribute('position').count;
    for (const [season, snow, there] of [['summer', false, false], ['winter', false, true], ['winter', true, true], ['fall', false, false], ['fall', true, true]] as const) {
      straw.setSeason(season, snow);
      expect(corners(), `${season} ${snow}`).toBe(there ? whole : 3);
    }
  });
});
