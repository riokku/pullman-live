import type * as THREE from 'three';
import { patchShader } from './shaderPatch';

/**
 * Painted hills: the Palouse's rolling slopes are painted the way the
 * buildings and trees are (decision 0010), not just lit:
 *
 * - slopes facing the painted sun (from the south-west, as the painted
 *   shadows fall) are warmer and lighter, slopes facing away cooler and
 *   bluer, in soft bands like brush work;
 * - crests are a little paler and yellower, as sun-bleached grass is, and
 *   hollows and gullies a deeper, richer green.
 *
 * It works on every bit of ground (fields, lawns and paths alike) and with
 * the seasons' colours, so the hills keep their shape in every season and
 * under snow.
 */

/** Where the painted light comes from: the south-west, as for the painted shadows (`SHADOW_DIRECTION`). */
export const HILL_LIGHT = { x: -0.45, y: 0.75, z: 0.55 };

/** The two sizes of hollow and crest looked for, in grid cells (each `step` metres): small gullies and broad valleys. */
const HOLLOW_REACH = [3, 8] as const;

/**
 * How hollow each point of a height grid is (metres): how far the ground
 * around it, at two sizes, lies above it. Positive in hollows and gullies,
 * negative on crests and ridges, about 0 on flat ground and even slopes.
 */
export function hollowness(heights: ArrayLike<number>, cols: number, rows: number): Float32Array {
  const out = new Float32Array(cols * rows);
  const at = (c: number, r: number) => heights[Math.min(rows - 1, Math.max(0, r)) * cols + Math.min(cols - 1, Math.max(0, c))];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const here = at(c, r);
      let total = 0;
      for (const k of HOLLOW_REACH) {
        const around = (at(c - k, r) + at(c + k, r) + at(c, r - k) + at(c, r + k)) * 0.15
          + (at(c - k, r - k) + at(c + k, r - k) + at(c - k, r + k) + at(c + k, r + k)) * 0.1;
        total += around - here;
      }
      out[r * cols + c] = total / HOLLOW_REACH.length;
    }
  }
  return out;
}

/** Paints the hills on the ground's material; its geometry needs an `aHollow` attribute (from `hollowness`). */
export function paintHills(material: THREE.Material): void {
  patchShader(material, 'painted-hills', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aHollow;\nvarying float vHollow;\nvarying vec3 vHillNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHollow = aHollow;\nvHillNormal = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHollow;\nvarying vec3 vHillNormal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 n = normalize(vHillNormal);
  vec3 light = normalize(vec3(${HILL_LIGHT.x}, ${HILL_LIGHT.y}, ${HILL_LIGHT.z}));
  // How much more (or less) this slope faces the painted sun than flat ground does.
  float facing = dot(n, light) - light.y;
  // Soft bands, as if painted in a few strokes of lighter and darker colour.
  float banded = facing * 2.2;
  banded = floor(banded * 3.0 + 0.5) / 3.0 * 0.55 + banded * 0.45;
  float sunny = clamp(banded, 0.0, 1.0);
  float shady = clamp(-banded, 0.0, 1.0);
  vec3 c = diffuseColor.rgb;
  c *= mix(vec3(1.0), vec3(1.12, 1.07, 0.9), sunny);
  c *= mix(vec3(1.0), vec3(0.8, 0.88, 1.04), shady);
  // Pale, yellower crests and deep green hollows.
  float hollow = smoothstep(0.2, 2.5, vHollow);
  float crest = smoothstep(0.2, 2.0, -vHollow);
  c *= mix(vec3(1.0), vec3(0.86, 0.95, 0.88), hollow);
  c *= mix(vec3(1.0), vec3(1.07, 1.05, 0.92), crest);
  diffuseColor.rgb = c;
}`);
  });
}
