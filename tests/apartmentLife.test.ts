import { describe, expect, it } from 'vitest';
import { apartmentSpots } from '../src/apartmentLife';
import { YARD_THINGS } from '../src/yardOrnaments';

// Forty long apartment buildings in rows, each 30 m by 14 m, with a lane past the end of each row.
const outlines = Array.from({ length: 40 }, (_, i) => {
  const x = (i % 8) * 60, z = Math.floor(i / 8) * 50;
  return i % 2 ? [x, z, x + 30, z, x + 30, z + 14, x, z + 14, x, z] : [x, z, x, z + 14, x + 30, z + 14, x + 30, z, x, z];
});
const inside = (x: number, z: number) => outlines.some((p) => x > Math.min(p[0], p[4]) && x < Math.max(p[0], p[4]) && z > Math.min(p[1], p[5]) && z < Math.max(p[1], p[5]));
const lane = (_: number, z: number) => ((z % 50) + 50) % 50 > 30 && ((z % 50) + 50) % 50 < 36;
const open = (x: number, z: number) => !inside(x, z) && !lane(x, z);
const spots = apartmentSpots(outlines, open, lane);

describe('what is round the apartments', () => {
  it('puts out some of everything, the same every time', () => {
    for (const kind of ['dumpster', 'mailboxes', 'bikerack', 'dogbags', 'couch', 'cornhole', 'hammock', 'volleyball', 'snowman'] as const) expect(spots.some((s) => s.kind === kind), kind).toBe(true);
    expect(apartmentSpots(outlines, open, lane)).toEqual(spots);
  });

  it('stands everything on open ground, outside the walls and apart', () => {
    const out = spots.filter((s) => s.kind !== 'snowman');
    for (const s of out) expect(open(s.x, s.z)).toBe(true);
    out.forEach((a, i) => out.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(YARD_THINGS[a.kind].room + YARD_THINGS[b.kind].room)));
  });

  it('opens every dumpster towards a lane the truck can use, and shares them out', () => {
    const dumpsters = spots.filter((s) => s.kind === 'dumpster');
    for (const d of dumpsters) expect(Array.from({ length: 8 }, (_, m) => m).some((m) => lane(d.x + Math.sin(d.heading) * m, d.z + Math.cos(d.heading) * m))).toBe(true);
    dumpsters.forEach((a, i) => dumpsters.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(45)));
  });

  it('swaps some of it for snowmen in the snow', () => {
    for (const s of spots.filter((each) => each.kind === 'snowman')) expect(spots.some((o) => o !== s && o.x === s.x && o.z === s.z && (o.kind === 'snowman' || !YARD_THINGS[o.kind].out.includes('snow')))).toBe(true);
  });
});
