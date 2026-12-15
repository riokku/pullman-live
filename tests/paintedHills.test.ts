import { describe, expect, it } from 'vitest';
import { hollowness } from '../src/paintedHills';

/** A grid of heights from a function of column and row. */
function grid(cols: number, rows: number, height: (c: number, r: number) => number): Float32Array {
  const out = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out[r * cols + c] = height(c, r);
  return out;
}

describe('hollowness', () => {
  const n = 41, mid = 20;
  const at = (h: Float32Array, c: number, r: number) => h[r * n + c];

  it('is zero on flat ground and on an even slope', () => {
    expect(at(hollowness(grid(n, n, () => 5), n, n), mid, mid)).toBeCloseTo(0);
    expect(at(hollowness(grid(n, n, (c) => c * 0.4), n, n), mid, mid)).toBeCloseTo(0);
  });

  it('is positive in a hollow and negative on a crest', () => {
    const bowl = grid(n, n, (c, r) => ((c - mid) ** 2 + (r - mid) ** 2) * 0.01);
    const dome = grid(n, n, (c, r) => -((c - mid) ** 2 + (r - mid) ** 2) * 0.01);
    expect(at(hollowness(bowl, n, n), mid, mid)).toBeGreaterThan(0.1);
    expect(at(hollowness(dome, n, n), mid, mid)).toBeLessThan(-0.1);
  });

  it('gives one value per point', () => {
    expect(hollowness(grid(7, 5, () => 0), 7, 5).length).toBe(35);
  });
});
