import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { footprint } from '../src/buildings';
import { surveyedRoof } from '../src/buildingSurvey';
import type { MapBuilding } from '../src/data';
import { FLAT_ROOF_MARK, FLAT_ROOF_PARS, flatRoofUv } from '../src/flatRoofs';
import { FOUNDATION_MARK } from '../src/foundations';
import { SWATCH_BASE, SWATCHES } from '../src/paintedSheet';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { buildings: MapBuilding[] };

describe('the flat roofs', () => {
  it('have a mark of their own, clear of the sheet and the bases', () => {
    expect(FLAT_ROOF_MARK).toBeGreaterThan(SWATCH_BASE + SWATCHES.length);
    expect(FLAT_ROOF_MARK).toBeLessThan(FOUNDATION_MARK);
  });

  it('run along the building, whichever way it stands', () => {
    const r = Math.SQRT1_2;
    const [u0, v0] = flatRoofUv([10, 10], [10, 10], [r, r], 5), [u1, v1] = flatRoofUv([20, 20], [10, 10], [r, r], 5);
    expect(u1 - u0).toBeCloseTo(10 * Math.SQRT2);
    expect(v1 - v0).toBeCloseTo(0);
    expect(flatRoofUv([10, 10], [10, 10], [r, r], 6)).not.toEqual([u0, v0]);
  });

  it('have whole numbers written as decimals in their shader', () => {
    const code = FLAT_ROOF_PARS.replace(/\/\/.*$/gm, '').replace(/vec[23]|1e-4/g, '');
    expect(code).not.toMatch(/(?<![\w.])\d+(?![\w.])/);
  });

  it('have their surveyed colours on twelve of the biggest buildings', () => {
    expect(map.buildings.filter((b) => surveyedRoof(footprint(b.p)) !== null)).toHaveLength(12);
  });
});
