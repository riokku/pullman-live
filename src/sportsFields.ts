import * as THREE from 'three';
import type { FlatPoints, MapData, SportKind } from './data';
import { groundPatch } from './groundPatch';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';

/**
 * The sports fields OpenStreetMap lists, laid over the ground as crisp patches with their own
 * surface and lines, painted to scale in the shader: mown stripes and white lines on soccer and
 * football fields, a dirt infield and foul lines on baseball diamonds, green courts with their
 * lines for tennis and pickleball, lined asphalt for basketball, sand for volleyball and a red
 * oval with lanes for the running track. Before, every pitch was one flat green with a thin,
 * blurry white edge in the ground's picture. See docs/decisions/0061-sports-fields.md.
 */

/** The kinds, in the order the shader numbers them. */
export const SPORT_KINDS: readonly SportKind[] = ['soccer', 'football', 'baseball', 'tennis', 'pickleball', 'basketball', 'volleyball', 'track', 'sand', 'tartan', 'court', 'grass'];

/**
 * Which fields lie on top where they overlap: courts over fields, fields over the track around
 * them, and pickleball courts over the tennis courts they're often painted on.
 */
export const LAYER: Record<SportKind, number> = {
  track: 0, soccer: 1, football: 1, baseball: 1, volleyball: 1, sand: 1, tartan: 1, grass: 1, tennis: 2, basketball: 2, court: 2, pickleball: 3,
};
/** How far above the ground the lowest layer floats (metres), and how much higher each layer above it. */
const LIFT = 0.025;
const LAYER_STEP = 0.006;

/**
 * Where a field's lines are painted from: its middle (or home plate, for baseball), the way it
 * points (a unit vector along its length, or down the middle of the diamond from home), and its
 * length and width (metres). For baseball, `length` is how far the field reaches from home.
 */
export interface FieldFrame {
  x: number;
  z: number;
  dx: number;
  dz: number;
  length: number;
  width: number;
  kind: SportKind;
}

type Point = [number, number];

function ringPoints(ring: FlatPoints): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < ring.length; i += 2) out.push([ring[i], ring[i + 1]]);
  if (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
  return out;
}

/** The smallest rectangle around the outline, turned to lie along one of its sides: its middle, its long way and its size. */
export function fieldRectangle(ring: FlatPoints): Omit<FieldFrame, 'kind'> {
  const pts = ringPoints(ring);
  let best: Omit<FieldFrame, 'kind'> & { area: number } = { x: 0, z: 0, dx: 1, dz: 0, length: 0, width: 0, area: Infinity };
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.01) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of pts) {
      const u = x * ux + z * uz, v = -x * uz + z * ux;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const area = (u1 - u0) * (v1 - v0);
    if (area >= best.area) continue;
    const um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
    const x = um * ux - vm * uz, z = um * uz + vm * ux;
    // Lengthways along the longer side.
    best = u1 - u0 >= v1 - v0
      ? { x, z, dx: ux, dz: uz, length: u1 - u0, width: v1 - v0, area }
      : { x, z, dx: -uz, dz: ux, length: v1 - v0, width: u1 - u0, area };
  }
  const { area: _area, ...frame } = best;
  return frame;
}

/**
 * Home plate on a baseball field: the corner the whole field fans out from. Mapped ballfields
 * are wedges, the foul lines running out from home to the fence, so home is a corner from which
 * the rest of the outline fits in a narrow angle (about a right angle). The ends of the fence
 * can be nearly as sharp, so a corner only counts if both its sides are long and straight (the
 * foul lines, at least a quarter as long as the field reaches), unless no corner has. Null if
 * no corner fits the field within 120°.
 */
export function homePlate(ring: FlatPoints): { x: number; z: number; dx: number; dz: number; reach: number } | null {
  const pts = ringPoints(ring);
  type Corner = { x: number; z: number; dx: number; dz: number; reach: number; span: number; longSides: boolean };
  let best: Corner | null = null;
  for (let i = 0; i < pts.length; i++) {
    const [hx, hz] = pts[i];
    const angles: number[] = [];
    let reach = 0;
    for (let j = 0; j < pts.length; j++) {
      const d = Math.hypot(pts[j][0] - hx, pts[j][1] - hz);
      if (d < 0.5) continue;
      angles.push(Math.atan2(pts[j][1] - hz, pts[j][0] - hx));
      reach = Math.max(reach, d);
    }
    if (angles.length < 2) continue;
    const prev = pts[(i + pts.length - 1) % pts.length], next = pts[(i + 1) % pts.length];
    const longSides = Math.min(Math.hypot(prev[0] - hx, prev[1] - hz), Math.hypot(next[0] - hx, next[1] - hz)) >= reach / 4;
    angles.sort((a, b) => a - b);
    // The widest gap between neighbouring directions: everything else lies in the arc opposite it.
    let gap = angles[0] + Math.PI * 2 - angles[angles.length - 1], gapEnd = 0;
    for (let k = 1; k < angles.length; k++) {
      if (angles[k] - angles[k - 1] > gap) { gap = angles[k] - angles[k - 1]; gapEnd = k; }
    }
    const span = Math.PI * 2 - gap;
    if (span > (120 * Math.PI) / 180) continue;
    if (best && (best.longSides && !longSides || (best.longSides === longSides && span >= best.span))) continue;
    const middle = angles[gapEnd] + span / 2;
    best = { x: hx, z: hz, dx: Math.cos(middle), dz: Math.sin(middle), reach, span, longSides };
  }
  if (!best) return null;
  return { x: best.x, z: best.z, dx: best.dx, dz: best.dz, reach: best.reach };
}

/** How a pitch's lines are laid out (a baseball field with no clear home plate is drawn as plain grass). */
export function fieldFrame(ring: FlatPoints, kind: SportKind): FieldFrame {
  if (kind === 'baseball') {
    const home = homePlate(ring);
    if (home) return { x: home.x, z: home.z, dx: home.dx, dz: home.dz, length: home.reach, width: home.reach, kind };
    return { ...fieldRectangle(ring), kind: 'grass' };
  }
  return { ...fieldRectangle(ring), kind };
}

/**
 * All the sports fields as one surface. Each point carries where it is on its field
 * (`fieldCoord`: metres along and across, from the frame's middle or home plate) and the field's
 * size and kind (`fieldInfo`: length, width, kind as its place in `SPORT_KINDS`).
 */
export function sportsFieldGeometry(map: Pick<MapData, 'areas'>, terrain: Terrain): THREE.BufferGeometry {
  const positions: number[] = [], coords: number[] = [], info: number[] = [], indices: number[] = [];
  for (const area of map.areas) {
    if (area.k !== 'pitch' || area.p.length < 8) continue;
    const frame = fieldFrame(area.p, area.s ?? 'grass');
    const patch = groundPatch(terrain, area.p);
    const start = positions.length / 3;
    const lift = LIFT + LAYER[frame.kind] * LAYER_STEP;
    const kind = SPORT_KINDS.indexOf(frame.kind);
    for (let v = 0; v < patch.xs.length; v++) {
      const ox = patch.xs[v] - frame.x, oz = patch.zs[v] - frame.z;
      positions.push(patch.xs[v], patch.ys[v] + lift, patch.zs[v]);
      coords.push(ox * frame.dx + oz * frame.dz, -ox * frame.dz + oz * frame.dx);
      info.push(frame.length, frame.width, kind);
    }
    for (const t of patch.triangles) indices.push(start + t);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('fieldCoord', new THREE.Float32BufferAttribute(coords, 2));
  geometry.setAttribute('fieldInfo', new THREE.Float32BufferAttribute(info, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** The colours (as sRGB hex): turf like the map's pitches, clay, court greens and blue, asphalt, sand and a track's red. */
export const FIELD_COLOURS = {
  turf: '#7fbf6a',
  clay: '#c38d5f',
  court: '#5a8f63',
  courtSurround: '#46724f',
  pickleball: '#4f79a6',
  asphalt: '#6e6a66',
  concrete: '#cbc4b6',
  sand: '#e3d0a2',
  tartan: '#b5563f',
} as const;

const glsl = (hex: string) => {
  const c = new THREE.Color(hex);
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
};

/** The shader code that paints a field: its surface, its lines, and whether a spot is grass (for the seasons). */
export function fieldShaderCode(): string {
  const C = FIELD_COLOURS;
  return `
varying vec2 vFieldCoord;
varying vec3 vFieldInfo;
float fieldLine(float d, float w) {
  float fw = max(fwidth(d), 1e-4);
  return (1.0 - smoothstep(w - fw, w + fw, abs(d))) * clamp(w / fw, 0.0, 1.0);
}
float fieldBox(vec2 p, vec2 h) {
  vec2 q = abs(p) - h;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float fieldHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// Lines across the field at x = c, as long as the field is wide (|y| < h).
float fieldCross(vec2 p, float c, float h, float w) { return fieldLine(p.x - c, w) * step(abs(p.y), h + w); }
// Lines along the field at y = c, for |x| < h.
float fieldAlong(vec2 p, float c, float h, float w) { return fieldLine(p.y - c, w) * step(abs(p.x), h + w); }
// Mown stripes: every 5 m across the field, a little lighter and darker.
vec3 fieldTurf(float across) {
  float band = mod(floor(across / 5.0), 2.0);
  return ${glsl(C.turf)} * (0.95 + 0.1 * band);
}
vec3 fieldPaint(vec2 p, vec3 info, out float grass) {
  float L = info.x, W = info.y, kind = floor(info.z + 0.5);
  vec3 white = vec3(0.95);
  float lines = 0.0;
  vec3 c;
  grass = 0.0;
  if (kind < 1.5) {
    // Soccer (0) and football (1): mown stripes and white lines, 1.5 m in from the edge.
    c = fieldTurf(p.x + L * 0.5);
    grass = 1.0;
    float hx = L * 0.5 - 1.5, hy = W * 0.5 - 1.5;
    lines = fieldLine(fieldBox(p, vec2(hx, hy)), 0.06);
    if (kind < 0.5) {
      float s = min(1.0, hy / 34.0);
      lines = max(lines, fieldCross(p, 0.0, hy, 0.06));
      lines = max(lines, fieldLine(length(p) - 9.15 * s, 0.06));
      lines = max(lines, 1.0 - step(0.2, length(p)));
      float pd = 16.5 * s, pw = 20.16 * s, gd = 5.5 * s, gw = 9.16 * s;
      vec2 q = vec2(hx - abs(p.x), p.y);
      lines = max(lines, fieldLine(fieldBox(q - vec2(pd * 0.5, 0.0), vec2(pd * 0.5, pw)), 0.06));
      lines = max(lines, fieldLine(fieldBox(q - vec2(gd * 0.5, 0.0), vec2(gd * 0.5, gw)), 0.06));
      vec2 spot = q - vec2(11.0 * s, 0.0);
      lines = max(lines, 1.0 - step(0.15, length(spot)));
      lines = max(lines, fieldLine(length(spot) - 9.15 * s, 0.06) * step(pd, q.x));
    } else {
      // A football field: end zones a tenth of its length at each end, a line every 5 yards between, hash marks every yard.
      float ez = hx * 2.0 / 12.0;
      float play = hx - ez;
      if (abs(p.x) > play) c *= vec3(0.9, 0.93, 0.9);
      float spacing = play * 2.0 / 20.0;
      float k = (p.x + play) / spacing;
      float nearest = floor(k + 0.5);
      if (nearest >= 0.0 && nearest <= 20.0) {
        float goal = (nearest == 0.0 || nearest == 20.0) ? 0.1 : 0.05;
        lines = max(lines, fieldLine((k - nearest) * spacing, goal) * step(abs(p.y), hy));
      }
      float yard = spacing / 5.0;
      float t = (p.x + play) / yard;
      float tick = fieldLine((t - floor(t + 0.5)) * yard, 0.04) * step(abs(p.x), play);
      lines = max(lines, tick * step(abs(abs(p.y) - hy * 0.33), 0.3));
      lines = max(lines, tick * step(hy - 0.6, abs(p.y)) * step(abs(p.y), hy));
    }
  } else if (kind < 2.5) {
    // Baseball (2), from home plate: a checked outfield, a clay infield with a grass square inside the base paths, white foul lines and bases.
    float base = clamp(L * 0.24, 14.0, 27.43);
    float a = (p.x + p.y) * 0.70711, b = (p.x - p.y) * 0.70711;
    c = ${glsl(C.turf)} * (0.95 + 0.1 * mod(floor(a / 6.0) + floor(b / 6.0), 2.0));
    grass = 1.0;
    vec2 mound = vec2(0.672 * base, 0.0);
    bool clay = length(p - mound) < 1.05 * base && a > -1.5 && b > -1.5;
    float g = 0.1 * base;
    bool infieldGrass = a > g && a < base - g && b > g && b < base - g;
    if ((clay && !infieldGrass) || length(p - mound) < 0.1 * base || length(p) < 0.144 * base) {
      c = ${glsl(C.clay)} * (0.94 + 0.12 * fieldHash(floor(p * 6.0)));
      grass = 0.0;
    }
    lines = max(fieldLine(a, 0.05) * step(0.0, b), fieldLine(b, 0.05) * step(0.0, a));
    float bag = 0.2 * base / 27.43 + 0.1;
    lines = max(lines, 1.0 - step(bag, max(abs(a - base), abs(b))));
    lines = max(lines, 1.0 - step(bag, max(abs(a - base), abs(b - base))));
    lines = max(lines, 1.0 - step(bag, max(abs(a), abs(b - base))));
    lines = max(lines, 1.0 - step(0.25, length(p)));
  } else if (kind < 4.5) {
    // Tennis (3) and pickleball (4): a coloured court on a darker surround, scaled down if the mapped court is small.
    bool tennis = kind < 3.5;
    vec2 court = tennis ? vec2(11.885, 5.485) : vec2(6.705, 3.05);
    float s = min(1.0, min((L * 0.5 - 0.3) / court.x, (W * 0.5 - 0.3) / court.y));
    vec2 q = p / s;
    c = fieldBox(q, court) < 0.0 ? (tennis ? ${glsl(C.court)} : ${glsl(C.pickleball)}) : ${glsl(C.courtSurround)};
    float w = 0.04 / s;
    lines = fieldLine(fieldBox(q, court), w);
    if (tennis) {
      lines = max(lines, fieldAlong(q, 4.115, court.x, w));
      lines = max(lines, fieldAlong(q, -4.115, court.x, w));
      lines = max(lines, fieldCross(q, 6.40, 4.115, w));
      lines = max(lines, fieldCross(q, -6.40, 4.115, w));
      lines = max(lines, fieldAlong(q, 0.0, 6.40, w));
    } else {
      lines = max(lines, fieldCross(q, 2.13, court.y, w));
      lines = max(lines, fieldCross(q, -2.13, court.y, w));
      lines = max(lines, fieldAlong(q, 0.0, court.x, w) * step(2.13, abs(q.x)));
    }
    // The net, a dark line across the middle.
    c = mix(c, vec3(0.13, 0.14, 0.15), fieldCross(q, 0.0, court.y + 0.4, 0.05 / s));
  } else if (kind < 5.5) {
    // Basketball (5): lined asphalt; a half court if the mapped court is short.
    c = ${glsl(C.asphalt)} * (0.96 + 0.08 * fieldHash(floor(p * 4.0)));
    float s = min(1.0, (W - 1.0) / 15.0);
    bool full = L >= 22.0;
    float hx = full ? min(14.0, L * 0.5 - 0.5) : L * 0.5 - 0.5, hy = 7.5 * s;
    float w = 0.05;
    lines = fieldLine(fieldBox(p, vec2(hx, hy)), w);
    for (int e = 0; e < 2; e++) {
      float side = e == 0 ? -1.0 : 1.0;
      if (!full && e == 1) break;
      vec2 q = vec2(hx + side * p.x, p.y);
      lines = max(lines, fieldLine(fieldBox(q - vec2(2.9 * s, 0.0), vec2(2.9 * s, 2.45 * s)), w));
      lines = max(lines, fieldLine(length(q - vec2(5.8 * s, 0.0)) - 1.8 * s, w) * step(5.8 * s, q.x));
      vec2 hoop = q - vec2(1.575 * s, 0.0);
      float arc = fieldLine(length(hoop) - 6.75 * s, w) * step(0.0, hoop.x) * step(abs(p.y), 6.6 * s);
      float straight = fieldLine(abs(p.y) - 6.6 * s, w) * step(q.x, 1.575 * s + 0.3);
      lines = max(lines, max(arc, straight));
    }
    if (full) {
      lines = max(lines, fieldCross(p, 0.0, hy, w));
      lines = max(lines, fieldLine(length(p) - 1.8 * s, w));
    }
  } else if (kind < 6.5) {
    // Volleyball (6): sand with a rope court.
    c = ${glsl(C.sand)} * (0.93 + 0.12 * fieldHash(floor(p * 8.0)));
    float s = min(1.0, min((L * 0.5 - 0.5) / 8.0, (W * 0.5 - 0.5) / 4.0));
    lines = max(fieldLine(fieldBox(p, vec2(8.0, 4.0) * s), 0.04), fieldCross(p, 0.0, 4.0 * s, 0.04));
  } else if (kind < 7.5) {
    // A running track (7): a red oval with lanes, grass inside; a short one is just a red runway.
    if (L < 60.0) {
      c = ${glsl(C.tartan)} * (0.95 + 0.08 * fieldHash(floor(p * 5.0)));
    } else {
      float r = W * 0.5, straight = L * 0.5 - r;
      float d = length(vec2(max(abs(p.x) - straight, 0.0), p.y)) - r;
      float ring = min(9.76, r * 0.32);
      if (d > -ring) {
        c = ${glsl(C.tartan)} * (0.95 + 0.08 * fieldHash(floor(p * 5.0)));
        float lane = ring / 8.0;
        float k = -d / lane;
        lines = fieldLine((k - floor(k + 0.5)) * lane, 0.025) * step(-0.1, -d) * step(-ring - 0.1, d);
      } else {
        c = fieldTurf(p.x + L * 0.5);
        grass = 1.0;
      }
    }
  } else if (kind < 8.5) {
    c = ${glsl(C.sand)} * (0.93 + 0.12 * fieldHash(floor(p * 8.0)));
  } else if (kind < 9.5) {
    c = ${glsl(C.tartan)} * (0.95 + 0.08 * fieldHash(floor(p * 5.0)));
  } else if (kind < 10.5) {
    c = ${glsl(C.concrete)} * (0.96 + 0.06 * fieldHash(floor(p * 2.0)));
  } else {
    c = fieldTurf(p.x + L * 0.5);
    grass = 1.0;
  }
  grass *= 1.0 - lines;
  return mix(c, white, lines);
}
`;
}

/** The seasons' tint for the grass on the fields: the same uniforms the ground's grass uses. */
export interface GrassSeason {
  uTint: { value: THREE.Vector3 };
  uGrey: { value: number };
}

/** The fields' material: painted surfaces and lines, grass that changes with the seasons, and snow over everything in winter. */
export function sportsFieldMaterial(season: GrassSeason): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  paintedFinish(material);
  patchShader(material, 'sports-fields', (shader) => {
    shader.uniforms.uTint = season.uTint;
    shader.uniforms.uGrey = season.uGrey;
    shader.uniforms.uFieldSnow = SNOW_UNIFORM;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 fieldCoord;\nattribute vec3 fieldInfo;\nvarying vec2 vFieldCoord;\nvarying vec3 vFieldInfo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFieldCoord = fieldCoord;\nvFieldInfo = fieldInfo;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uTint;\nuniform float uGrey;\nuniform float uFieldSnow;\n${fieldShaderCode()}`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
{
  float grass;
  vec3 c = fieldPaint(vFieldCoord, vFieldInfo, grass);
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, mix(c * uTint, vec3(lum) * vec3(1.08, 1.0, 0.86), uGrey), grass);
  diffuseColor.rgb = mix(c, vec3(0.93, 0.95, 0.99) * (0.8 + 0.25 * lum), uFieldSnow * 0.85);
}`,
      );
  });
  return material;
}

/** The sports fields, ready to add to the scene. */
export function buildSportsFields(map: Pick<MapData, 'areas'>, terrain: Terrain, season: GrassSeason): THREE.Mesh {
  const mesh = new THREE.Mesh(sportsFieldGeometry(map, terrain), sportsFieldMaterial(season));
  mesh.name = 'sports-fields';
  return mesh;
}
