import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { footprint } from '../src/buildings';
import type { MapBuilding } from '../src/data';
import { planRoof, type HouseSite, type Point } from '../src/houseKit';
import { MEASURED_ROOFS } from '../src/houseRoofs';
import { factSpots, houseSurvey, ROOF_KINDS, type HouseSurvey, type RoofPart } from '../src/houseSurvey';
import { buildSurveyedHouse, roofShare, surveyedEaves } from '../src/surveyedHouse';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { buildings: MapBuilding[] };
const rings = map.buildings.map((b) => footprint(b.p)).filter((ring) => ring.length > 2);
const middle = (ring: Point[]): Point => [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
const measured = rings.map((ring) => ({ ring, survey: houseSurvey(ring) })).filter((h): h is { ring: Point[]; survey: HouseSurvey } => h.survey !== null);

/** A 12 × 8 m house on flat ground, its longest wall running east. */
const BOX: Point[] = [[0, 0], [0, 8], [12, 8], [12, 0]];
const part = (kind: RoofPart['kind'], u0: number, u1: number, w0: number, w1: number, eaves: number, rise: number): RoofPart => ({ kind, off: 0, u0, u1, w0, w1, eaves, rise });
const survey = (over: Partial<HouseSurvey>): HouseSurvey => ({ roofs: [part('gu', -6, 6, -4, 4, 3, 2)], dormers: [], chimneys: [], ...over });
const site = (ring: Point[], over: Partial<HouseSite> = {}): HouseSite =>
  ({ ring, plan: planRoof(ring), base: -0.6, floor: 0.25, eaves: 3.4, seed: 7, wall: [0.8, 0.7, 0.5], roof: [0.3, 0.2, 0.2], street: null, ...over });
const heights = (positions: ArrayLike<number>): number[] => Array.from(positions).filter((_, i) => i % 3 === 1);

describe('the College Hill house survey', () => {
  it('finds one house on the map for each line of the survey', () => {
    const lines = MEASURED_ROOFS.trim().split('\n').length;
    expect(lines).toBeGreaterThan(440);
    expect(measured).toHaveLength(lines);
  });

  it('finds one house for every fact written down', () => {
    for (const [x, z] of factSpots()) {
      expect(measured.filter(({ ring }) => { const m = middle(ring); return Math.hypot(m[0] - x, m[1] - z) < 1; }), `${x}, ${z}`).toHaveLength(1);
    }
  });

  it('leaves houses elsewhere to the kit', () => {
    expect(houseSurvey(BOX)).toBeNull();
  });

  it('has only sensible roofs', () => {
    for (const { survey: { roofs, dormers, chimneys, roof } } of measured) {
      expect(roof ?? '#ffffff').toMatch(/^#[0-9a-f]{6}$/);
      for (const p of [...roofs, ...dormers]) {
        expect(ROOF_KINDS).toContain(p.kind);
        expect(p.u1).toBeGreaterThan(p.u0);
        expect(p.w1).toBeGreaterThan(p.w0);
        expect(p.eaves).toBeGreaterThan(1);
        expect(p.eaves + p.rise).toBeLessThan(16);
        expect(p.rise).toBeGreaterThanOrEqual(0);
      }
      for (const c of chimneys) expect(c.up).toBeGreaterThan(0);
    }
  });
});

describe('a surveyed house', () => {
  it('puts the ridge where the survey says', () => {
    const block = { u0: -6, u1: 6, w0: -4, w1: 4 };
    expect(roofShare('gu', 0, block, 5, 0)).toBeCloseTo(1);
    expect(roofShare('gu', 0, block, 0, 4)).toBeCloseTo(0);
    expect(roofShare('gw', 0, block, 0, 3)).toBeCloseTo(1);
    expect(roofShare('su+', 0, block, 6, 0)).toBeCloseTo(1);
    expect(roofShare('su-', 0, block, 6, 0)).toBeCloseTo(0);
  });

  it('is as high as its roof, with chimneys above it', () => {
    const top = Math.max(...heights(buildSurveyedHouse(site(BOX), survey({}), 0).positions));
    expect(top).toBeGreaterThan(4.9);
    expect(top).toBeLessThan(5.5);
    const smoking = buildSurveyedHouse(site(BOX), survey({ chimneys: [{ u: 2, w: 0, up: 1 }] }), 0);
    expect(smoking.chimney?.[1]).toBeCloseTo(6, 0);
  });

  it("never pokes its walls up through the roof, even where the roof was measured wider than the outline", () => {
    const { positions } = buildSurveyedHouse(site(BOX), survey({ roofs: [part('gu', -6.2, 6.2, -4.3, 4.3, 3, 4)] }), 0);
    const roofOverWall = 3 + 4 * (0.3 / 4.3);
    // The long walls stand at z = 0 and z = 8; the gable ends' own peaks are left out.
    for (let i = 0; i < positions.length; i += 3) if (Math.abs(positions[i + 2] - 8) < 0.001 || Math.abs(positions[i + 2]) < 0.001) expect(positions[i + 1]).toBeLessThan(roofOverWall);
  });

  it('has a porch on posts under a low front roof, unless the porch is closed in', () => {
    const roofs = [part('gu', -6, 6, -4, 2, 3, 2), part('sw-', -6, 6, 2, 4, 2.4, 0.8)];
    const street: Point = [6, 20];
    const flipped = [part('gu', -6, 6, -2, 4, 3, 2), part('sw+', -6, 6, -4, -2, 2.4, 0.8)];
    // Which side of the house is the front depends on its direction, so one of the two has the porch there.
    const differs = [roofs, flipped].map((r) => {
      const open = buildSurveyedHouse(site(BOX, { street }), survey({ roofs: r }), 0), closed = buildSurveyedHouse(site(BOX, { street }), survey({ roofs: r, closedPorch: true }), 0);
      return open.positions.length !== closed.positions.length;
    });
    expect(differs.filter(Boolean)).toHaveLength(1);
  });

  it('builds every surveyed house soundly, under a sensible number of triangles', () => {
    let triangles = 0;
    for (const { ring, survey: s } of measured) {
      if (!s.roofs.length) continue;
      const mesh = buildSurveyedHouse(site(ring), s, 0);
      expect(Array.from(mesh.positions).every(Number.isFinite), middle(ring).join()).toBe(true);
      triangles += mesh.positions.length / 9;
      const eaves = surveyedEaves(ring, s, 0);
      expect(eaves).toHaveLength(ring.length);
      expect(eaves.every((y) => Number.isFinite(y) && y > 0.5)).toBe(true);
    }
    expect(triangles / measured.length).toBeLessThan(1600);
  });

  it('comes out the same every time', () => {
    const { ring, survey: s } = measured.find((h) => h.survey.roofs.length > 2)!;
    expect(buildSurveyedHouse(site(ring), s, 0)).toEqual(buildSurveyedHouse(site(ring), s, 0));
  });
});
