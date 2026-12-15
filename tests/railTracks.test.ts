import { describe, expect, it } from 'vitest';
import type { MapData, MapRoad } from '../src/data';
import { railGeometry, trackBedGeometry, trackLines } from '../src/railTracks';
import { StreetFinder } from '../src/roadMarkings';
import { roadLift } from '../src/roads';
import type { Terrain } from '../src/terrain';

/** Level ground at 100 m, its grid 8 m apart, 1 km across. */
const ground = { heightAt: () => 100, step: 8, minX: -500, maxX: 500, minZ: -500, maxZ: 500 } as unknown as Terrain;
const rails: MapData['rails'] = [{ p: [0, -200, 0, 200], d: 1 }];

describe('trackLines', () => {
  it('keeps track within reach of the map and cuts off the stretch far beyond it', () => {
    const lines = trackLines({ rails: [{ p: [0, 0, 0, 700, 0, 2000, 0, 3000] }] }, ground);
    expect(lines).toHaveLength(1);
    // 700 m is within 300 m of the edge (500 m); 2000 m and 3000 m are not.
    expect(lines[0].p).toEqual([0, 0, 0, 700]);
    expect(lines[0].disused).toBe(false);
  });

  it('marks a disused line, for its weeds', () => {
    expect(trackLines({ rails }, ground)[0].disused).toBe(true);
  });
});

describe('trackBedGeometry', () => {
  it('lays a bed about 3 m wide just above the ground, weedy where the line is disused', () => {
    const bed = trackBedGeometry(trackLines({ rails }, ground), ground);
    const position = bed.getAttribute('position');
    let minX = Infinity, maxX = -Infinity;
    for (let i = 0; i < position.count; i++) {
      minX = Math.min(minX, position.getX(i));
      maxX = Math.max(maxX, position.getX(i));
      expect(position.getY(i)).toBeGreaterThan(100);
      expect(position.getY(i)).toBeLessThan(100.1);
    }
    expect(maxX - minX).toBeCloseTo(3.2);
    expect(bed.getAttribute('trackWeeds').getX(0)).toBe(1);
  });
});

describe('railGeometry', () => {
  it('lays two rails a standard gauge apart on the bed', () => {
    const geometry = railGeometry(trackLines({ rails }, ground), ground, new StreetFinder([]));
    const position = geometry.getAttribute('position');
    const xs = new Set<number>();
    let top = -Infinity;
    for (let i = 0; i < position.count; i++) {
      xs.add(Math.round(Math.abs(position.getX(i)) * 1000) / 1000);
      top = Math.max(top, position.getY(i));
    }
    // Each rail's two sides: 0.7175 ± 0.035 m from the middle (to the millimetre).
    expect([...xs].sort()).toEqual([0.683, 0.752]);
    expect(top).toBeCloseTo(100.18, 2);
  });

  it('brings the rails up to the top of the asphalt where the track crosses a street', () => {
    const street = { k: 'minor', w: 8, p: [-50, 0, 50, 0], n: 'Test Street' } as MapRoad;
    const geometry = railGeometry(trackLines({ rails }, ground), ground, new StreetFinder([street]));
    const position = geometry.getAttribute('position');
    let topOnStreet = -Infinity;
    for (let i = 0; i < position.count; i++) if (Math.abs(position.getZ(i)) < 2) topOnStreet = Math.max(topOnStreet, position.getY(i));
    expect(topOnStreet).toBeGreaterThan(100 + roadLift('minor'));
    expect(topOnStreet).toBeLessThan(100 + roadLift('minor') + 0.1);
  });
});
