import { describe, expect, it } from 'vitest';
import type { MapRoad } from '../src/data';
import { bridgeApproaches, embankmentAt, levelBridgeApproaches, nearestOnLine, type Ground } from '../src/bridgeApproaches';
import { stripOnGround } from '../src/ribbons';
import type { Terrain } from '../src/terrain';

/**
 * A creek running north–south: the land is level at 10 m, then the bank drops to 7 m over the last
 * 10 m before the bridge (x = 40 to 50), stays at 7 m under it, and climbs back to 10 m past it (80 to 90).
 * Like the lidar's bare earth, which leaves the fill under a bridge's ends out.
 */
const land = (x: number) => (x < 40 ? 10 : x < 50 ? 10 - (x - 40) * 0.3 : x <= 80 ? 7 : x < 90 ? 7 + (x - 80) * 0.3 : 10);

/** A small height grid (2 m apart), as the map's ground is, read between points like a sheet. */
class Grid implements Ground {
  readonly step = 2;
  private readonly cols = 101;
  private readonly heights: number[] = [];
  constructor() {
    for (let r = 0; r < this.cols; r++) for (let c = 0; c < this.cols; c++) this.heights.push(land(-30 + c * 2));
  }
  private h(c: number, r: number): number { return this.heights[r * this.cols + c]; }
  heightAt(x: number, z: number): number {
    const fx = (x + 30) / 2, fz = (z + 100) / 2;
    const c = Math.floor(fx), r = Math.floor(fz), tx = fx - c, tz = fz - r;
    const top = this.h(c, r) + (this.h(c + 1, r) - this.h(c, r)) * tx;
    const bottom = this.h(c, r + 1) + (this.h(c + 1, r + 1) - this.h(c, r + 1)) * tx;
    return top + (bottom - top) * tz;
  }
  raiseTo(minX: number, minZ: number, maxX: number, maxZ: number, target: (x: number, z: number) => number | null): void {
    for (let r = 0; r < this.cols; r++) {
      for (let c = 0; c < this.cols; c++) {
        const x = -30 + c * 2, z = -100 + r * 2;
        if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
        const y = target(x, z);
        if (y !== null && y > this.h(c, r)) this.heights[r * this.cols + c] = y;
      }
    }
  }
  levelTo(minX: number, minZ: number, maxX: number, maxZ: number, target: (x: number, z: number) => number | null): void {
    for (let r = 0; r < this.cols; r++) {
      for (let c = 0; c < this.cols; c++) {
        const x = -30 + c * 2, z = -100 + r * 2;
        if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
        const y = target(x, z);
        if (y !== null) this.heights[r * this.cols + c] = y;
      }
    }
  }
}

const bridge: MapRoad = { k: 'minor', w: 8, p: [50, 0, 80, 0], b: 1, n: 'Creek Street' };
const west: MapRoad = { k: 'minor', w: 8, p: [0, 0, 50, 0], n: 'Creek Street' };
const east: MapRoad = { k: 'minor', w: 8, p: [130, 0, 80, 0], n: 'Creek Street' };

describe('levelBridgeApproaches', () => {
  it('builds the street back up to its own level at each end of the bridge', () => {
    const ground = new Grid();
    expect(ground.heightAt(50, 0)).toBeCloseTo(7);
    levelBridgeApproaches([west, bridge, east], ground);
    expect(ground.heightAt(50, 0)).toBeCloseTo(10);
    expect(ground.heightAt(80, 0)).toBeCloseTo(10);
    // The whole way onto the bridge is level, with no hollow before it.
    for (let x = 0; x <= 50; x += 1) expect(ground.heightAt(x, 0)).toBeCloseTo(10);
  });

  it('leaves the creek bed under the middle of the bridge, and the land away from the street', () => {
    const ground = new Grid();
    levelBridgeApproaches([west, bridge, east], ground);
    expect(ground.heightAt(65, 0)).toBeCloseTo(7);
    expect(ground.heightAt(48, 40)).toBeCloseTo(land(48));
  });

  it('slopes the embankment down beside the street', () => {
    const ground = new Grid();
    levelBridgeApproaches([west, bridge, east], ground);
    // Level across the street and a shoulder each side, then sloping down 1:1 to the land.
    expect(ground.heightAt(48, 4)).toBeCloseTo(10);
    expect(ground.heightAt(48, 6)).toBeCloseTo(9.5); // half a metre past the shoulder
    expect(ground.heightAt(48, 8)).toBeCloseTo(land(48)); // 2.5 m down, which is below the land there
    expect(ground.heightAt(48, 14)).toBeCloseTo(land(48));
  });

  it("follows the street that joins the bridge, or carries straight on if there's none", () => {
    const [start, end] = bridgeApproaches([bridge, west], land as (x: number, z: number) => number);
    expect(start.line.slice(0, 4)).toEqual([50, 0, 0, 0]);
    expect(end.line).toEqual([80, 0, 104, 0]);
  });

  it('never builds a bridge end up by more than 4 m', () => {
    const cliff = (x: number) => (x < 45 ? 30 : 7);
    const [start] = bridgeApproaches([bridge, west], cliff as (x: number, z: number) => number);
    expect(start.grade.at0).toBe(11);
  });
});

describe('embankmentAt', () => {
  const approach = { line: [0, 0, 20, 0], half: 4, grade: { at0: 10, perMetre: 0.1 } };
  it("keeps the street's grade for 10 m, then blends into the land by 24 m", () => {
    expect(embankmentAt(approach, 0, 5)).toBe(10);
    expect(embankmentAt(approach, 10, 5)).toBeCloseTo(11);
    expect(embankmentAt(approach, 17, 5)).toBeCloseTo((11.7 + 5) / 2);
    expect(embankmentAt(approach, 24, 5)).toBe(5);
  });
});

describe('nearestOnLine', () => {
  it('measures along the line and across it, counting behind the start as negative', () => {
    const line = [0, 0, 10, 0, 10, 10];
    expect(nearestOnLine(line, 5, 2)).toEqual({ along: 5, across: 2 });
    expect(nearestOnLine(line, 12, 15)).toEqual({ along: 20, across: Math.hypot(2, 5) });
    expect(nearestOnLine(line, -3, 1)).toEqual({ along: -3, across: 1 });
  });
});

describe('stripOnGround', () => {
  /** A ridge running north–south, peaking at x = 5.3: between the strip's points, which are 2 m apart. */
  const ridge = { step: 4, heightAt: (x: number) => 10 - Math.abs(x - 5.3) * 0.5 } as unknown as Terrain;

  it('lifts the strip clear where a fold in the ground falls between its points', () => {
    const strip = stripOnGround(ridge, [0, 0, 2, 0, 4, 0, 6, 0, 8, 0, 10, 0, 12, 0], 3);
    const at = (column: number) => strip.ys[column * strip.rows];
    // Over the crest, between the points either side, the strip is at the ground or within a few
    // centimetres of it (well inside the 25 cm a road floats above the ground). Before, it cut 44 cm under.
    expect(at(2) + (at(3) - at(2)) * 0.65).toBeGreaterThan(10 - 0.05);
    // Away from the crest, it lies on the ground as before.
    expect(at(0)).toBeCloseTo(ridge.heightAt(0, 0));
    expect(at(6)).toBeCloseTo(ridge.heightAt(12, 0));
  });

  it('adds rows across a strip wider than the ground squares', () => {
    expect(stripOnGround(ridge, [0, 0, 2, 0], 3).rows).toBe(2);
    expect(stripOnGround(ridge, [0, 0, 2, 0], 13.6).rows).toBe(5);
  });
});

describe('land beside a bridge that stands higher than its deck', () => {
  it('is cut down to the deck where the deck is, and left alone further off', () => {
    const ground = new Grid();
    // A mound over the bridge's east end, higher on the north side.
    ground.levelTo(70, -20, 90, 20, (_, z) => (z < 0 ? 11.5 : 10.5));
    levelBridgeApproaches([bridge, west, east], ground);
    const h0 = ground.heightAt(50, 0), h1 = ground.heightAt(80, 0);
    for (let x = 50; x <= 80; x += 0.5) {
      const deck = h0 + ((h1 - h0) * (x - 50)) / 30;
      // The street's surface is 0.29 m over that line.
      for (let z = -4; z <= 4; z += 0.5) expect(ground.heightAt(x, z)).toBeLessThan(deck + 0.25);
    }
    expect(ground.heightAt(76, -12)).toBeCloseTo(11.5);
  });
});
