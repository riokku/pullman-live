import * as THREE from 'three';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';

/**
 * The hand-painted finish on the concrete and stone beside the streets (decision 0190): curbs,
 * walls, and the retaining walls' caps are cast in lengths with a joint between, each length its
 * own tone, with a worn pale top edge, a damp foot, the odd chip and a little moss. Where one
 * stands tall enough to be a wall, its face shows the marks of the boards it was cast against
 * under a plain cap. 1 unit = 1 m.
 *
 * The shader needs to know where on the concrete each point is. World position alone can't say
 * how far along a bending curb it is, so each corner carries it, as `aCast`:
 *
 * - x: how far along the piece (m), from a different start for each piece;
 * - y: where round the cross-section: on the front, how far below the top (m, positive); across
 *   the top, 0 at the front edge to -1 at the back; on the back, -1 less how far below the top;
 * - z: how tall that face is above the ground in front of it (m).
 *
 * Goes with `paintedFinish`, whose noise it uses.
 */

/** A curb or wall standing at least this tall is a wall: board-marked, with a cap (m)... */
const WALL_FROM = 0.55;
/** ...and fully so by this height. */
const WALL_BY = 0.75;
/** Pieces start at different places along the pattern, up to this far in (m), so no two match. */
const START_WITHIN = 500;

type Corner = readonly number[];

/** Where along the pattern a piece starting at (x, z) begins (m): the same for every visitor. */
export function castStart(x: number, z: number): number {
  const mixed = (x * 12.9898 + z * 78.233) % START_WITHIN;
  return mixed < 0 ? mixed + START_WITHIN : mixed;
}

/** How far below the ground a cross-section's front and back feet reach (m). */
export interface Sink { front: number; back: number }

/** The `aCast` of a cross-section's four corners: front foot, front top, back top, back foot. */
export function castSection(corners: readonly Corner[], along: number, sink: Sink): number[][] {
  const front = corners[1][1] - corners[0][1], back = corners[2][1] - corners[3][1];
  return [
    [along, front, front - sink.front], [along, 0, front - sink.front],
    [along, -1, back - sink.back], [along, -1 - back, back - sink.back],
  ];
}

/**
 * Sweeps curbs and walls along a line, as `Sweep` does, laying `aCast` along them. Neighbouring
 * faces share their corners (they're lit flat, so they can), which takes less than half the
 * memory of `Sweep`'s separate triangles: the curbs are the town's longest shapes.
 */
export class ConcreteSweep {
  private readonly positions: number[] = [];
  private readonly casts: number[] = [];
  private readonly index: number[] = [];

  /**
   * @param sections each point's front foot, front top, back top and back foot, or null for a gap
   * @param closeFrom close a piece's ends where either face stands at least this tall (m)
   */
  add(sections: readonly (readonly Corner[] | null)[], sink: Sink, closeFrom = 0): void {
    let along = 0, first = 0;
    sections.forEach((section, i) => {
      if (!section) return;
      const before = i > 0 ? sections[i - 1] : null, after = sections[i + 1] ?? null;
      if (!before && !after) return;
      const [x, , z] = section[1];
      along = before ? along + Math.hypot(x - before[1][0], z - before[1][2]) : castStart(x, z);
      const previous = first;
      first = this.corners(section, castSection(section, along, sink));
      if (before) for (let k = 0; k < 3; k++) this.face(previous + k, previous + k + 1, first + k + 1, first + k);
      if (!before || !after) this.closeEnd(section, along, sink, closeFrom, !before);
    });
  }

  /** One flat face over a piece's end, down to its lower foot, painted as a face of its own. */
  private closeEnd([foot, top, backTop, backFoot]: readonly Corner[], along: number, sink: Sink, closeFrom: number, start: boolean): void {
    const low = Math.min(foot[1], backFoot[1]);
    const depth = Math.max(top[1], backTop[1]) - low;
    const height = depth - (low === foot[1] ? sink.front : sink.back);
    if (height < closeFrom) return;
    const across = along + Math.hypot(backTop[0] - top[0], backTop[2] - top[2]);
    const a = this.corners(
      [[foot[0], low, foot[2]], top, backTop, [backFoot[0], low, backFoot[2]]],
      [[along, depth, height], [along, 0, height], [across, 0, height], [across, depth, height]],
    );
    if (start) this.face(a + 3, a + 2, a + 1, a);
    else this.face(a, a + 1, a + 2, a + 3);
  }

  /** Adds corners, and says where the first of them is. */
  private corners(positions: readonly Corner[], casts: readonly Corner[]): number {
    const first = this.positions.length / 3;
    for (const p of positions) this.positions.push(p[0], p[1], p[2]);
    for (const c of casts) this.casts.push(c[0], c[1], c[2]);
    return first;
  }

  private face(a: number, b: number, c: number, d: number): void {
    this.index.push(a, b, c, a, c, d);
  }

  build(material: THREE.Material, name: string): THREE.Mesh {
    const mesh = new THREE.Mesh(this.geometry(), material);
    mesh.name = name;
    return mesh;
  }

  geometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('aCast', new THREE.Float32BufferAttribute(this.casts, 3));
    geometry.setIndex(this.index);
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** Declares what both finishes use; `castLine` is how much of a pixel a line covers, so lines thin out far off instead of shimmering. */
const DECLARE = `
varying vec3 vCast;
uniform float uCastSnow;
float castLine(float away, float halfWidth, float px) {
  return max(0.0, min(halfWidth, away + 0.5 * px) - max(-halfWidth, away - 0.5 * px)) / px;
}`;

/** Reads `vCast`: how far along and below the top this is, how big a pixel is there, and how much detail to show. */
const placed = (width: number) => `
  float along = vCast.x;
  float depth = max(vCast.y, -1.0 - vCast.y);
  float face = step(0.0, depth);
  // Across the top, depth is how far in from the nearer edge, below zero.
  if (depth < 0.0) depth *= ${width.toFixed(3)};
  float up = max(0.0, vCast.z - depth);
  vec2 px = max(fwidth(vec2(along, depth)), vec2(1e-4));
  float broad = 1.0 - smoothstep(0.5, 1.6, max(px.x, px.y));
  float fine = 1.0 - smoothstep(0.04, 0.2, max(px.x, px.y));`;

/** The damp foot, uneven along it, with moss in patches just above the ground. */
const FOOT = `
    float reach = max(min(vCast.z * 0.55, 0.24) * (0.6 + 0.8 * storyNoise(vec2(along * 0.9, 2.3))), 0.02);
    float damp = face * (1.0 - smoothstep(0.0, reach, up));
    c *= mix(vec3(1.0), vec3(0.6, 0.62, 0.64), damp * broad);
    float moss = face * (1.0 - smoothstep(0.0, reach * 1.7, up)) * smoothstep(0.6, 0.78, storyNoise(vec2(along * 0.33, 14.2)));
    float tufts = storyNoise(vec2(along * 6.0 + depth * 3.0, depth * 11.0)) * 0.55 + storyNoise(vec2(along * 19.0 - depth * 9.0, depth * 27.0 + 7.0)) * 0.45;
    c = mix(c, vec3(0.2, 0.24, 0.1), moss * smoothstep(0.35, 0.7, tufts) * 0.5 * fine);`;

function patchCast(material: THREE.Material, name: string, paint: string): void {
  patchShader(material, name, (shader) => {
    shader.uniforms.uCastSnow = SNOW_UNIFORM;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aCast;\nvarying vec3 vCast;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCast = aCast;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${DECLARE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{${paint}\n}`);
  });
}

/**
 * Paints a material as concrete cast in lengths `length` long, `width` wide on top, with snow
 * lying along the top when it snows (decision 0195). The latest change to a material is painted
 * first, so call it after `paintedFinish`: its brush strokes then go over it.
 */
export function paintedConcrete(material: THREE.Material, { length, width }: { length: number; width: number }): void {
  patchCast(material, `painted-concrete-${length}-${width}`, `${placed(width)}
  if (broad > 0.0) {
    vec3 c = diffuseColor.rgb;
    float piece = floor(along / ${length.toFixed(3)});
    float wall = face * smoothstep(${WALL_FROM.toFixed(2)}, ${WALL_BY.toFixed(2)}, vCast.z);
    // Each length its own tone, a little warmer or cooler, with soft stains over it.
    c *= 1.0 + (storyHash(vec2(piece, 3.0)) - 0.55) * 0.2 * broad;
    c *= mix(vec3(1.0), mix(vec3(1.03, 1.0, 0.95), vec3(0.96, 1.0, 1.03), storyHash(vec2(piece, 8.0))), broad);
    c *= 1.0 + (storyNoise(vec2(along * 1.7, depth * 3.0 + 5.0)) - 0.5) * 0.18 * fine;
    if (wall > 0.0) {
      // Below a plain cap, the marks of the boards it was cast against, and rain streaks.
      float below = depth - 0.12;
      float under = wall * smoothstep(-0.5 * px.y, 0.5 * px.y, below);
      float board = floor(below / 0.19);
      float toEdge = (0.5 - abs(fract(below / 0.19) - 0.5)) * 0.19;
      float boards = 1.0 - smoothstep(0.05, 0.18, px.y);
      c *= 1.0 - 0.1 * under;
      c *= 1.0 + (storyHash(vec2(board, piece + 21.0)) - 0.5) * 0.16 * under * boards;
      c *= 1.0 - 0.3 * castLine(toEdge, 0.009, px.y) * under;
      c *= 1.0 + (storyNoise(vec2(along * 1.4, depth * 26.0)) - 0.5) * 0.14 * under * (1.0 - smoothstep(0.01, 0.04, px.y));
      c *= 1.0 - 0.2 * under * fine * smoothstep(0.55, 0.85, storyNoise(vec2(along * 4.5, depth * 0.7 + 31.0)));
      // The cap's shadow.
      c *= 1.0 - 0.35 * castLine(abs(below - 0.015), 0.015, px.y) * wall;
    }${FOOT}
    // The top edge worn pale, unevenly.
    float worn = 1.0 - smoothstep(0.0, 0.025 + 0.035 * storyNoise(vec2(along * 2.6, 40.0)), abs(depth));
    c = mix(c, min(c * 1.12 + 0.03, vec3(0.95)), worn * (1.0 - smoothstep(0.03, 0.12, px.y)));
    // The odd chip knocked out of it, in different places along the front edge and the back.
    float chipCell = floor(along / 1.7);
    float edge = 17.0 * step(vCast.y, -0.5);
    float chipSize = storyHash(vec2(chipCell, 51.0 + edge));
    if (chipSize > 0.66 && fine > 0.0) {
      vec2 size = vec2(0.05 + 0.2 * (chipSize - 0.66), 0.03 + 0.05 * (chipSize - 0.66));
      float middle = (chipCell + 0.2 + 0.6 * storyHash(vec2(chipCell, 57.0 + edge))) * 1.7;
      float away = length(vec2(along - middle, depth) / size) + (storyNoise(vec2(along * 40.0, depth * 40.0)) - 0.5) * 0.5;
      float soft = clamp(max(px.x / size.x, px.y / size.y), 0.08, 1.0);
      c *= 1.0 - 0.3 * (1.0 - smoothstep(1.0 - soft, 1.0 + soft, away)) * fine;
    }
    // The joint between lengths, its edges rounded and pale.
    float toJoint = (0.5 - abs(fract(along / ${length.toFixed(3)}) - 0.5)) * ${length.toFixed(3)};
    c *= 1.0 + 0.07 * (1.0 - smoothstep(0.03, 0.09, toJoint)) * fine;
    c *= 1.0 - 0.5 * castLine(toJoint, 0.014, px.x);
    diffuseColor.rgb = c;
  }
  if (uCastSnow > 0.5) {
    // Snow along the top, hanging a little way over the edges, unevenly, and knocked off here and there.
    float lip = 0.02 + 0.09 * storyNoise(vec2(along * 3.1, 70.0 + 9.0 * step(vCast.y, -0.5)));
    float lying = 1.0 - smoothstep(lip - 0.5 * px.y - 0.006, lip + 0.5 * px.y + 0.006, depth);
    lying *= mix(0.8, smoothstep(0.1, 0.24, storyNoise(vec2(along * 0.8, depth * 4.0 + 80.0))), broad);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), 0.92 * lying);
  }`);
}

/** Weathers a wall already painted with stones: a damp, mossy foot, shade under the cap, and stretches of lighter and darker stone. */
export function weatheredStone(material: THREE.Material): void {
  patchCast(material, 'weathered-stone', `${placed(1)}
  if (broad > 0.0) {
    vec3 c = diffuseColor.rgb;
    c *= 1.0 + (storyNoise(vec2(along * 0.45, depth * 1.2 + 60.0)) - 0.5) * 0.3 * broad;${FOOT}
    c *= 1.0 - 0.35 * (1.0 - smoothstep(0.02, 0.1, depth)) * (1.0 - smoothstep(0.05, 0.2, px.y));
    diffuseColor.rgb = c;
  }`);
}
