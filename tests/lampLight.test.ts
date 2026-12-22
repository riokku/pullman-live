import { describe, expect, it } from 'vitest';
import { HEIGHT_STEP, paintLight, poolFalloff } from '../src/lampLight';

const bounds = { minX: -100, maxX: 100, minZ: -50, maxZ: 50 };
const at = (map: ReturnType<typeof paintLight>, x: number, z: number, channel = 0) => {
  const c = Math.floor(((x - bounds.minX) / 200) * map.width), r = Math.floor(((z - bounds.minZ) / 100) * map.height);
  return map.data[(r * map.width + c) * 2 + channel];
};

describe('lamplight', () => {
  it('is brightest under the lamp, fades smoothly and stops at its reach', () => {
    expect(poolFalloff(0)).toBe(1);
    expect(poolFalloff(0.5)).toBeGreaterThan(poolFalloff(0.8));
    expect(poolFalloff(1)).toBe(0);
    expect(poolFalloff(1.5)).toBe(0);
  });

  it('lights the ground round a lamp, the right way up, and nowhere else', () => {
    const map = paintLight([{ x: 40, z: -20, reach: 15, strength: 1 }], bounds, 200, () => 12);
    expect([map.width, map.height]).toEqual([200, 100]);
    expect(at(map, 40, -20)).toBeGreaterThan(250);
    expect(at(map, 40, -12)).toBeGreaterThan(50);
    expect(at(map, 40, 0)).toBe(0);
    expect(at(map, 40, 20)).toBe(0);
    expect(at(map, 40, -20, 1)).toBe(12 / HEIGHT_STEP);
  });

  it('never goes past full where pools overlap', () => {
    const lamp = { x: 0, z: 0, reach: 15, strength: 1 };
    const one = paintLight([{ ...lamp, strength: 0.6 }], bounds, 200, () => 0);
    const many = paintLight([lamp, lamp, lamp], bounds, 200, () => 0);
    const two = paintLight([{ ...lamp, strength: 0.6 }, { ...lamp, strength: 0.6 }], bounds, 200, () => 0);
    expect(at(two, 0, 0)).toBeGreaterThan(at(one, 0, 0));
    expect(Math.max(...many.data)).toBeLessThanOrEqual(255);
  });

  it('copes with a lamp at the very edge of the map', () => {
    const map = paintLight([{ x: 100, z: 50, reach: 15, strength: 1 }], bounds, 200, () => 0);
    expect(at(map, 99.5, 49.5)).toBeGreaterThan(240);
    expect(at(map, -99.5, -49.5)).toBe(0);
  });
});
