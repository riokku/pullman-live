import { expect, it } from 'vitest';
import { insideRing } from '../src/parkingLots';
import { SITE_FIXES } from '../src/siteFixes';

/** Two places' files may touch, but not cover the same ground by more than this (m²). */
const SHARED = 1;
const STEP = 0.4;

it('no island is traced by two places', () => {
  const all = SITE_FIXES.flatMap((fix) => (fix.islands ?? []).map(({ p }) => {
    const xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2 === 1);
    return { fix, p, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  }));
  const twice: string[] = [];
  all.forEach((a, i) => {
    for (const b of all.slice(i + 1)) {
      if (a.fix === b.fix) continue;
      let shared = 0;
      for (let x = Math.max(a.x0, b.x0); x < Math.min(a.x1, b.x1); x += STEP) {
        for (let z = Math.max(a.z0, b.z0); z < Math.min(a.z1, b.z1); z += STEP) {
          if (insideRing(x, z, a.p) && insideRing(x, z, b.p)) shared += STEP * STEP;
        }
      }
      if (shared > SHARED) twice.push(`${a.fix.name} and ${b.fix.name} by (${Math.round(a.p[0])}, ${Math.round(a.p[1])}): ${shared.toFixed(1)} m²`);
    }
  });
  expect(twice).toEqual([]);
});
