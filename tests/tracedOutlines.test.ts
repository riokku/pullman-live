import { describe, expect, it } from 'vitest';
import { REAL_YARDS } from '../src/realYards';
import { SITE_FIXES } from '../src/siteFixes';

/** Which side of the line from a to b the point c is on. */
const side = (a: number[], b: number[], c: number[]) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));

/** Whether any two edges of an outline cross. */
function crossesItself(p: readonly number[]): boolean {
  const corners = Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]), n = corners.length;
  return corners.some((a, i) => corners.some((c, j) => {
    const b = corners[(i + 1) % n], d = corners[(j + 1) % n];
    return i < j && side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  }));
}

describe('the outlines traced from photos', () => {
  it('are seen to cross themselves when they do', () => {
    expect(crossesItself([0, 0, 10, 10, 10, 0, 0, 10])).toBe(true);
    expect(crossesItself([0, 0, 10, 0, 10, 10, 0, 10])).toBe(false);
  });

  it('never cross themselves in the yards', () => {
    const outlines = REAL_YARDS.flatMap((y) => [y.area, ...y.ground.map((g) => g.p), ...(y.pools ?? [])]);
    expect(outlines.filter(crossesItself).map((p) => p.slice(0, 2).join())).toEqual([]);
  });

  it('never cross themselves on the lots', () => {
    const outlines = SITE_FIXES.flatMap((f) => [...(f.paved ?? []), ...(f.islands ?? [])].map((o) => o.p));
    expect(outlines.filter(crossesItself).map((p) => p.slice(0, 2).join())).toEqual([]);
  });
});
