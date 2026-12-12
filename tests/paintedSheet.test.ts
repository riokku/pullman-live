import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHEET_GRID, SHEET_GUTTER, SHEET_SIZE, SWATCH_BASE, SWATCHES, swatchOf, swatchSquare } from '../src/paintedSheet';
import { LAMP, PAINTED } from '../src/paintedAtlas';

describe('the shared painted sheet', () => {
  it("picks a tile from the end of a material's name", () => {
    expect(swatchOf('bryan_hall_wall_paint_brick')).toBe(0);
    expect(swatchOf('bryan_hall_roof_paint_slate')).toBe(SWATCHES.indexOf('slate'));
    expect(swatchOf('bryan_hall_brick')).toBeNull();
    expect(swatchOf('bryan_hall_paint_nothing')).toBeNull();
  });

  it('keeps its first tiles where they are, so models made earlier still find theirs', () => {
    expect(SWATCHES.slice(0, 8)).toEqual(['brick', 'stone', 'trim', 'slate', 'flat_roof', 'glass', 'iron', 'wood']);
  });

  it('numbers tiled surfaces past the picture and lamp marks', () => {
    expect(SWATCH_BASE).toBeGreaterThan(Math.max(PAINTED, LAMP));
  });

  it('has room on the sheet for every tile', () => {
    expect(SWATCHES.length).toBeLessThanOrEqual(SHEET_GRID * SHEET_GRID);
  });

  it("finds each tile's own square inside its cell, leaving the wrapped border out", () => {
    const cell = SHEET_SIZE / SHEET_GRID;
    expect(swatchSquare(0)).toEqual({ left: SHEET_GUTTER / SHEET_SIZE, top: SHEET_GUTTER / SHEET_SIZE, size: (cell - 2 * SHEET_GUTTER) / SHEET_SIZE });
    const sixth = swatchSquare(5);
    expect(sixth.left).toBeCloseTo((cell + SHEET_GUTTER) / SHEET_SIZE);
    expect(sixth.top).toBeCloseTo((cell + SHEET_GUTTER) / SHEET_SIZE);
  });

  it('lists the same tiles, in the same order, as the script that paints the sheet', () => {
    const script = readFileSync(new URL('../docs/painting/painted_sheet.py', import.meta.url), 'utf8');
    const listed = [...script.slice(script.indexOf('SWATCHES = [')).split(']')[0].matchAll(/\('(\w+)'/g)].map((m) => m[1]);
    expect(listed).toEqual([...SWATCHES]);
  });
});
