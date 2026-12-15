import { describe, expect, it } from 'vitest';
import { CURB_WIDTH, type StreetSides } from '../src/curbs';
import type { MapRoad } from '../src/data';
import { BEHIND_CURB_WIDTH } from '../src/neighbourhoodSidewalks';
import { clearOfWays, LOWEST, retainingWallGeometry, retainingWallRuns, TALLEST, WALL_THICKNESS, wallCircles } from '../src/retainingWalls';

// A street running east along z = 1000 (well clear of downtown), 8 m wide, with sidewalks both sides.
const Z = 1000;
const street = { roads: [{ k: 'minor', w: 8, p: [-60, Z, 60, Z] } as MapRoad] };
const both: StreetSides[] = [{ left: 'y', right: 'y' }];
const back = 4 + CURB_WIDTH + BEHIND_CURB_WIDTH;
/** Ground that's level to the back of the south sidewalk (+z), then climbs `slope` metres per metre. */
const bank = (slope: number) => ({ heightAt: (_x: number, z: number) => Math.max(0, z - Z - back) * slope });

describe('retainingWallRuns', () => {
  it('builds no walls on level ground', () => {
    expect(retainingWallRuns(street, both, { heightAt: () => 0 })).toEqual([]);
  });

  it('builds no walls where the bank is gentle', () => {
    expect(retainingWallRuns(street, both, bank(0.2))).toEqual([]);
  });

  it('runs a wall along the back of the sidewalk where the ground climbs steeply behind it', () => {
    const runs = retainingWallRuns(street, both, bank(0.6));
    expect(runs.length).toBe(1);
    const run = runs[0];
    expect((run.length - 1) * 1.5).toBeGreaterThan(100);
    for (const p of run) {
      // On the climbing (south) side, just behind the sidewalk, facing the street.
      expect(p.z - Z).toBeCloseTo(back + WALL_THICKNESS / 2, 1);
      expect(p.nz).toBeCloseTo(1);
      const height = p.top - p.base - 0.15;
      expect(height).toBeGreaterThanOrEqual(LOWEST - 1e-6);
      expect(height).toBeLessThanOrEqual(TALLEST + 1e-6);
      // Its top holds the bank: a little above the ground just behind it.
      expect(p.top).toBeGreaterThan(bank(0.6).heightAt(p.x, p.z + 1));
    }
  });

  it('is taller where the bank is steeper', () => {
    const height = (slope: number) => { const p = retainingWallRuns(street, both, bank(slope))[0][10]; return p.top - p.base; };
    expect(height(1.2)).toBeGreaterThan(height(0.6));
  });

  it('breaks for a driveway', () => {
    const clear = clearOfWays([{ x0: 0, z0: Z + 20, x1: 0, z1: Z + 4, width: 3 }]);
    const runs = retainingWallRuns(street, both, bank(0.6), clear);
    expect(runs.length).toBe(2);
    for (const p of runs.flat()) expect(Math.abs(p.x)).toBeGreaterThan(1.5);
  });

  it('leaves out a steep patch too short for a wall', () => {
    const patch = { heightAt: (x: number, z: number) => (Math.abs(x) < 2 ? bank(0.6).heightAt(x, z) : 0) };
    expect(retainingWallRuns(street, both, patch)).toEqual([]);
  });

  it('stops short of a side street', () => {
    const roads = [...street.roads, { k: 'minor', w: 8, p: [0, Z, 0, Z + 80] } as MapRoad];
    const runs = retainingWallRuns({ roads }, [...both, null], bank(0.6));
    for (const p of runs.flat()) expect(Math.abs(p.x)).toBeGreaterThan(back);
    expect(runs.length).toBe(2);
  });
});

describe('retainingWallGeometry', () => {
  it('builds stone and caps between the foot and the top', () => {
    const runs = retainingWallRuns(street, both, bank(0.6));
    const { stone, caps } = retainingWallGeometry(runs);
    expect(stone.getAttribute('position').count).toBeGreaterThan(0);
    expect(caps.getAttribute('position').count).toBeGreaterThan(0);
    stone.computeBoundingBox();
    expect(stone.boundingBox!.min.y).toBeLessThan(0);
    expect(stone.boundingBox!.max.y).toBeGreaterThan(LOWEST);
    expect(wallCircles(runs).length).toBe(runs[0].length);
  });
});
