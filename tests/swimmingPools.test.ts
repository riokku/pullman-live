import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import {
  COPING,
  DECK,
  LAP_POOL,
  OPEN_SEASON,
  POOL_COVERED,
  copingGeometry,
  deckRing,
  isLapPool,
  poolShaderCode,
  poolTest,
  poolsOf,
  setPoolSeason,
  waterGeometry,
} from '../src/swimmingPools';
import { withRealPools } from '../src/realYards';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as MapData;

/** A 20 m × 10 m pool lying east–west, centred at (100, 50), on ground sloping up 0.1 m per metre to the east. */
const ring = [90, 45, 110, 45, 110, 55, 90, 55, 90, 45];
const slope = (x: number) => 300 + (x - 100) * 0.1;
const [pool] = poolsOf({ pools: [{ p: ring, l: 1 }] }, (x) => slope(x));

describe('the pools from the map', () => {
  it('reads all seven of Pullman\'s outdoor pools, with the two at the park for laps', () => {
    expect(map.pools).toHaveLength(7);
    expect(map.pools!.filter((p) => p.l === 1)).toHaveLength(2);
  });

  it('finds each pool\'s rectangle: where it lies, which way and how big', () => {
    expect(pool.x).toBeCloseTo(100, 5);
    expect(pool.z).toBeCloseTo(50, 5);
    expect(Math.abs(pool.dx)).toBeCloseTo(1, 5);
    expect(pool.length).toBeCloseTo(20, 5);
    expect(pool.width).toBeCloseTo(10, 5);
  });

  it('sets each pool level, its edge a little above the highest ground under it', () => {
    const highest = slope(110);
    expect(pool.level).toBeGreaterThan(highest);
    expect(pool.level).toBeLessThan(highest + 0.3);
  });

  it('gives lane lines only to a big pool for laps', () => {
    expect(isLapPool(pool)).toBe(true);
    expect(isLapPool({ ...pool, lap: false })).toBe(false);
    expect(isLapPool({ ...pool, width: LAP_POOL.width - 1 })).toBe(false);
  });
});

describe('the deck', () => {
  it('reaches out the same way on every side of the pool', () => {
    const d = deckRing(pool);
    const xs = d.filter((_, i) => i % 2 === 0), zs = d.filter((_, i) => i % 2 === 1);
    expect(Math.min(...xs)).toBeCloseTo(90 - DECK, 5);
    expect(Math.max(...xs)).toBeCloseTo(110 + DECK, 5);
    expect(Math.min(...zs)).toBeCloseTo(45 - DECK, 5);
    expect(Math.max(...zs)).toBeCloseTo(55 + DECK, 5);
  });

  it('keeps the bushes off it, and not off the grass beyond', () => {
    const onDeck = poolTest([pool]);
    expect(onDeck(100, 50)).toBe(true);
    expect(onDeck(110 + DECK - 0.1, 55 + DECK - 0.1)).toBe(true);
    expect(onDeck(110 + DECK + 0.5, 50)).toBe(false);
    // A bush rooted on the grass whose leaves would reach over the deck counts too.
    expect(onDeck(110 + DECK + 0.5, 50, 1)).toBe(true);
    expect(onDeck(110 + DECK + 1.5, 50, 1)).toBe(false);
  });
});

describe('the pools traced from photos', () => {
  it('have the surveyed bushes beside them taken out, not left growing over the deck', () => {
    const traced = poolsOf({ pools: withRealPools() }, () => 0);
    const { bushes } = JSON.parse(readFileSync(new URL('../public/data/bushes.json', import.meta.url), 'utf8')) as { bushes: number[] };
    const reaching: string[] = [];
    for (let i = 0; i < bushes.length; i += 5) if (poolTest(traced)(bushes[i], bushes[i + 1], bushes[i + 3])) reaching.push(`${bushes[i]},${bushes[i + 1]}`);
    expect(reaching).toContain('-250.5,995.5');
    expect(reaching).toContain('-254.5,995.5');
  });
});

describe('the water and its edge', () => {
  it('lays the water flat, facing up, just below the edge, covering the whole pool', () => {
    const water = waterGeometry([pool]);
    const pos = water.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      expect(pos.getY(i)).toBeLessThan(pool.level);
      expect(pos.getY(i)).toBeCloseTo(pos.getY(0), 6);
    }
    const index = water.getIndex()!;
    let area = 0;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let t = 0; t < index.count; t += 3) {
      a.fromBufferAttribute(pos, index.getX(t));
      b.fromBufferAttribute(pos, index.getX(t + 1));
      c.fromBufferAttribute(pos, index.getX(t + 2));
      const n = b.clone().sub(a).cross(c.clone().sub(a));
      expect(n.y).toBeGreaterThan(0);
      area += n.length() / 2;
    }
    expect(area).toBeCloseTo(200, 3);
  });

  it('tells the shader where in the pool each corner is, with a negative width for a pool without lanes', () => {
    const spots = waterGeometry([pool]).getAttribute('poolSpot');
    for (let i = 0; i < spots.count; i++) {
      expect(Math.abs(spots.getX(i))).toBeCloseTo(10, 4);
      expect(Math.abs(spots.getY(i))).toBeCloseTo(5, 4);
      expect(spots.getW(i)).toBeCloseTo(10, 4);
    }
    const plain = waterGeometry([{ ...pool, lap: false }]).getAttribute('poolSpot');
    expect(plain.getW(0)).toBeCloseTo(-10, 4);
  });

  it('runs the stone edge round the outside of the water, reaching down past the sloping ground', () => {
    const edge = copingGeometry([pool], (x) => slope(x));
    const box = new THREE.Box3().setFromBufferAttribute(edge.getAttribute('position') as THREE.BufferAttribute);
    expect(box.min.x).toBeCloseTo(90 - COPING, 3);
    expect(box.max.x).toBeCloseTo(110 + COPING, 3);
    expect(box.max.y).toBeCloseTo(pool.level, 3);
    expect(box.min.y).toBeLessThan(slope(90 - COPING));
  });

  it('builds a pool from every map pool, with a sensible level on the real ground', () => {
    const pools = poolsOf(map, () => 780);
    expect(pools).toHaveLength(7);
    for (const p of pools) {
      expect(p.length).toBeGreaterThanOrEqual(p.width);
      expect(p.level).toBeGreaterThan(780);
    }
  });
});

describe('the seasons', () => {
  it('opens the pools in summer and covers them the rest of the year', () => {
    expect(OPEN_SEASON).toBe('summer');
    setPoolSeason('summer');
    expect(POOL_COVERED.value).toBe(0);
    for (const season of ['spring', 'fall', 'winter'] as const) {
      setPoolSeason(season);
      expect(POOL_COVERED.value).toBe(1);
    }
  });

  it('paints open water, the cover and snow in the shader', () => {
    const code = poolShaderCode();
    expect(code).toContain('vec3 poolPaint(vec4 spot, float t, float covered, float snow)');
    expect(code).toContain('poolCaustics');
  });
});
