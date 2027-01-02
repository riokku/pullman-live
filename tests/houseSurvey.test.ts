import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildBuildings, footprint } from '../src/buildings';
import { fixBuildings } from '../src/buildingFixes';
import type { MapBuilding, MapRoad } from '../src/data';
import { garageCovers, garageDoorPlaces } from '../src/garageDoors';
import { planRoof, type HouseSite, type Point } from '../src/houseKit';
import { factSpots, houseSurvey, type MeasuredRoofs, ROOF_KINDS, useMeasuredRoofs, type HouseSurvey, type RoofPart } from '../src/houseSurvey';
import { REAL_YARDS, realDriveways } from '../src/realYards';
import { buildSurveyedHouse, roofShare, surveyedEaves } from '../src/surveyedHouse';
import { Terrain } from '../src/terrain';
import { decodeHeights, readGreyscalePng } from '../src/terrainCodec';
import { linesByHill, packRoofs } from '../tools/house-survey/pack.mjs';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { buildings: MapBuilding[]; roads: MapRoad[] };
const roofs = JSON.parse(readFileSync(new URL('../public/data/house-roofs.json', import.meta.url), 'utf8')) as MeasuredRoofs;
useMeasuredRoofs(roofs);
const byHill: Record<string, string[]> = linesByHill();
/** About how many houses each hill has. */
const AT_LEAST: Record<string, number> = { 'college-hill': 440, 'pioneer-hill': 950, 'military-hill': 1800, 'sunnyside-hill': 1400, 'west-pullman': 580 };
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

describe('the house survey', () => {
  it('finds one house on the map for each house measured', () => {
    for (const [hill, least] of Object.entries(AT_LEAST)) expect(byHill[hill]?.length, hill).toBeGreaterThan(least);
    expect(measured).toHaveLength(Object.values(byHill).flat().length);
  });

  it("is packed from the hills' own files", () => {
    expect(packRoofs(Object.values(byHill).flat())).toEqual(roofs);
  });

  it('finds one house for every fact written down', () => {
    // (With the buildings the map lacks added, as the map does first.)
    const corrected = structuredClone(map.buildings);
    fixBuildings(corrected);
    const known = corrected.map((b) => footprint(b.p)).filter((ring) => ring.length > 2 && houseSurvey(ring)).map(middle);
    for (const [x, z] of factSpots()) {
      expect(known.filter((m) => Math.hypot(m[0] - x, m[1] - z) < 1), `${x}, ${z}`).toHaveLength(1);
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

  it('gives a mobile home a shallow roof that hardly reaches past the walls', () => {
    const reach = (rise: number) => { const { positions } = buildSurveyedHouse(site(BOX), survey({ roofs: [part('gu', -6, 6, -4, 4, 2.6, rise)] }), 0); return Math.max(...positions.filter((_, i) => i % 3 === 0)) - 12; };
    expect(reach(0.3)).toBeLessThan(0.25);
    expect(reach(2)).toBeGreaterThan(0.25);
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
  }, 60_000);

  it('comes out the same every time', () => {
    const { ring, survey: s } = measured.find((h) => h.survey.roofs.length > 2)!;
    const [one, two] = [0, 1].map(() => ({ ...buildSurveyedHouse(site(ring), s, 0), wallTop: null }));
    expect(one).toEqual(two);
  });
});

describe('a surveyed house with a traced garage', () => {
  /** The same house, with a porch along whichever side is the front. */
  const porches = (garages?: HouseSite['garages']) => [[part('gu', -6, 6, -4, 2, 3, 2), part('sw-', -6, 6, 2, 4, 2.6, 0.8)], [part('gu', -6, 6, -2, 4, 3, 2), part('sw+', -6, 6, -4, -2, 2.6, 0.8)]]
    .map((roofs) => buildSurveyedHouse(site(BOX, { street: [6, 20], garages }), survey({ roofs }), 0).wallTop!(9, 8));

  it('keeps the wall the garage door goes in, where there would be an open porch', () => {
    expect(porches().filter((top) => top === null)).toHaveLength(1);
    expect(porches([{ x: 9, z: 8.2, width: 5 }]).filter((top) => top === null)).toHaveLength(0);
  });

  it('gets every garage door it would have had as a plain house, in a real wall and under the eaves', async () => {
    const read = (name: string) => readFileSync(new URL(`../public/data/${name}`, import.meta.url));
    const info = JSON.parse(read('terrain.json').toString()), png = read('terrain.png');
    // The real ground, made here from the files as Terrain.load makes it in the browser.
    const heights = decodeHeights(await readGreyscalePng(new Uint8Array(png).buffer), info.cols), terrain = new (Terrain as unknown as new (...given: unknown[]) => Terrain)(info, heights, 1);
    // No round street ends given: they only change where a driveway meets the street, not its garage.
    const ways = realDriveways(REAL_YARDS, map.buildings, map.roads, []).filter((way) => way.garageHouse), near = (b: MapBuilding) => ways.some((w) => Math.hypot(w.x0 - b.p[0], w.z0 - b.p[1]) < 40);
    const doors = buildBuildings(map.buildings.filter(near), terrain, map.roads, [], ways).frontDoors, groundAt = (x: number, z: number) => terrain.heightAt(x, z);
    // Only the doors round about are tried for each driveway: every door for every driveway takes too long.
    const beside = (own: typeof doors, x: number, z: number) => own.filter((d) => Math.hypot(d.x - x, d.z - z) < 60);
    const anyWall = doors.map((door) => ({ ...door, wallTop: undefined })), count = (own: typeof doors) => ways.filter((way) => garageDoorPlaces([way], beside(own, way.x0, way.z0), groundAt).length).length;
    expect(count(anyWall)).toBeGreaterThan(60);
    expect(count(doors)).toBeGreaterThanOrEqual(count(anyWall) - 2);
    for (const g of garageDoorPlaces(ways, doors, groundAt)) {
      const at = { x: g.x, z: g.z, nx: Math.sin(g.heading), nz: Math.cos(g.heading) };
      expect(garageCovers(g, at)).toBe(true);
      const tops = beside(doors, g.x, g.z).flatMap((d) => d.wallTop?.(g.x, g.z) ?? []);
      for (const top of tops) expect(g.top).toBeLessThanOrEqual(top + 1e-6);
    }
  });
});
