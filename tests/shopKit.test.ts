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

/** The highest and lowest a mesh reaches near a spot on the map. */
function heightsNear(mesh: ReturnType<typeof buildBlock>, x: number, z: number, reach: number): [number, number] {
  const ys: number[] = [];
  for (let k = 0; k < mesh.positions.length; k += 3) if (Math.hypot(mesh.positions[k] - x, mesh.positions[k + 2] - z) < reach) ys.push(mesh.positions[k + 1]);
  return [Math.min(...ys), Math.max(...ys)];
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

  it('stands within a cornice and piers that meet at the corners, and reaches no further', () => {
    const mesh = buildBlock(site({ style: 'school', height: 9 }));
    const xs = mesh.positions.filter((_, k) => k % 3 === 0), zs = mesh.positions.filter((_, k) => k % 3 === 2);
    // The cornice stands 0.34 m out all round, mitred at the corners.
    expect(Math.min(...xs)).toBeCloseTo(-0.34);
    expect(Math.max(...xs)).toBeCloseTo(60.34);
    expect(Math.min(...zs)).toBeCloseTo(-0.34);
    const corner = heightsNear(mesh, -0.34, -0.34, 0.01);
    expect(corner[1]).toBeCloseTo(blockRoof('school', 9) + 0.8 + 0.06);
    // Only the entrance's canopy comes further, on the street side.
    expect(Math.max(...zs)).toBeCloseTo(31.78);
  });

  it('gives an office, a school, the hospital and a hall an entrance on the street side, at the ground outside', () => {
    for (const style of ['office', 'school', 'hospital', 'dorm'] as const) {
      const slope = (_x: number, z: number) => -z * 0.1; // 3 m lower at the street
      const mesh = buildBlock(site({ style, height: 9, base: -3.7, groundAt: slope }));
      const doors = mesh.trims!.flatMap((t) => t.windows).filter((w) => w.height === 2.4 && w.width === 1.9);
      expect(doors).toHaveLength(1);
      expect(doors[0].z).toBeCloseTo(30);
      expect(Math.abs(doors[0].x - 30)).toBeLessThan(3);
      expect(doors[0].bottom).toBeGreaterThan(slope(0, 31));
      expect(doors[0].bottom).toBeLessThan(slope(0, 31) + 0.2);
      // No window runs into the doors, and none is under the ground.
      for (const w of mesh.trims!.flatMap((t) => t.windows)) {
        if (w === doors[0]) continue;
        expect(w.bottom).toBeGreaterThan(slope(0, w.z) + 0.05);
        if (w.nz < 0.5 || w.bottom > doors[0].bottom + 3) continue;
        expect(Math.abs(w.x - doors[0].x)).toBeGreaterThan((w.width + 1.9) / 2 + 0.3);
      }
    }
  });

  it("opens a shop at the ground outside it", () => {
    const mesh = buildBlock(site({ base: -2.6, groundAt: (_x, z) => (z > 25 ? -2 : 0) }));
    const door = mesh.trims!.flatMap((t) => t.windows).find((w) => w.bars === 0)!;
    expect(door.bottom).toBeCloseTo(-1.98);
  });

  it('hands over its woodwork in stretches of wall, so a big building has it all round', () => {
    const mesh = buildBlock(site({ style: 'office', height: 8 }));
    expect(mesh.trims!.length).toBeGreaterThanOrEqual(10); // 180 m of wall
    for (const t of mesh.trims!) {
      expect(t.doors).toEqual([]); // so no flower beds are planned for it
      for (const w of [...t.windows, ...t.brackets!]) expect(Math.hypot(w.x - t.centre[0], w.z - t.centre[1])).toBeLessThan(20);
    }
  });

  it('copes with a corner that is mapped twice, and with sharp ones', () => {
    for (const ring of [[...STORE.slice(0, 2), STORE[1], ...STORE.slice(2)], [[0, 0], [20, 30], [40, 0]]] as Point[][]) {
      const mesh = buildBlock(site({ ring, style: 'office' }));
      expect(mesh.positions.every(Number.isFinite)).toBe(true);
      expect(Math.max(...mesh.positions.filter((_, k) => k % 3 === 0))).toBeLessThan(62);
    }
  });

  it('keeps a modest triangle budget', () => {
    for (const style of ['shop', 'office', 'school', 'hospital', 'dorm'] as const) {
      expect(buildBlock(site({ style, height: 9 })).positions.length / 9).toBeLessThan(1600);
    }
  });
});
