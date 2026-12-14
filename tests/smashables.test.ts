import { describe, expect, it } from 'vitest';
import type { MapRoad } from '../src/data';
import {
  canKnockOver, FENCE_BREAK_SPEED, LITTER_BIN_BREAK_SPEED, meet, PANEL_LENGTH, placeFences, placeStreetProps, pointAlong, PROPS, SmashGrid, TREE_BREAK_SPEED,
  treeSmashable, type Smashable,
} from '../src/drive/smashables';

const tree = (height: number, conifer = false) => ({ x: 0, z: 0, y: 0, height, radius: 3, conifer, shade: 0.5 });

describe('which trees can be knocked over', () => {
  it('knocks over small trees but not big ones', () => {
    expect(canKnockOver(tree(8))).toBe(true);
    expect(canKnockOver(tree(13))).toBe(false);
    expect(canKnockOver(tree(11, true))).toBe(true);
    expect(canKnockOver(tree(18, true))).toBe(false);
  });

  it('marks big trees, which only the tractor can knock over', () => {
    expect(treeSmashable(tree(8)).breakAt).toBe(TREE_BREAK_SPEED);
    expect(treeSmashable(tree(8)).big).toBeUndefined();
    expect(treeSmashable(tree(14)).big).toBe(true);
    expect(meet(0, 0, 1, 40, treeSmashable(tree(14)))).not.toBe('smash');
  });
});

describe('meeting a thing', () => {
  const small = (): Smashable => ({ x: 0, z: 0, r: 0.5, breakAt: TREE_BREAK_SPEED, keep: 0.7, standing: true });

  it('ignores things the car is not touching', () => {
    expect(meet(5, 0, 1.15, 20, small())).toBeNull();
  });

  it('knocks a small tree over when driven into fast, even in reverse', () => {
    expect(meet(1.4, 0, 1.15, 10, small())).toBe('smash');
    expect(meet(1.4, 0, 1.15, -6, small())).toBe('smash');
  });

  it('bumps off a small tree at a crawl, pushing the car away from it', () => {
    const met = meet(1.4, 0, 1.15, 2, small());
    expect(met).not.toBe('smash');
    expect(met).toMatchObject({ nx: 1, nz: 0 });
  });

  it('always bumps off a big tree', () => {
    expect(meet(1.4, 0, 1.15, 24, treeSmashable(tree(15)))).toMatchObject({ nx: 1 });
  });

  it('passes through something already knocked over', () => {
    expect(meet(0.5, 0, 1.15, 2, { ...small(), standing: false })).toBeNull();
  });

  it('knocks fences over at almost any speed', () => {
    const fence: Smashable = { x: 0, z: 0, r: 1, breakAt: FENCE_BREAK_SPEED, keep: 0.9, standing: true };
    expect(meet(1.5, 0, 1.15, 1, fence)).toBe('smash');
  });

  it("bumps off a downtown litter bin at a crawl, and tips it over when going faster", () => {
    const { r, keep, breakAt } = PROPS.litterBin;
    expect(breakAt).toBe(LITTER_BIN_BREAK_SPEED);
    const bin = (): Smashable => ({ x: 0, z: 0, r, breakAt: breakAt!, keep, standing: true });
    expect(meet(1.3, 0, 1.15, 2, bin())).toMatchObject({ nx: 1, nz: 0 });
    expect(meet(1.3, 0, 1.15, 5, bin())).toBe('smash');
    expect(meet(1.3, 0, 1.15, -5, bin())).toBe('smash');
  });
});

describe('the grid of things', () => {
  it('finds things nearby and not far away', () => {
    const grid = new SmashGrid<Smashable & { name: string }>();
    const at = (x: number, z: number, name: string) => grid.add({ x, z, r: 1, breakAt: 1, keep: 1, standing: true, name });
    at(3, 4, 'close');
    at(-10, 12, 'next square');
    at(200, 0, 'far');
    const names = [...grid.near(0, 0)].map((t) => t.name);
    expect(names).toContain('close');
    expect(names).toContain('next square');
    expect(names).not.toContain('far');
  });
});

describe('garden fences', () => {
  // A residential street running east along z = 0, 8 m wide, 400 m long.
  const street: MapRoad = { k: 'minor', w: 8, p: [0, 0, 400, 0] };
  const everywhere = () => true;

  it('puts fences beside residential streets in front of homes, off the road', () => {
    const fences = placeFences([street], everywhere, everywhere);
    expect(fences.length).toBeGreaterThan(10);
    for (const f of fences) {
      expect(Math.abs(f.z)).toBeCloseTo(4 + 2.4);
      // Running along the street.
      expect(Math.sin(f.heading)).toBeCloseTo(1);
    }
    // Both sides of the street.
    expect(fences.some((f) => f.z > 0)).toBe(true);
    expect(fences.some((f) => f.z < 0)).toBe(true);
  });

  it('fences only some stretches, with gaps for driveways', () => {
    const fences = placeFences([street], everywhere, everywhere);
    const allPanels = 2 * Math.floor(400 / PANEL_LENGTH);
    expect(fences.length).toBeLessThan(allPanels * 0.7);
    const along = fences.filter((f) => f.z > 0).map((f) => f.x).sort((a, b) => a - b);
    const gaps = along.slice(1).filter((x, i) => x - along[i] > PANEL_LENGTH + 0.01);
    expect(gaps.length).toBeGreaterThan(0);
  });

  it('places the same fences every time', () => {
    expect(placeFences([street], everywhere, everywhere)).toEqual(placeFences([street], everywhere, everywhere));
  });

  it('skips spots where a fence does not fit or there is no home behind it', () => {
    expect(placeFences([street], () => false, everywhere)).toEqual([]);
    expect(placeFences([street], everywhere, () => false)).toEqual([]);
    // Only homes on the south side (+z).
    const south = placeFences([street], everywhere, (_x, _z, _nx, nz) => nz > 0);
    expect(south.length).toBeGreaterThan(0);
    expect(south.every((f) => f.z > 0)).toBe(true);
  });

  it('leaves main roads, service lanes and footpaths alone', () => {
    for (const k of ['major', 'service', 'path'] as const) {
      expect(placeFences([{ ...street, k }], everywhere, everywhere)).toEqual([]);
    }
  });
});

describe('street things', () => {
  const everywhere = () => true;
  // A named residential street east along z = 0, meeting a cross street at each end, and a car park lane.
  const street: MapRoad = { k: 'minor', w: 8, n: 'Maple St', p: [0, 0, 200, 0, 400, 0] };
  const crossWest: MapRoad = { k: 'minor', w: 8, n: 'Oak St', p: [0, -100, 0, 0, 0, 100] };
  const crossEast: MapRoad = { k: 'minor', w: 8, p: [400, -100, 400, 0, 400, 100] };
  const lane: MapRoad = { k: 'service', w: 5, p: [0, 500, 2000, 500] };
  const all = () => placeStreetProps([street, crossWest, crossEast, lane], everywhere, everywhere);
  // Just the ones along Maple St, not the cross streets.
  const ofKind = (kind: string) => all().filter((p) => p.kind === kind && Math.abs(p.z) < 15 && p.x > 10 && p.x < 390);

  it('includes the garden fences', () => {
    expect(all().filter((p) => p.kind === 'fence').length).toBeGreaterThan(0);
  });

  it('puts mailboxes and bins at the kerb in front of homes, facing the road', () => {
    for (const kind of ['mailbox', 'bin']) {
      const things = ofKind(kind);
      expect(things.length).toBeGreaterThan(0);
      for (const t of things) {
        expect(Math.abs(t.z)).toBeCloseTo(4 + 1.9);
        // Facing the road: towards z = 0.
        expect(Math.sign(Math.cos(t.heading))).toBe(-Math.sign(t.z));
      }
    }
  });

  it('puts bins out in pairs: one rubbish bin and one recycling or garden bin', () => {
    const bins = ofKind('bin');
    expect(bins.length % 2).toBe(0);
    expect(bins.filter((b) => b.shade === 0).length).toBe(bins.length / 2);
  });

  it('leaves mailboxes and bins away where there are no homes', () => {
    const none = placeStreetProps([street], everywhere, () => false);
    expect(none.filter((p) => p.kind === 'mailbox' || p.kind === 'bin')).toEqual([]);
  });

  it('puts a street sign near junctions of named streets, beside the road', () => {
    const signs = all().filter((p) => p.kind === 'sign');
    expect(signs.length).toBeGreaterThan(0);
    // Maple St meets a cross street at both ends: a sign near each.
    expect(signs.some((s) => Math.hypot(s.x - 6, s.z) < 8)).toBe(true);
    expect(signs.some((s) => Math.hypot(s.x - 394, s.z) < 8)).toBe(true);
    // Never on the road, and none in the middle of the street.
    for (const s of signs) {
      expect(Math.abs(s.z) > 4 || Math.abs(s.x) > 4 || Math.abs(s.x - 400) > 4).toBe(true);
    }
    expect(signs.some((s) => s.x > 50 && s.x < 350 && Math.abs(s.z) < 10)).toBe(false);
  });

  it('keeps street signs apart', () => {
    const signs = all().filter((p) => p.kind === 'sign');
    for (const a of signs) for (const b of signs) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(14);
  });

  it('lines a few service lanes with rows of four cones', () => {
    const cones = all().filter((p) => p.kind === 'cone');
    expect(cones.length).toBeGreaterThan(0);
    expect(cones.length % 4).toBe(0);
    for (const c of cones) expect(Math.abs(Math.abs(c.z - 500) - (2.5 + 1.8))).toBeLessThan(0.01);
  });

  it('places the same things every time, and only where they fit', () => {
    expect(all()).toEqual(all());
    expect(placeStreetProps([street, crossWest, crossEast, lane], () => false, everywhere)).toEqual([]);
  });

  it('has rules for every kind of street thing', () => {
    for (const kind of ['fence', 'mailbox', 'bin', 'sign', 'cone', 'litterBin'] as const) {
      expect(PROPS[kind].keep).toBeGreaterThan(0.8);
      expect(PROPS[kind].keep).toBeLessThanOrEqual(1);
    }
  });
});

describe('a point along a street', () => {
  it('walks along the line, around corners', () => {
    const p = [0, 0, 10, 0, 10, 10];
    expect(pointAlong(p, 5)).toEqual({ x: 5, z: 0, fx: 1, fz: 0 });
    expect(pointAlong(p, 15)).toEqual({ x: 10, z: 5, fx: 0, fz: 1 });
    expect(pointAlong(p, 25)).toBeNull();
    expect(pointAlong(p, -1)).toBeNull();
  });
});
