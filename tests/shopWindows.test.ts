import { describe, expect, it } from 'vitest';
import PANES from '../src/shopPanes.json';
import { COLUMNS, layOut, ROWS, SHOP_PANES } from '../src/shopWindows';
// @ts-expect-error A plain script, with no types.
import * as tool from '../tools/shop-windows.mjs';

describe('the shop windows', () => {
  it('are where the glass of the shops\' models is', async () => {
    // If this fails, a model was made again: run `node tools/shop-windows.mjs`, and look at the shop's windows.
    expect(JSON.parse(JSON.stringify(await (tool.shopPanes as () => Promise<unknown>)()))).toEqual(PANES);
    expect([tool.COLUMNS, tool.ROWS]).toEqual([COLUMNS, ROWS]);
  });

  it('are all measured across and up', () => {
    for (const { lean, width, height } of SHOP_PANES) {
      expect(lean).toHaveLength((COLUMNS + 1) * (ROWS + 1));
      expect(Math.min(width, height)).toBeGreaterThan(1);
    }
  });

  it('show each shop\'s own things', () => {
    const near = (x: number, z: number) => SHOP_PANES.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b)).kind;
    expect([near(-278.7, 133.1), near(-268, 133.7), near(-298.8, 160), near(-270.6, 160.9), near(-249.1, 134.3), near(-280.3, 160.5)])
      .toEqual(['flowers', 'glasses', 'bicycles', 'books', 'pups', 'trophies']);
  });

  it('fit in their sheet without touching, on phones too', () => {
    for (const sheet of [1536, 3072]) {
      const { scale, places } = layOut(SHOP_PANES, sheet);
      expect(scale).toBeGreaterThan(sheet / 40);
      places.forEach((a, i) => {
        const w = SHOP_PANES[i].width * scale, h = SHOP_PANES[i].height * scale;
        expect(a.x + w < sheet && a.y + h < sheet).toBe(true);
        for (const [j, b] of places.entries()) if (j > i) expect(a.x + w < b.x || b.x + SHOP_PANES[j].width * scale < a.x || a.y + h < b.y || b.y + SHOP_PANES[j].height * scale < a.y).toBe(true);
      });
    }
  });
});
