import { describe, expect, it } from 'vitest';
import { complexBuildings } from '../src/buildings';
import type { MapBuilding } from '../src/data';
import type { Point } from '../src/houseKit';
import { boundingBlock, buildOutbuilding, outbuildingKind, STORAGE_YARDS, WSU_FARMS } from '../src/outbuildingKit';
import { SWATCH_BASE, SWATCHES } from '../src/paintedSheet';

/** A 30 × 6 m row, anticlockwise seen from above (x east, z south): long walls face north and south. */
const ROW: Point[] = [[0, 0], [0, 6], [30, 6], [30, 0]];

function heights(mesh: ReturnType<typeof buildOutbuilding>): number[] {
  return mesh.positions.filter((_, k) => k % 3 === 1);
}

/** How many quads are painted with a tile, and their centres. */
function tileQuads(mesh: ReturnType<typeof buildOutbuilding>, tile: (typeof SWATCHES)[number]): Point[] {
  const mark = SWATCH_BASE + SWATCHES.indexOf(tile);
  const centres: Point[] = [];
  for (let t = 0; t < mesh.painted.length; t += 6) {
    if (mesh.painted[t] !== mark) continue;
    let x = 0, z = 0;
    for (let k = 0; k < 3; k++) { x += mesh.positions[(t + k) * 3] / 3; z += mesh.positions[(t + k) * 3 + 2] / 3; }
    centres.push([x, z]);
  }
  return centres;
}

describe('outbuilding kit', () => {
  it('picks carports and canopies by their tag, and storage units by their yard', () => {
    expect(outbuildingKind('carport', ROW, false)).toBe('carport');
    expect(outbuildingKind('roof', ROW, true)).toBe('canopy');
    expect(outbuildingKind('yes', ROW, false)).toBeNull();
    const yard = STORAGE_YARDS[0].outline;
    const [x, z] = [(yard[0][0] + yard[2][0]) / 2, (yard[0][1] + yard[2][1]) / 2];
    const inYard: Point[] = ROW.map(([a, b]) => [x - 15 + a, z - 3 + b]);
    expect(outbuildingKind('yes', inYard, false)).toBe('storage');
    expect(outbuildingKind('yes', inYard, true)).toBeNull(); // a shop pin wins
    expect(outbuildingKind('house', inYard, false)).toBeNull();
  });

  it('stands a carport roof on posts from the ground to about 2.4 m', () => {
    const mesh = buildOutbuilding('carport', { ring: ROW, base: -0.6, ground: 0, seed: 3, height: 3 });
    const ys = heights(mesh);
    expect(Math.min(...ys)).toBeCloseTo(-0.6);
    expect(Math.max(...ys)).toBeGreaterThan(2.4);
    expect(Math.max(...ys)).toBeLessThan(3.2);
    // A post for each 3 m parking space along both long sides: 11 a side, 4 quads each.
    expect(tileQuads(mesh, 'trim').length).toBeGreaterThanOrEqual(2 * 11 * 4);
  });

  it('lines both long walls of a storage row with roll-up doors, one per 3 m unit', () => {
    const mesh = buildOutbuilding('storage', { ring: ROW, base: -0.6, ground: 0, seed: 5, height: 6.5 });
    const doors = tileQuads(mesh, 'siding');
    expect(doors.length).toBe(20);
    expect(doors.filter(([, z]) => z < 3).length).toBe(10);
    expect(doors.filter(([, z]) => z > 3).length).toBe(10);
    // Low walls under a gently pitched roof.
    expect(Math.max(...heights(mesh))).toBeLessThan(4.2);
  });

  it('builds farm buildings, sheds and garages as barns, and greenhouses by their tag or name', () => {
    for (const tag of ['barn', 'farm_auxiliary', 'shed', 'garage', 'garages']) expect(outbuildingKind(tag, ROW, false)).toBe('barn');
    expect(outbuildingKind('greenhouse', ROW, false)).toBe('greenhouse');
    expect(outbuildingKind('university', ROW, false, 'Greenhouse')).toBe('greenhouse');
    expect(outbuildingKind('university', ROW, false, 'Murrow Hall')).toBeNull();
    const [x, z] = [(WSU_FARMS[0][0] + WSU_FARMS[1][0]) / 2, 100];
    const onFarm: Point[] = ROW.map(([a, b]) => [x + a, z + b]);
    expect(outbuildingKind('yes', onFarm, false)).toBe('barn');
    expect(outbuildingKind('industrial', onFarm, false)).toBe('barn');
    expect(outbuildingKind('yes', onFarm, true)).toBeNull();
    expect(outbuildingKind('retail', onFarm, false)).toBeNull();
  });

  it('gives a barn a big door at one end and a low roof', () => {
    const barn: Point[] = [[0, 0], [0, 14], [30, 14], [30, 0]];
    const mesh = buildOutbuilding('barn', { ring: barn, base: -0.6, ground: 0, seed: 7, height: 6.5 });
    const doors = tileQuads(mesh, 'siding');
    expect(doors.length).toBe(1);
    // At one end of the barn (x = 0 or 30), in the middle of it.
    expect(Math.min(Math.abs(doors[0][0]), Math.abs(doors[0][0] - 30))).toBeLessThan(0.5);
    const top = Math.max(...heights(mesh));
    expect(top).toBeGreaterThan(5);
    expect(top).toBeLessThan(6.5 + 0.5);
  });

  it('breaks up a long barn with posts and a loading door on one side', () => {
    const barn: Point[] = [[0, 0], [0, 14], [60, 14], [60, 0]];
    const doors = tileQuads(buildOutbuilding('barn', { ring: barn, base: -0.6, ground: 0, seed: 7, height: 6.5 }), 'siding');
    expect(doors.length).toBe(2);
    expect(doors.filter(([x]) => x > 20 && x < 40)).toHaveLength(1);
  });

  it('gives a wide greenhouse several glass spans, each with its own ridge', () => {
    const wide: Point[] = [[0, 0], [0, 21], [30, 21], [30, 0]];
    const mesh = buildOutbuilding('greenhouse', { ring: wide, base: -0.6, ground: 0, seed: 7, height: 7 });
    const ys = heights(mesh);
    const ridge = Math.max(...ys);
    expect(ridge).toBeCloseTo(2.8 + 7 * 0.4, 1);
    // No glass is painted with the glass tile, so the greenhouse never glows like a lit window.
    expect(tileQuads(mesh, 'glass').length).toBe(0);
  });

  it('fits a rectangle round an odd outline', () => {
    const odd: Point[] = [[0, 0], [2, 8], [10, 9], [12, 1]];
    const block = boundingBlock(odd);
    expect(block.halfLength).toBeGreaterThanOrEqual(block.halfWidth);
    expect(block.halfLength * 2).toBeGreaterThan(9);
    expect(block.halfLength * 2 * block.halfWidth * 2).toBeLessThan(120);
  });
});

describe('apartment complexes', () => {
  const box = (x: number, z: number, w: number, d: number): number[] => [x, z, x, z + d, x + w, z + d, x + w, z];
  // Far from every storybook neighbourhood and storage yard.
  const at = (x: number, z: number, w: number, d: number, k: string, n?: string, h = 6.5): MapBuilding => ({ p: box(5000 + x, 5000 + z, w, d), k, h, ...(n ? { n } : {}) });

  it('counts unlabelled buildings near an apartment building, and their neighbours, but not shops or far ones', () => {
    const buildings = [
      at(0, 0, 40, 14, 'apartments', undefined, 11), // 0: tagged apartments
      at(0, 30, 30, 12, 'yes'), //                      1: 16 m away: part of the complex
      at(0, 60, 30, 12, 'yes'), //                      2: 18 m from 1: found in the next round
      at(0, 120, 30, 12, 'yes'), //                     3: 48 m from 2: not part of it
      at(60, 0, 10, 10, 'yes'), //                      4: near, but a shop
      at(300, 300, 20, 12, 'yes', 'Annex Apartments'), // 5: named as apartments
      at(0, -30, 10, 10, 'retail'), //                  6: not unlabelled
    ];
    const members = complexBuildings(buildings, new Set([4]));
    expect([...members].sort()).toEqual([1, 2, 5]);
  });
});
