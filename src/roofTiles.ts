/**
 * Roof tiles on the storybook houses (decision 0175): chunky, round-ended tiles in staggered
 * rows, each its own shade, with a row of caps along the ridge and a little moss.
 *
 * They're drawn by the graphics card rather than read from the painted sheet, so they stay crisp
 * from the driving seat, never repeat across a roof, and cost no picture. Bigger than real ones
 * (a real shingle row is about 15 cm), so you can see them from the map.
 */

/** A tile's width, and how much of it shows below the row above (metres). */
export const ROOF_TILE = { width: 0.6, row: 0.5 } as const;
/** How far down each side the ridge's caps reach (metres). */
const CAP = 0.24;
/** The tiles melt into plain painted roof where a pixel covers from this much to this much roof (metres), so the far town doesn't shimmer. */
const FADE = { from: 0.16, gone: 0.42 } as const;
/** Each roof starts at its own place in the pattern, so no two match: one of this many places. */
const PLACES = 97;

/**
 * How far along the pattern (metres) a house's roof starts. Whole pairs of tiles, so the ridge's
 * middle always falls at the same place in a tile.
 */
export function roofTileShift(seed: number): number {
  return (Math.abs(Math.trunc(seed)) % PLACES) * ROOF_TILE.width * 2;
}

/** Helpers for the shader below; goes with its declarations. */
export const ROOF_TILE_PARS = `
// Without sin(), so it's the same on every phone.
float roofHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float roofNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(roofHash(i), roofHash(i + vec2(1.0, 0.0)), f.x), mix(roofHash(i + vec2(0.0, 1.0)), roofHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// The painted roof at p: metres along the ridge, and metres down the slope from it. The paler the roof's own
// colour, the more its tiles match: a difference that suits a dark roof makes a pale one look patched.
vec3 roofTiles(vec2 p, vec3 colour) {
  float varied = 1.0 - 0.65 * smoothstep(0.3, 0.55, dot(colour, vec3(0.3, 0.59, 0.11)));
  vec2 dx = dFdx(p), dy = dFdy(p);
  float px = max(length(dx), length(dy));
  float near = 1.0 - smoothstep(${FADE.from}, ${FADE.gone}, px);
  // Weathered patches, broad enough to see from anywhere.
  float weather = roofNoise(p * vec2(0.35, 0.6) + 3.7);
  vec3 plain = vec3(0.9 + 0.2 * weather);
  if (near <= 0.0) return plain;
  float soft = px / ${ROOF_TILE.row} + 0.03;
  float row = floor(p.y / ${ROOF_TILE.row});
  float down = fract(p.y / ${ROOF_TILE.row});
  float along = p.x / ${ROOF_TILE.width.toFixed(1)} + 0.5 * mod(row, 2.0) + (roofHash(vec2(row, 5.0)) - 0.5) * 0.16;
  float side = abs(fract(along) * 2.0 - 1.0);
  // Each tile ends in a round lip, some hanging a touch lower; past it the row beneath shows, in its shadow.
  float own = roofHash(vec2(floor(along), row));
  float lip = 0.94 - 0.3 * side * side * side + (own - 0.5) * 0.07;
  float beneath = smoothstep(lip - soft * 0.5, lip + soft * 0.5, down);
  float under = roofHash(vec2(floor(along + 0.5 - mod(row, 2.0)), row + 1.0));
  // Bright along the lip where it catches the sun, dark where it tucks in under the row above.
  float shade = 1.0 + 0.4 * (own - 0.5) * varied;
  shade *= mix(0.68, 1.0, smoothstep(0.0, 0.3, down));
  shade *= 1.0 + 0.24 * smoothstep(lip - 0.26, lip - 0.08, down);
  shade *= 1.0 - 0.38 * smoothstep(0.97 - soft, 1.0, side);
  shade = mix(shade, 0.42 + 0.12 * under, beneath);
  // Some tiles are warmer, some cooler.
  vec3 tint = mix(vec3(0.92, 0.98, 1.09), vec3(1.09, 1.0, 0.9), roofHash(vec2(floor(along) + 31.0, row)));
  tint = mix(vec3(1.0), tint, varied);
  vec3 tiled = tint * shade * (0.93 + 0.2 * weather);
  // Moss creeps in where it's weathered most.
  float moss = smoothstep(0.7, 0.86, roofNoise(p * vec2(0.7, 0.9) + 21.0) * 0.8 + 0.25 * own) * (1.0 - beneath);
  tiled = mix(tiled, tiled * vec3(0.62, 0.98, 0.72), moss * 0.7 * varied);
  // The ridge's caps: short, round pieces laid end to end, with a shadow under their edge.
  float cap = 1.0 - smoothstep(${CAP} - px * 0.5, ${CAP} + px * 0.5 + 0.01, p.y);
  float joint = abs(fract(p.x / 0.75) * 2.0 - 1.0);
  float capShade = (1.02 + 0.18 * roofHash(vec2(floor(p.x / 0.75), 71.0))) * (1.0 - 0.45 * smoothstep(0.88 - px, 0.97, joint)) * mix(1.1, 0.85, p.y / ${CAP});
  tiled *= mix(0.6, 1.0, smoothstep(${CAP}, ${CAP} + 0.16, p.y));
  tiled = mix(tiled, vec3(capShade), cap);
  return mix(plain, tiled, near);
}`;
