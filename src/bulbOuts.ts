import * as THREE from 'three';
import type { MapBuilding, MapRoad } from './data';
import { bricks, sidewalkStretches, type SidewalkPoint } from './downtownSidewalks';
import { distanceToSegment } from './lines';
import { PALETTE } from './palette';
import { seededRandom } from './random';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';
import { shovelledSnow } from './winterPaving';
import { paintedFinish } from './storybook';
import { MAIN } from './streetTrees';

/**
 * Downtown's bulb-outs: since Main Street was rebuilt in 2024, the curb at each corner juts out
 * across the parking lane, so people have less street to cross. Each one is paved in red brick,
 * with a curb all the way round and a planting bed of low shrubs, and white stripes are painted on
 * the street where the parking lane runs into it. See docs/decisions/0039-downtown-bulb-outs.md.
 */

/** How far a bulb-out reaches into the street, across the parking lane (metres)... */
export const BULB_DEPTH = 2.4;
/** ...and how far it runs along the curb from the corner. */
export const BULB_LENGTH = 7;
/** The radius of its rounded corner, facing the crossing street. */
const CORNER_RADIUS = 1.4;
/** Where a sidewalk ends, a crossing street should run across this far past the end, for a corner (metres). */
const PAST_THE_END = 3;
/** The curb round its edge is this wide on top. */
const CURB = 0.25;
/** Heights above the ground (metres): its top, level with the curbs along Main; the foot of its curb, under the street. */
export const TOP = 0.5;
const FOOT = 0.3;
/** The planting bed: from this far along the bulb-out from the corner, inset this far from its curb. */
const BED_FROM = 2.8;
const BED_INSET = 0.3;
/** The bed's rim: this wide, standing this high above the paving; the soil is a little lower. */
const RIM = 0.12;
const RIM_HEIGHT = 0.06;
const SOIL = 0.04;
/** The stripes painted on the street past its nose: over this length, one this wide every so often (metres). */
export const HATCH_LENGTH = 4;
const HATCH_EVERY = 1.0;
const HATCH_WIDTH = 0.32;
/** Road paint floats this high over the ground, as `roads.ts` lays it. */
const PAINT = 0.385;

/**
 * Where a bulb-out stands: the corner of the curb it starts from, the way along the curb into the
 * block (`ax`, `az`), and the way out into the street (`ox`, `oz`), each a unit length.
 */
export interface BulbOut {
  x: number;
  z: number;
  ax: number;
  az: number;
  ox: number;
  oz: number;
  /** How far it runs along the curb (metres): `BULB_LENGTH` if not given. A long one is a planting strip. */
  length?: number;
}

/** How far a bulb-out runs along the curb. */
export function lengthOf(b: BulbOut): number {
  return b.length ?? BULB_LENGTH;
}

/** A bulb-out at each end of downtown Main's sidewalks that meets a crossing street. */
export function bulbOutPlaces(roads: readonly MapRoad[], buildings: readonly MapBuilding[]): BulbOut[] {
  const crossing = roads.filter((r) => r.n !== MAIN && (r.k === 'major' || r.k === 'minor'));
  // A sidewalk ends at a corner when a crossing street runs across where it would carry on (not
  // where downtown just ends, or a street only passes close by on the far side of Main).
  const atCorner = ([end, next]: SidewalkPoint[]) => {
    let ax = next.curb[0] - end.curb[0], az = next.curb[1] - end.curb[1];
    const len = Math.hypot(ax, az) || 1;
    ax /= len;
    az /= len;
    const x = (end.curb[0] + end.outer[0]) / 2 - ax * PAST_THE_END, z = (end.curb[1] + end.outer[1]) / 2 - az * PAST_THE_END;
    return crossing.some((r) => fromLine(r.p, x, z) < r.w / 2 + 1.5);
  };
  const places: BulbOut[] = [];
  for (const stretch of sidewalkStretches(roads, buildings)) {
    const length = stretch[stretch.length - 1].along;
    const ends = [stretch, [...stretch].reverse()].filter((s) => atCorner(s));
    // A stretch too short for its bulb-outs (a sliver of sidewalk between two streets) gets none.
    if (length < ends.length * BULB_LENGTH + 1) continue;
    for (const s of ends) {
      const corner = s[0];
      const into = s.find((p) => Math.abs(p.along - corner.along) >= BULB_LENGTH) ?? s[s.length - 1];
      let ax = into.curb[0] - corner.curb[0], az = into.curb[1] - corner.curb[1];
      const along = Math.hypot(ax, az);
      ax /= along;
      az /= along;
      const ox = (corner.curb[0] - corner.outer[0]) / corner.width, oz = (corner.curb[1] - corner.outer[1]) / corner.width;
      places.push({ x: corner.curb[0], z: corner.curb[1], ax, az, ox, oz });
    }
  }
  return places;
}

/** A point given along the curb (u) and out into the street (v) from a bulb-out's corner, on the map. */
export function onMap(b: BulbOut, u: number, v: number): [number, number] {
  return [b.x + b.ax * u + b.ox * v, b.z + b.az * u + b.oz * v];
}

/**
 * A bulb-out's edge, as (along, out) pairs: from the curb at the corner, round its rounded corner,
 * along its front and round its nose back to the curb, `length` along.
 */
export function bulbOutline(length = BULB_LENGTH, steps = 6): [number, number][] {
  const out: [number, number][] = [[0, 0]];
  const arc = (cu: number, cv: number, r: number, from: number, to: number) => {
    for (let k = 0; k <= steps; k++) {
      const a = from + ((to - from) * k) / steps;
      out.push([cu + Math.cos(a) * r, cv + Math.sin(a) * r]);
    }
  };
  arc(CORNER_RADIUS, BULB_DEPTH - CORNER_RADIUS, CORNER_RADIUS, Math.PI, Math.PI / 2);
  arc(length - BULB_DEPTH, 0, BULB_DEPTH, Math.PI / 2, 0);
  return out;
}

/**
 * A line moved `by` metres to its right (into the bulb-out, for its outline). A closed line
 * (a ring, its last point on its first) turns its corner at the join like any other.
 */
export function inset(line: readonly [number, number][], by: number, closed = false): [number, number][] {
  const normal = (i: number, j: number): [number, number] => {
    const du = line[j][0] - line[i][0], dv = line[j][1] - line[i][1];
    const len = Math.hypot(du, dv) || 1;
    return [dv / len, -du / len];
  };
  const last = line.length - 1;
  return line.map((p, i) => {
    const a = i > 0 ? normal(i - 1, i) : closed ? normal(last - 1, last) : normal(i, i + 1);
    const b = i < last ? normal(i, i + 1) : closed ? normal(0, 1) : a;
    let nu = a[0] + b[0], nv = a[1] + b[1];
    const len = Math.hypot(nu, nv) || 1;
    nu /= len;
    nv /= len;
    const stretch = 1 / Math.max(0.5, nu * a[0] + nv * a[1]);
    return [p[0] + nu * by * stretch, p[1] + nv * by * stretch];
  });
}

/** The planting bed's edge: from `BED_FROM` along, inside the bulb-out's curb, round under its nose. */
export function bedOutline(length = BULB_LENGTH, steps = 6): [number, number][] {
  const v0 = BED_INSET, v1 = BULB_DEPTH - CURB - BED_INSET;
  const r = v1;
  const cu = length - BULB_DEPTH;
  const end = Math.asin(Math.min(1, v0 / r));
  const out: [number, number][] = [[BED_FROM, v0], [BED_FROM, v1]];
  for (let k = 0; k <= steps; k++) {
    const a = Math.PI / 2 + ((end - Math.PI / 2) * k) / steps;
    out.push([cu + Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

/** Collects flat-shaded triangles on the map, each with its own colour (or texture coordinates). */
export class Pieces {
  readonly positions: number[] = [];
  readonly colours: number[] = [];
  readonly uvs: number[] = [];

  constructor(private readonly groundAt: (x: number, z: number) => number) {}

  /** A point of a bulb-out at a height above the ground. */
  at(b: BulbOut, u: number, v: number, height: number): [number, number, number] {
    const [x, z] = onMap(b, u, v);
    return [x, this.groundAt(x, z) + height, z];
  }

  triangle(a: number[], b: number[], c: number[], colour?: THREE.Color, uv?: number[][]): void {
    // Wound to face up (or out): the three come anticlockwise seen from above or outside.
    this.positions.push(...a, ...b, ...c);
    if (colour) for (let k = 0; k < 3; k++) this.colours.push(colour.r, colour.g, colour.b);
    if (uv) this.uvs.push(...uv[0], ...uv[1], ...uv[2]);
  }

  quad(a: number[], b: number[], c: number[], d: number[], colour?: THREE.Color): void {
    this.triangle(a, b, c, colour);
    this.triangle(a, c, d, colour);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    if (this.colours.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    if (this.uvs.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.computeVertexNormals();
    return g;
  }
}

/** A filled outline, in bulb-out coordinates, at a height: its triangles, facing up. */
export function fill(pieces: Pieces, b: BulbOut, outline: readonly [number, number][], height: number, colour?: THREE.Color, tile?: number): void {
  const contour = outline.map(([u, v]) => new THREE.Vector2(u, v));
  if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const corners = [contour[i], contour[j], contour[k]];
    const points = corners.map((c) => pieces.at(b, c.x, c.y, height));
    const uv = tile ? corners.map((c) => [c.x / tile, c.y / tile]) : undefined;
    // Anticlockwise in (along, out) is clockwise on the map when (along, out) is a left-handed
    // pair there, so check which way up the triangle came out and turn it over if need be.
    if (facesDown(points)) pieces.triangle(points[0], points[2], points[1], colour, uv && [uv[0], uv[2], uv[1]]);
    else pieces.triangle(points[0], points[1], points[2], colour, uv);
  }
}

function facesDown([a, b, c]: number[][]): boolean {
  const ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - a[0], vz = c[2] - a[2];
  // The y part of (b - a) × (c - a).
  return uz * vx - ux * vz < 0;
}

/**
 * A wall along a line, in bulb-out coordinates, from one height up to another, facing away from
 * `middle` (a point inside the shape it goes round: the middle of the bulb-out if not given).
 */
export function wall(pieces: Pieces, b: BulbOut, line: readonly [number, number][], from: number, to: number, colour: THREE.Color, middle: readonly [number, number] = [lengthOf(b) / 2, BULB_DEPTH / 3]): void {
  for (let i = 0; i + 1 < line.length; i++) {
    const [u0, v0] = line[i], [u1, v1] = line[i + 1];
    const a = pieces.at(b, u0, v0, from), c = pieces.at(b, u1, v1, to);
    const p = pieces.at(b, u0, v0, to), q = pieces.at(b, u1, v1, from);
    // Facing out of the bulb-out: away from its middle.
    const [mx, mz] = onMap(b, middle[0], middle[1]);
    const nx = (a[0] + q[0]) / 2 - mx, nz = (a[2] + q[2]) / 2 - mz;
    const ex = q[0] - a[0], ez = q[2] - a[2];
    // Wound a, q, c, p, the wall faces (-ez, ex) along the ground: keep that if it's outwards.
    if (ex * nz - ez * nx > 0) pieces.quad(a, q, c, p, colour);
    else pieces.quad(a, p, c, q, colour);
  }
}

/** A band between two lines (the same number of points), at a height. */
export function band(pieces: Pieces, b: BulbOut, outer: readonly [number, number][], inner: readonly [number, number][], height: number, colour: THREE.Color): void {
  for (let i = 0; i + 1 < outer.length; i++) {
    const pts = [outer[i], outer[i + 1], inner[i + 1], inner[i]].map(([u, v]) => pieces.at(b, u, v, height));
    if (facesDown([pts[0], pts[1], pts[2]])) pieces.quad(pts[0], pts[3], pts[2], pts[1], colour);
    else pieces.quad(pts[0], pts[1], pts[2], pts[3], colour);
  }
}

/** The white stripes painted across the parking lane past a bulb-out's nose, as (along, out) quads. */
export function hatchStripes(length = BULB_LENGTH): [number, number][][] {
  const v0 = 0.25, v1 = BULB_DEPTH - 0.1;
  const u0 = length + 0.2, u1 = length + HATCH_LENGTH;
  const rise = v1 - v0;
  const stripes: [number, number][][] = [];
  // Stripes at 45°, each from the curb side out to the lane's edge, clipped to the hatched patch.
  for (let s = u0 - rise; s < u1; s += HATCH_EVERY) {
    const clip = (u: number) => Math.min(u1, Math.max(u0, u));
    const a = clip(s), b = clip(s + rise);
    if (b - a < 0.05) continue;
    const va = v0 + (a - s), vb = v0 + (b - s);
    stripes.push([[a, va], [b, vb], [Math.min(u1, b + HATCH_WIDTH), vb], [Math.min(u1, a + HATCH_WIDTH), va]]);
  }
  // A line along the lane's edge, closing the patch off from the traffic lane.
  stripes.push([[length - BULB_DEPTH * 0.3, v1 - 0.15], [u1, v1 - 0.15], [u1, v1], [length - BULB_DEPTH * 0.3, v1]]);
  return stripes;
}

// Greens, and a deep red-leaved one now and then.
const SHRUBS = ['#5d8a3a', '#6f9c43', '#4f7a34', '#7ea54b', '#5d8a3a', '#a8423a'];
const MULCH = '#5b3e2b';

/** The planting bed's shrubs: a few low clumps along its middle, a little different in each bulb-out. */
function shrubs(pieces: Pieces, b: BulbOut, seed: number): void {
  const bed = bedOutline(lengthOf(b));
  const u0 = BED_FROM + 0.5, u1 = Math.max(...bed.map(([u]) => u)) - 0.6;
  shrubRow(pieces, b, seed, u0, u1, (BED_INSET + BULB_DEPTH - CURB - BED_INSET) / 2, TOP + SOIL);
}

/**
 * Low shrubs in a row along a bed, in bulb-out coordinates: from `u0` to `u1` along, about `v`
 * out, on soil at `height` above the ground. Three or four in a bulb-out's bed, more in a longer one.
 */
export function shrubRow(pieces: Pieces, b: BulbOut, seed: number, u0: number, u1: number, v: number, height: number): void {
  const rand = seededRandom(seed);
  const mid = v;
  // Three or four in a bulb-out's short bed (as before), about one every 0.8 m in a longer one.
  const count = Math.max(3, Math.round((u1 - u0) / 0.8)) + Math.floor(rand() * 2);
  const blob = new THREE.IcosahedronGeometry(1, 0).toNonIndexed();
  const corners = blob.attributes.position.array;
  for (let k = 0; k < count; k++) {
    const u = u0 + ((u1 - u0) * (k + 0.5)) / count + (rand() - 0.5) * 0.3;
    const w = mid + (rand() - 0.5) * 0.4;
    const r = 0.38 + rand() * 0.2;
    const colour = new THREE.Color(SHRUBS[Math.floor(rand() * SHRUBS.length)]);
    const [x, y, z] = pieces.at(b, u, w, height);
    const turn = rand() * Math.PI * 2;
    const cos = Math.cos(turn), sin = Math.sin(turn);
    for (let i = 0; i < corners.length; i += 9) {
      const tri = [0, 3, 6].map((o) => {
        const px = corners[i + o], py = corners[i + o + 1], pz = corners[i + o + 2];
        // Squat clumps, sitting on the soil.
        return [x + (px * cos - pz * sin) * r * 1.15, y + (py * 0.7 + 0.55) * r, z + (px * sin + pz * cos) * r * 1.15];
      });
      // A little lighter on top, cooler underneath.
      const shade = colour.clone().multiplyScalar(0.85 + 0.25 * ((corners[i + 1] + corners[i + 4] + corners[i + 7]) / 3 + 1) / 2);
      pieces.triangle(tri[0], tri[1], tri[2], shade);
    }
  }
}

/** Snow settles on a material: mixed towards white by this much at full snow. */
export function snowy(material: THREE.Material, name: string, amount: number): void {
  patchShader(material, name, (shader) => {
    shader.uniforms.uBulbSnow = SNOW_UNIFORM;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uBulbSnow;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), uBulbSnow * ${amount.toFixed(2)});`);
  });
}

/** Red brick, a tile this many metres each way, for the bulb-outs' paving. */
const BRICK_TILE = 1.6;

function brickTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  bricks(ctx, 256 / BRICK_TILE, 0, 0, BRICK_TILE, BRICK_TILE, rand, true);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/** Downtown's bulb-outs, ready to add to the scene: curbs, brick paving, planting beds and shrubs, and the stripes beside them. */
export function buildBulbOuts(places: readonly BulbOut[], groundAt: (x: number, z: number) => number, maxAnisotropy = 1): THREE.Group {
  const curbs = new Pieces(groundAt), paving = new Pieces(groundAt), beds = new Pieces(groundAt), paint = new Pieces(groundAt);
  const curb = new THREE.Color(PALETTE.curb), mulch = new THREE.Color(MULCH), white = new THREE.Color(PALETTE.roadPaint);
  places.forEach((b, i) => {
    const edge = bulbOutline(lengthOf(b));
    const inner = inset(edge, CURB);
    const bed = bedOutline(lengthOf(b));
    const bedInner = inset([...bed, bed[0]], RIM, true);
    // The curb: its face down to the street, and its top.
    wall(curbs, b, edge, FOOT, TOP, curb);
    band(curbs, b, edge, inner, TOP, curb);
    // Brick inside it, back over the top of the curb it was built out from.
    fill(paving, b, [...inner, [inner[inner.length - 1][0], -CURB], [inner[0][0], -CURB]], TOP, undefined, BRICK_TILE);
    // The planting bed: a low rim, soil, and shrubs.
    const ring = [...bed, bed[0]];
    wall(beds, b, ring, TOP, TOP + RIM_HEIGHT, curb);
    band(beds, b, ring, bedInner, TOP + RIM_HEIGHT, curb);
    fill(beds, b, bedInner.slice(0, -1), TOP + SOIL, mulch);
    shrubs(beds, b, 1009 + i * 31);
    // The stripes on the street past its nose.
    for (const quad of hatchStripes(lengthOf(b))) fill(paint, b, quad, PAINT, white);
  });
  const group = new THREE.Group();
  group.name = 'bulb-outs';
  const curbMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const pavingMaterial = new THREE.MeshLambertMaterial({ map: brickTexture(maxAnisotropy) });
  paintedFinish(pavingMaterial);
  shovelledSnow(pavingMaterial, 0.4);
  const bedMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(bedMaterial);
  snowy(bedMaterial, 'bulb-bed-snow', 0.5);
  const paintMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  for (const [pieces, material, name] of [[curbs, curbMaterial, 'bulb-out-curbs'], [paving, pavingMaterial, 'bulb-out-paving'], [beds, bedMaterial, 'bulb-out-beds'], [paint, paintMaterial, 'bulb-out-stripes']] as const) {
    const mesh = new THREE.Mesh(pieces.geometry(), material);
    mesh.name = name;
    group.add(mesh);
  }
  return group;
}

/** How far a point is from a road's middle line (metres). */
function fromLine(p: readonly number[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) best = Math.min(best, distanceToSegment(x, z, p[i], p[i + 1], p[i + 2], p[i + 3]));
  return best;
}
