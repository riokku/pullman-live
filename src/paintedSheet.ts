/**
 * The shared painted sheet (decision 0010): small seamless painted tiles (bricks, cut stone, plain
 * trim, slates and so on) that any storybook model can repeat over its surfaces. One sheet serves
 * the whole town, so painting more buildings costs no more pictures.
 *
 * A model's material picks a tile by its name: `<anything>_paint_<tile>`, for example
 * `thompson_hall_wall_paint_brick`. The model's texture positions then count tiles (1 = one tile),
 * and its vertex colours carry the painted light and weathering. The tile itself is a brightness
 * around mid-grey: the surface's colour is multiplied by twice the tile, so one brick tile serves
 * red, cream and brown brick alike.
 *
 * The sheet is painted by `docs/painting/painted_sheet.py`.
 */

/** The tiles, in their order on the sheet. Must match SWATCHES in docs/painting/painted_sheet.py. Only add to the end. */
export const SWATCHES = ['brick', 'stone', 'trim', 'slate', 'flat_roof', 'glass', 'iron', 'wood', 'siding', 'shingle'] as const;
export type Swatch = (typeof SWATCHES)[number];

/** A material whose name has this, then a tile's name, at its end is painted with that tile. */
export const SWATCH_MARK = '_paint_';

/**
 * How a vertex on a tiled surface is marked in the `painted` attribute: this plus the tile's
 * number. (1 and 2 are a landmark's own picture and a lamp; see paintedAtlas.ts.)
 */
export const SWATCH_BASE = 3;

/** Where the sheet is served from. */
export const SHEET_URL = 'models/painted_sheet.jpg';
/** The sheet's size in pixels, its tiles per row, and the wrapped border around each tile. */
export const SHEET_SIZE = 1024;
export const SHEET_GRID = 4;
export const SHEET_GUTTER = 16;

/**
 * Glass on a tiled surface glows at night only if its colour is at least this blue: models paint
 * lit rooms in the usual teal glass (about 0.06, 0.16, 0.2) and dark rooms in a darker teal.
 */
export const LIT_GLASS_BLUE = 0.125;

/** The tile a material is painted with, as its number on the sheet; null if it isn't tiled. */
export function swatchOf(materialName: string): number | null {
  const at = materialName.lastIndexOf(SWATCH_MARK);
  if (at < 0) return null;
  const index = SWATCHES.indexOf(materialName.slice(at + SWATCH_MARK.length) as Swatch);
  return index < 0 ? null : index;
}

/** A tile's own square on the sheet (its border left out), as fractions of the sheet: left, top and size. */
export function swatchSquare(index: number): { left: number; top: number; size: number } {
  const cell = SHEET_SIZE / SHEET_GRID;
  const column = index % SHEET_GRID;
  const row = Math.floor(index / SHEET_GRID);
  return {
    left: (column * cell + SHEET_GUTTER) / SHEET_SIZE,
    top: (row * cell + SHEET_GUTTER) / SHEET_SIZE,
    size: (cell - 2 * SHEET_GUTTER) / SHEET_SIZE,
  };
}

/**
 * The shader lines that paint a tiled surface (run where `vPainted` marks one). They repeat the
 * tile with `fract`, and fade it to plain mid-grey where it would be only a few pixels across, so
 * far walls don't shimmer and the blurred sheet never bleeds a neighbouring tile in.
 */
export function swatchShader(): string {
  const cell = SHEET_SIZE / SHEET_GRID;
  const tile = cell - 2 * SHEET_GUTTER;
  const glass = SWATCHES.indexOf('glass');
  return `
  float swatch = floor(vPainted - ${SWATCH_BASE.toFixed(1)} + 0.5);
  vec2 swatchCell = vec2(mod(swatch, ${SHEET_GRID.toFixed(1)}), floor(swatch / ${SHEET_GRID.toFixed(1)}));
  vec2 swatchStep = vec2(${(tile / SHEET_SIZE).toFixed(6)});
  vec2 swatchUv = (swatchCell * ${cell.toFixed(1)} + ${SHEET_GUTTER.toFixed(1)}) / ${SHEET_SIZE.toFixed(1)} + fract(vPaintedUv) * swatchStep;
  vec2 swatchDx = dFdx(vPaintedUv) * swatchStep;
  vec2 swatchDy = dFdy(vPaintedUv) * swatchStep;
  float swatchTexels = max(length(swatchDx), length(swatchDy)) * ${SHEET_SIZE.toFixed(1)};
  picture = mix(textureGrad(uPaintedSheet, swatchUv, swatchDx, swatchDy).rgb, vec3(0.5), smoothstep(3.0, 10.0, swatchTexels));
  diffuseColor.rgb *= picture * 2.0;
  paintedGlass = (1.0 - step(0.5, abs(swatch - ${glass.toFixed(1)}))) * step(${LIT_GLASS_BLUE.toFixed(3)}, vColor.b);`;
}
