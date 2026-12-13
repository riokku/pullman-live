import { describe, expect, it } from 'vitest';
import { addressFinder, addressStreet, placesInside } from '../src/buildings';
import type { MapBuilding, MapPlace, MapRoad } from '../src/data';
import type { Point } from '../src/houseKit';
import { blockStyle, buildBlock, type BlockSite } from '../src/shopKit';
import { signBoards, textWidth } from '../src/shopSigns';
import { LAMP } from '../src/paintedAtlas';

/** A 20 × 12 m shop, anticlockwise seen from above (x east, z south), its street to the south. */
const SHOP: Point[] = [[0, 0], [0, 12], [20, 12], [20, 0]];

function site(over: Partial<BlockSite> = {}): BlockSite {
  return { ring: SHOP, base: -0.6, ground: 0, height: 6.5, seed: 4, street: [10, 40], style: 'shop', ...over };
}

/** The highest point of everything standing out from the south wall (z = 12) more than `off` metres. */
function standingOut(mesh: ReturnType<typeof buildBlock>, off: number): { top: number; bottom: number; count: number } {
  let top = -Infinity, bottom = Infinity, count = 0;
  for (let k = 0; k < mesh.positions.length; k += 3) {
    const [x, y, z] = [mesh.positions[k], mesh.positions[k + 1], mesh.positions[k + 2]];
    if (z <= 12 + off || z > 12 + 0.3 || x < 0 || x > 20) continue;
    top = Math.max(top, y); bottom = Math.min(bottom, y); count++;
  }
  return { top, bottom, count };
}

describe('shop signs', () => {
  it("puts a shop's name up over its front, above the awning and under the cornice", () => {
    const plain = buildBlock(site());
    const signed = buildBlock(site({ names: [{ text: 'Corner Cafe', at: null }] }));
    expect(signed.positions.length).toBeGreaterThan(plain.positions.length + 9 * 200);
    // The board and its letters stand out from the wall between the awning (3.55 m) and the cornice.
    const sign = standingOut(signed, 0.08);
    expect(sign.bottom).toBeGreaterThan(3.55);
    expect(sign.top).toBeLessThan(6.5 + 0.8 - 0.3);
    // Everything else about the shop is the same: all it gains stands out from its front.
    const triangles = (mesh: ReturnType<typeof buildBlock>) => Array.from({ length: mesh.positions.length / 9 }, (_, t) => mesh.positions.slice(t * 9, t * 9 + 9).join());
    const before = new Set(triangles(plain));
    const added = triangles(signed).filter((t) => !before.has(t));
    expect(added.length).toBe((signed.positions.length - plain.positions.length) / 9);
    expect(added.every((t) => t.split(',').every((v, k) => k % 3 !== 2 || Number(v) >= 12 - 1e-6))).toBe(true);
  });

  it("lights the letters' faces from inside, so they glow after dark, and nothing else", () => {
    const plain = buildBlock(site());
    expect(plain.painted.includes(LAMP)).toBe(false);
    const signed = buildBlock(site({ names: [{ text: 'Corner Cafe', at: null }] }));
    const lit = [];
    for (let t = 0; t < signed.painted.length; t += 3) {
      if (signed.painted[t] !== LAMP) continue;
      lit.push([0, 1, 2].map((k) => signed.positions[(t + k) * 3 + 2]));
    }
    expect(lit.length).toBeGreaterThan(20);
    // Every lit triangle is a letter's face: flat, standing out in front of the board.
    expect(lit.every((zs) => zs.every((z) => z > 12.1 && Math.abs(z - zs[0]) < 1e-6))).toBe(true);
  });

  it('gives each shop in a row its own board over its own stretch of the front', () => {
    const boards = signBoards([{ text: 'Beta Books', at: 30 }, { text: 'Alpha Pizza', at: 8 }], 0.6, 39.4, 3.7, 5, false);
    expect(boards.map((b) => b.lines.join(' '))).toEqual(['Alpha Pizza', 'Beta Books']);
    expect(boards[0].at + boards[0].width / 2).toBeLessThan(boards[1].at - boards[1].width / 2);
    expect(boards[0].at).toBeCloseTo(8, 0);
    expect(boards[1].at).toBeCloseTo(30, 0);
  });

  it('puts the same name up once, and no more boards than the front has room for', () => {
    expect(signBoards([{ text: 'Cafe', at: 2 }, { text: 'cafe ', at: 6 }], 0.6, 19.4, 3.7, 5, false)).toHaveLength(1);
    const many = Array.from({ length: 9 }, (_, k) => ({ text: `Shop ${k}`, at: k }));
    expect(signBoards(many, 0.6, 9.4, 3.7, 5, false)).toHaveLength(2);
  });

  it('makes a long name smaller, or puts it on two lines, so it stays on its board', () => {
    const [short] = signBoards([{ text: 'Zoe', at: 5 }], 0.6, 9.4, 3.7, 5, false);
    expect(short.cap).toBeCloseTo(0.55);
    expect(short.width).toBeLessThan(4);
    const [long] = signBoards([{ text: 'Northwest Auto Parts & Paint Supply', at: 5 }], 0.6, 9.4, 3.7, 5, false);
    expect(long.lines).toHaveLength(2);
    expect(Math.max(...long.lines.map((line) => textWidth(line, long.cap)))).toBeLessThanOrEqual(long.width);
    expect(long.width).toBeLessThanOrEqual(9.4 - 0.6);
    expect(long.top).toBeLessThanOrEqual(5);
  });

  it("gives a big store's one name bigger letters", () => {
    const [store] = signBoards([{ text: 'Grocery', at: 30 }], 23, 37, 3.7, 6, true);
    expect(store.cap).toBeGreaterThan(0.8);
  });
});

describe('shop fronts', () => {
  it('builds a business with a shop pin inside as a shop, with a shop front', () => {
    expect(blockStyle('commercial', true, true)).toBe('shop');
    expect(blockStyle('commercial', true, false)).toBe('office');
  });

  it('puts a shop front on a wall wide enough for it, not on a cut corner that faces the street', () => {
    // A 20 × 12 m shop with its south-east corner cut off by a 2 m wall facing the street to the south-east.
    const cut: Point[] = [[0, 0], [0, 12], [18.6, 12], [20, 10.6], [20, 0]];
    const mesh = buildBlock(site({ ring: cut, street: [40, 32], names: [{ text: 'Corner Cafe', at: null }] }));
    // The name board goes on a long wall: something stands out from the south wall (z = 12) or the east wall (x = 20).
    let south = 0, corner = 0;
    for (let k = 0; k < mesh.positions.length; k += 3) {
      const [x, y, z] = [mesh.positions[k], mesh.positions[k + 1], mesh.positions[k + 2]];
      if (y < 3.7 || y > 6) continue;
      if (z > 12.05 && x < 18) south++;
      if (x + z > 30.65 && x > 18.5 && z > 10.5) corner++;
    }
    expect(south + corner).toBeGreaterThan(0);
    expect(south).toBeGreaterThan(corner);
  });

  it("finds the street of a shop's address, however the address writes it", () => {
    expect(addressStreet('225 North Grand Avenue')).toBe('North Grand Avenue');
    expect(addressStreet('100 A East Main Street')).toBe('East Main Street');
    const roads: MapRoad[] = [
      { k: 'major', w: 12, p: [0, 0, 0, 200], n: 'South Grand Avenue' },
      { k: 'minor', w: 8, p: [40, 0, 40, 200], n: 'Northwest State Street' },
    ];
    const find = addressFinder(roads);
    // The shop stands nearer State Street, but its address is on Grand Avenue.
    for (const address of ['115 South Grand Avenue', '520 S Grand Ave', '1620 Grand Avenue South']) {
      expect(find(address, [30, 100])?.[0]).toBeCloseTo(0);
    }
    expect(find('12 NW State St', [30, 100])?.[0]).toBeCloseTo(40);
    expect(find('9 Nowhere Lane', [30, 100])).toBeNull();
    expect(find(undefined, [30, 100])).toBeNull();
  });

  it('lists the pins inside each building', () => {
    const square = (x: number): MapBuilding => ({ p: [x, 0, x, 10, x + 10, 10, x + 10, 0], h: 6.5, k: 'retail' });
    const pin = (n: string, x: number): MapPlace => ({ n, k: 'cafe', x, z: 5 });
    const inside = placesInside([square(0), square(20)], [pin('A', 2), pin('B', 8), pin('C', 25), pin('D', 15)]);
    expect([...inside.keys()]).toEqual([0, 1]);
    expect(inside.get(0)!.map((p) => p.n)).toEqual(['A', 'B']);
  });
});
