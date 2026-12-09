import { describe, expect, it } from 'vitest';
import type { MapRoad } from '../src/data';
import {
  canKnockOver, FENCE_BREAK_SPEED, meet, PANEL_LENGTH, placeFences, SmashGrid, TREE_BREAK_SPEED, treeSmashable, type Smashable,
} from '../src/drive/smashables';

const tree = (height: number, conifer = false) => ({ x: 0, z: 0, y: 0, height, radius: 3, conifer, shade: 0.5 });

describe('which trees can be knocked over', () => {
  it('knocks over small trees but not big ones', () => {
    expect(canKnockOver(tree(8))).toBe(true);
    expect(canKnockOver(tree(13))).toBe(false);
    expect(canKnockOver(tree(11, true))).toBe(true);
    expect(canKnockOver(tree(18, true))).toBe(false);
  });

  it('makes big trees impossible to break', () => {
    expect(treeSmashable(tree(8)).breakAt).toBe(TREE_BREAK_SPEED);
    expect(treeSmashable(tree(14)).breakAt).toBe(Infinity);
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
