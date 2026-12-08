import { describe, expect, it } from 'vitest';
// @ts-expect-error: plain JavaScript build tool, no type declarations
import { encodeHeights } from '../tools/terrain-codec.mjs';
import { decodeHeights } from '../src/terrainCodec';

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
});
