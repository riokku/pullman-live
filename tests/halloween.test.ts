import { describe, expect, it } from 'vitest';
import { blocks, COSTUMES, decorations, halloweenEvening, halloweenOn, halloweenPreview, TREATS, trickOrTreaters } from '../src/halloween';

// A street of 60 houses through the trick-or-treaters' neighbourhood, thirty a side.
const doors = Array.from({ length: 60 }, (_, i) => ({ x: TREATS.x - 87 + Math.floor(i / 2) * 6, z: TREATS.z + (i % 2 ? 16 : -16), nx: 0, nz: i % 2 ? -1 : 1 }));
const street = { k: 'minor', w: 8, p: [TREATS.x - 90, TREATS.z, TREATS.x + 90, TREATS.z] };
const always = () => true;

describe('when Halloween is', () => {
  it('puts decorations up for the second half of October, and the children out on the 31st from five to nine', () => {
    expect(halloweenOn(new Date('2026-10-14T20:00:00Z'))).toEqual({ decorated: false, night: false });
    expect(halloweenOn(new Date('2026-10-15T20:00:00Z'))).toEqual({ decorated: true, night: false });
    expect(halloweenOn(new Date('2026-10-31T23:30:00Z')).night).toBe(false);
    expect(halloweenOn(new Date('2026-11-01T00:30:00Z')).night).toBe(true);
    expect(halloweenOn(new Date('2026-11-01T04:30:00Z'))).toEqual({ decorated: true, night: false });
    expect(halloweenOn(new Date('2026-11-01T08:00:00Z')).decorated).toBe(false);
  });

  it('shows the button a time when the children are out, and takes a preview from the address', () => {
    for (const year of [2026, 2027, 2030]) expect(halloweenOn(halloweenEvening(new Date(Date.UTC(year, 5, 1)))).night).toBe(true);
    expect(halloweenPreview('?halloween=night')?.night).toBe(true);
    expect(halloweenPreview('?halloween=decorated')).toEqual({ decorated: true, night: false });
    expect(halloweenPreview('?halloween=off')?.decorated).toBe(false);
    expect(halloweenPreview('')).toBeUndefined();
  });
});

describe('the decorations', () => {
  it('puts pumpkins at over half the doors, the same every year, and only on open ground', () => {
    const all = decorations(doors, always), home = doors.filter((d) => all.some((a) => (a.kind === 'pumpkin' || a.kind === 'grin') && Math.hypot(a.x - d.x, a.z - d.z) < 2.6));
    expect(home.length).toBeGreaterThan(30);
    expect(home.length).toBeLessThan(60);
    expect(decorations(doors, always)).toEqual(all);
    expect(decorations(doors, () => false)).toEqual([]);
  });
});

describe('the trick-or-treaters', () => {
  const out = trickOrTreaters(doors, blocks([street]), always, false);

  it('has children in every costume, each with a bucket, and grown-ups in none', () => {
    for (const costume of COSTUMES) expect(out.some((v) => v.worn === costume), costume).toBe(true);
    for (const v of out) expect(!!v.worn).toBe(!v.grownUp);
    for (const v of out.filter((each) => each.worn)) expect(v.held).toBe('bucket');
  });

  it('has somebody at the door for everyone asking, facing them', () => {
    for (const v of out.filter((each) => each.act === 'serve')) {
      const child = out.find((c) => c.worn && c.act !== 'stroll' && Math.hypot(c.x - v.x, c.z - v.z) < 3)!;
      expect(Math.cos(Math.atan2(child.x - v.x, child.z - v.z) - v.face)).toBeGreaterThan(0.8);
    }
  });

  it('keeps families on the sidewalks, off the street, and together', () => {
    const walking = out.filter((v) => v.act === 'stroll');
    expect(walking.length).toBeGreaterThan(0);
    for (const v of walking) expect(Math.abs(v.z - TREATS.z)).toBeGreaterThan(street.w / 2);
    for (const grown of walking.filter((v) => v.grownUp)) expect(walking.filter((v) => v.beat === grown.beat && Math.hypot(v.x - grown.x, v.z - grown.z) < 3).length).toBeGreaterThanOrEqual(2);
  });

  it('sends out fewer on phones', () => {
    expect(trickOrTreaters(doors, blocks([street]), always, true).length).toBeLessThan(out.length * 0.7);
  });
});
