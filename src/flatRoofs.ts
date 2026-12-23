import type { Point } from './houseKit';

/**
 * The flat roofs of the shops, offices, schools and halls (decision 0212): long sheets of roofing
 * laid side by side with their seams showing, whole stretches laid at another time in another
 * shade, and small patches where one was mended.
 *
 * Like the houses' roof tiles they're worked out by the graphics card, so the biggest roof costs no
 * more triangles than a plain one. The seams thin out with distance and the broad stretches stay,
 * so a roof reads from the map without shimmering. Goes after FOUNDATION_PARS, whose `footCover`,
 * and ROOF_TILE_PARS, whose hash and noise, it uses.
 */

/** How a corner on such a roof is marked in the `painted` attribute: between the shared sheet's tiles and the houses' bases. */
export const FLAT_ROOF_MARK = 50;

/** One sheet of roofing: how wide, and how long before the next begins (metres). */
export const SHEET = { width: 3.2, length: 14 } as const;
/** Each roof starts at its own place in the pattern, one of this many. */
const PLACES = 61;

/** Where a spot on a roof falls in the pattern (metres): along the building's longest wall and across it, from its first corner. */
export function flatRoofUv([x, z]: Point, [x0, z0]: Point, dir: Point, seed: number): Point {
  const dx = x - x0, dz = z - z0, shift = (Math.abs(Math.trunc(seed)) % PLACES) * SHEET.width * 5;
  return [dx * dir[0] + dz * dir[1] + shift, dz * dir[0] - dx * dir[1] + shift];
}

export const FLAT_ROOF_PARS = `
// A flat roof at p: metres along the building and across it. Multiplies the roof's colour.
vec3 flatRoof(vec2 p) {
  vec2 px = max(fwidth(p), vec2(1e-4));
  float size = max(px.x, px.y);
  float sheet = floor(p.y / ${SHEET.width.toFixed(1)});
  // Broad stretches, five sheets wide and of uneven lengths, laid at different times.
  float strip = floor(sheet / 5.0);
  float run = p.x / 27.0 + roofHash(vec2(strip, 3.0));
  float laid = roofHash(vec2(floor(run), strip + 50.0));
  float shade = laid < 0.3 ? 0.86 : laid < 0.7 ? 0.96 : 1.06;
  vec3 c = vec3(shade) * mix(vec3(0.97, 1.0, 1.04), vec3(1.05, 1.0, 0.93), roofHash(vec2(floor(run), strip + 90.0)));
  // Weather: soft stains where the rain stands.
  float stain = roofNoise(p * 0.11 + 5.0) * 0.65 + roofNoise(p * 0.37 + 11.0) * 0.35;
  c *= 1.0 - 0.2 * smoothstep(0.5, 0.78, stain);
  c *= 0.95 + 0.1 * roofNoise(p * 0.06 + 31.0);

  // Each sheet a touch different, with a seam along it and across its ends.
  float near = 1.0 - smoothstep(0.5, 1.6, size);
  float along = p.x / ${SHEET.length.toFixed(1)} + roofHash(vec2(sheet, 7.0));
  c *= 1.0 + (roofHash(vec2(floor(along), sheet)) - 0.5) * 0.1 * near;
  float toSide = (0.5 - abs(fract(p.y / ${SHEET.width.toFixed(1)}) - 0.5)) * ${SHEET.width.toFixed(1)};
  float toEnd = (0.5 - abs(fract(along) - 0.5)) * ${SHEET.length.toFixed(1)};
  float seam = max(footCover(-0.07, 0.07, toSide, px.y), footCover(-0.06, 0.06, toEnd, px.x));
  // The upper sheet's edge catches the light beside its shadow.
  float lit = footCover(0.07, 0.19, fract(p.y / ${SHEET.width.toFixed(1)}) * ${SHEET.width.toFixed(1)}, px.y);
  c *= 1.0 + 0.12 * lit * near;
  c *= 1.0 - 0.3 * seam;

  // Here and there a mended patch, with a darker edge.
  vec2 grid = floor(p / 11.0), spot = (fract(p / 11.0) - 0.5) * 11.0;
  if (roofHash(grid + 13.0) < 0.3) {
    spot -= (vec2(roofHash(grid + 21.0), roofHash(grid + 34.0)) - 0.5) * 5.0;
    vec2 beyond = abs(spot) - vec2(0.8 + 1.7 * roofHash(grid + 41.0), 0.7 + 1.0 * roofHash(grid + 52.0));
    float out_ = max(beyond.x, beyond.y);
    float patch_ = 1.0 - smoothstep(-0.5 * size, 0.5 * size + 0.01, out_);
    float edge = footCover(-0.09, 0.05, out_, size);
    c *= mix(1.0, roofHash(grid + 63.0) < 0.6 ? 0.84 : 1.1, patch_ * near) * (1.0 - 0.22 * edge * near);
  }
  return c;
}`;
