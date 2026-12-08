import { describe, expect, it } from 'vitest';
// @ts-expect-error: plain JavaScript build tool, no type declarations
import { describeChanges, sameTransit } from '../tools/data-report.mjs';

const map = (places: { n: string; h?: string }[], buildings = 2) => ({
  attribution: 'OSM', roads: [1, 2], buildings: Array(buildings).fill(0), areas: [1], waterways: [], rails: [], places,
});
const transit = (fetched: string, stops = ['A St', 'B St'], version = 'Fall') => ({
  version, fetched, routes: [{ name: 'Blue' }], stops: stops.map((name) => ({ name })), trips: [1, 2, 3],
});

describe('weekly data report', () => {
  it('ignores a new download date on its own', () => {
    expect(sameTransit(transit('2026-12-01'), transit('2026-12-08'))).toBe(true);
    const lines = describeChanges(
      { map: map([{ n: 'Cafe' }]), transit: transit('2026-12-01') },
      { map: map([{ n: 'Cafe' }]), transit: transit('2026-12-08') },
    );
    expect(lines).toEqual([]);
  });

  it('lists new places, changed hours and building counts', () => {
    const text = describeChanges(
      { map: map([{ n: 'Cafe', h: 'Mo-Fr 08:00-17:00' }, { n: 'Old Shop' }]), transit: transit('x') },
      { map: map([{ n: 'Cafe', h: 'Mo-Su 08:00-17:00' }, { n: 'New Bakery' }], 3), transit: transit('x') },
    ).join('\n');
    expect(text).toContain('Buildings: 2 → 3 (+1)');
    expect(text).toContain('New places: New Bakery');
    expect(text).toContain('Places gone: Old Shop');
    expect(text).toContain('Opening hours changed: Cafe');
    expect(text).not.toContain('Bus timetable');
  });

  it('describes a new timetable', () => {
    const text = describeChanges(
      { map: map([]), transit: transit('a', ['A St', 'B St'], 'Fall') },
      { map: map([]), transit: transit('b', ['A St', 'C St'], 'Spring') },
    ).join('\n');
    expect(text).toContain('Timetable: "Fall" → "Spring"');
    expect(text).toContain('New stops: C St');
    expect(text).toContain('Stops gone: B St');
  });
});
