import { describe, expect, it } from 'vitest';
// @ts-expect-error: plain JavaScript build tool, no type declarations
import { encodeHeights, toPng } from '../tools/terrain-codec.mjs';
import { decodeHeights, readGreyscalePng } from '../src/terrainCodec';

describe('terrain height packing', () => {
  it('gives back exactly the heights it was given', () => {
    const cols = 37, rows = 23;
    const heights = new Uint16Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Smooth hills plus some sharp jumps (like a cliff or a river bank).
        heights[r * cols + c] = Math.round(6000 + 3000 * Math.sin(c / 5) * Math.cos(r / 7) + (c === 20 ? 4000 : 0) + ((r * 31 + c * 17) % 13));
      }
    }
    heights[0] = 0;
    heights[5] = 13300;
    const packed: Uint8Array = encodeHeights(heights, cols);
    expect(Array.from(decodeHeights(packed, cols))).toEqual(Array.from(heights));
  });

  it('survives being wrapped in a PNG', async () => {
    const cols = 50;
    const heights = new Uint16Array(cols * 40).map((_, i) => (i * 7919) % 13300);
    const png: Uint8Array = await toPng(encodeHeights(heights, cols), cols);
    const file = png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer;
    expect(Array.from(decodeHeights(await readGreyscalePng(file), cols))).toEqual(Array.from(heights));
  });
});
