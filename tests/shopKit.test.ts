import { describe, expect, it } from 'vitest';
import type { Point } from '../src/houseKit';
import { SWATCH_BASE, SWATCHES } from '../src/paintedSheet';
import { blockFloors, blockLights, blockRoof, blockStyle, buildBlock, type BlockSite } from '../src/shopKit';

/** A 60 × 30 m store, anticlockwise seen from above (x east, z south), its street to the south. */
const STORE: Point[] = [[0, 0], [0, 30], [60, 30], [60, 0]];

function site(over: Partial<BlockSite> = {}): BlockSite {
  return { ring: STORE, base: -0.6, ground: 0, height: 6.5, seed: 4, street: [30, 60], style: 'shop', ...over };
}

/** The centres of every triangle pair painted with a tile, with their heights. */
function tileQuads(mesh: ReturnType<typeof buildBlock>, tile: (typeof SWATCHES)[number]): [number, number, number][] {
  const mark = SWATCH_BASE + SWATCHES.indexOf(tile);
  const centres: [number, number, number][] = [];
  for (let t = 0; t < mesh.painted.length; t += 3) {
    if (mesh.painted[t] !== mark) continue;
    const c = [0, 1, 2].map((a) => [0, 1, 2].reduce((sum, k) => sum + mesh.positions[(t + k) * 3 + a] / 3, 0));
    centres.push([c[0], c[1], c[2]]);
  }
  return centres;
}

describe('shop kit', () => {
  it('picks a style from the map tag', () => {
    expect(blockStyle('retail', false)).toBe('shop');
    expect(blockStyle('commercial', false)).toBe('office');
    expect(blockStyle('office', false)).toBe('office');
    expect(blockStyle('school', false)).toBe('school');
    expect(blockStyle('hospital', false)).toBe('hospital');
    expect(blockStyle('dormitory', false)).toBe('dorm');
    expect(blockStyle('yes', true)).toBe('office'); // a big unlabelled building
    expect(blockStyle('yes', false)).toBeNull(); //    a small one might be anything
    expect(blockStyle('yes', false, true)).toBe('shop'); // unless it has a shop pin
    expect(blockStyle('house', false)).toBeNull();
    expect(blockStyle('house', false, true)).toBe('shop');
  });

  it('counts floors from the height in the map data', () => {
    expect(blockFloors('shop', 6.5)).toBe(1);
    expect(blockFloors('school', 9)).toBe(2);
    expect(blockFloors('hospital', 14)).toBe(3);
    expect(blockFloors('dorm', 16)).toBe(5);
    expect(blockRoof('shop', 6.5)).toBe(6.5);
    expect(blockRoof('dorm', 16)).toBeGreaterThanOrEqual(16);
  });

  it('puts a parapet above the flat roof and the holiday lights just under its cornice', () => {
    const mesh = buildBlock(site());
    const ys = mesh.positions.filter((_, k) => k % 3 === 1);
    const top = Math.max(...ys);
    expect(top).toBeGreaterThan(blockRoof('shop', 6.5) + 0.7);
    expect(blockLights('shop', 6.5)).toBeGreaterThan(blockRoof('shop', 6.5));
    expect(blockLights('shop', 6.5)).toBeLessThan(top);
  });

  it("gives a big store's street side its shop windows and awning, and leaves the other walls blank", () => {
    const mesh = buildBlock(site());
    const glass = tileQuads(mesh, 'glass');
    expect(glass.length).toBeGreaterThan(0);
    // Every pane is on the south wall, facing the street (z = 30), round the entrance in the middle.
    for (const [x, , z] of glass) {
      expect(z).toBeGreaterThan(29.9);
      expect(Math.abs(x - 30)).toBeLessThan(8);
    }
    // The awning (painted with the wood tile) hangs above the windows.
    const awning = tileQuads(mesh, 'wood');
    expect(awning.length).toBeGreaterThan(0);
    for (const [, y] of awning) expect(y).toBeGreaterThan(3);
  });

  it('gives an office windows on every wall and floor', () => {
    const mesh = buildBlock(site({ style: 'office', height: 8 }));
    const glass = tileQuads(mesh, 'glass');
    const walls = new Set(glass.map(([x, , z]) => (z > 29.9 ? 'S' : z < 0.1 ? 'N' : x < 0.1 ? 'W' : 'E')));
    expect([...walls].sort()).toEqual(['E', 'N', 'S', 'W']);
    const floors = new Set(glass.map(([, y]) => Math.floor(y / 3.8)));
    expect(floors.size).toBe(2);
  });
});
