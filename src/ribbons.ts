import * as THREE from 'three';
import type { FlatPoints } from './data';
import type { Terrain } from './terrain';

/**
 * Builds flat strips ("ribbons") that follow a line on the map and hug the
 * terrain: used for roads, road markings and bus routes.
 */
export class RibbonBuilder {
  private readonly positions: number[] = [];
  private readonly colours: number[] = [];
  /** For each point: metres along the strip, where across it (-1 left edge to 1 right edge), and a number for the strip. */
  private readonly along: number[] = [];
  /** For each point: metres to the nearer end of its strip (0 on a dead end's bulb), where streets meet. */
  private readonly ends: number[] = [];
  private readonly indices: number[] = [];
  private strips = 0;
  private readonly terrain: Terrain;

  constructor(terrain: Terrain) {
    this.terrain = terrain;
  }

  /**
   * @param lift how far above the ground the strip floats (meters)
   * @param flat for bridges: run in a straight slope from end to end instead of hugging the ground
   */
  add(points: FlatPoints, width: number, colour: THREE.Color, lift: number, flat = false): void {
    const strip = flat ? straightStrip(this.terrain, densify(points, this.terrain.step / 2), width) : streetStrip(this.terrain, points, width);
    if (strip.xs.length < strip.rows * 2) return;
    const start = this.positions.length / 3;
    const { rows } = strip;
    const seed = (this.strips++ * 0.618034) % 1;
    let travelled = 0;
    for (let v = 0; v < strip.xs.length; v++) {
      this.positions.push(strip.xs[v], strip.ys[v] + lift, strip.zs[v]);
      this.colours.push(colour.r, colour.g, colour.b);
      const row = v % rows;
      if (row === 0 && v >= rows) {
        // How far the strip's middle moved since the last row of points.
        const a = v - rows;
        travelled += Math.hypot(strip.xs[v] + strip.xs[v + rows - 1] - strip.xs[a] - strip.xs[a + rows - 1], strip.zs[v] + strip.zs[v + rows - 1] - strip.zs[a] - strip.zs[a + rows - 1]) / 2;
      }
      this.along.push(travelled, (row / (rows - 1)) * 2 - 1, seed);
    }
    for (let v = 0; v < strip.xs.length; v++) {
      const at = this.along[(start + v) * 3];
      this.ends.push(Math.min(at, travelled - at));
    }
    for (const t of strip.triangles) this.indices.push(start + t);
  }

  /**
   * A round patch of the same surface (a dead-end street's bulb), hugging the ground like a strip.
   * Its points carry, as a strip's do, a place along (here: along the street it ends, `dx`, `dz`)
   * and across (here: out from the middle, 0 to 1 at the rim, so its edge darkens like a gutter,
   * unless `gutter` is false: a patch in the middle of a junction has none).
   */
  addDisc(x: number, z: number, radius: number, dx: number, dz: number, colour: THREE.Color, lift: number, gutter = true): void {
    const disc = discOnGround(this.terrain, x, z, radius);
    const start = this.positions.length / 3;
    this.strips++;
    const seed = unpatchedSeed(radius);
    for (let v = 0; v < disc.xs.length; v++) {
      this.positions.push(disc.xs[v], disc.ys[v] + lift, disc.zs[v]);
      this.colours.push(colour.r, colour.g, colour.b);
      const ox = disc.xs[v] - x, oz = disc.zs[v] - z;
      this.along.push(-(ox * dx + oz * dz), gutter ? Math.hypot(ox, oz) / radius : 0, seed);
      this.ends.push(0);
    }
    for (const t of disc.triangles) this.indices.push(start + t);
  }

  /**
   * Adds points of the same surface worked out elsewhere (a rounded corner's), and the triangles
   * joining them. Each carries its place along and across the street it carries on from, and the
   * number of that street's strip (`nextSeed`), so its brush strokes run on.
   */
  addPoints(points: readonly SurfacePoint[], triangles: readonly number[]): void {
    const start = this.positions.length / 3;
    for (const p of points) {
      this.positions.push(p.x, p.y, p.z);
      this.colours.push(p.colour.r, p.colour.g, p.colour.b);
      this.along.push(p.along, p.across, p.seed);
      this.ends.push(0);
    }
    for (const t of triangles) this.indices.push(start + t);
  }

  /** The number the next strip will carry. */
  get nextSeed(): number {
    return (this.strips * 0.618034) % 1;
  }

  build(material: THREE.Material): THREE.Mesh {
    return new THREE.Mesh(this.geometry(), material);
  }

  /** The surface so far: into `geometry`, if one is given, in place of what it held. */
  geometry(geometry = new THREE.BufferGeometry()): THREE.BufferGeometry {
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    geometry.setAttribute('roadCoord', new THREE.Float32BufferAttribute(this.along, 3));
    geometry.setAttribute('roadEnd', new THREE.Float32BufferAttribute(this.ends, 1));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** A point of a surface added with `addPoints`. */
export interface SurfacePoint { x: number; y: number; z: number; colour: THREE.Color; along: number; across: number; seed: number }

/**
 * A strip's points: `rows` across (left edge first, looking along the line) at each point of the line,
 * and the triangles joining them (as indices into the points).
 */
export interface Strip {
  rows: number;
  xs: number[];
  ys: number[];
  zs: number[];
  triangles: number[];
}

/**
 * A strip along a (densified) line, hugging the ground. Wider strips get rows of points across too,
 * so a fold in the ground between their edges can't poke through, and the ground's folds that fall
 * inside one of its triangles (over a crest, say) lift that triangle clear (see `clearFolds`).
 * Curbs use it too, so they stand at the street's own edge.
 */
export function stripOnGround(terrain: Pick<Terrain, 'heightAt' | 'step'>, line: number[], width: number): Strip {
  const rows = Math.max(2, Math.ceil(width / terrain.step) + 1);
  const strip = stripShape(line, width, rows, (x, z) => terrain.heightAt(x, z));
  clearFolds(terrain, strip);
  return strip;
}

/** The height of a strip's surface straight above (x, z), or null where the strip doesn't cover it. */
export function stripHeightAt({ xs, ys, zs, triangles }: Strip, x: number, z: number): number | null {
  for (let t = 0; t < triangles.length; t += 3) {
    const a = triangles[t], b = triangles[t + 1], c = triangles[t + 2];
    if (Math.min(xs[a], xs[b], xs[c]) > x || Math.max(xs[a], xs[b], xs[c]) < x) continue;
    if (Math.min(zs[a], zs[b], zs[c]) > z || Math.max(zs[a], zs[b], zs[c]) < z) continue;
    const det = (zs[b] - zs[c]) * (xs[a] - xs[c]) + (xs[c] - xs[b]) * (zs[a] - zs[c]);
    if (Math.abs(det) < 1e-9) continue;
    const wa = ((zs[b] - zs[c]) * (x - xs[c]) + (xs[c] - xs[b]) * (z - zs[c])) / det;
    const wb = ((zs[c] - zs[a]) * (x - xs[c]) + (xs[a] - xs[c]) * (z - zs[c])) / det;
    const wc = 1 - wa - wb;
    if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) continue;
    return wa * ys[a] + wb * ys[b] + wc * ys[c];
  }
  return null;
}

let strips = new WeakMap<FlatPoints, Map<number, Strip>>();

/**
 * `stripOnGround` along a street's line, densified to every half grid square, as roads draw it.
 * Kept, so the curbs along the same street use its very edges without working them out again.
 */
export function streetStrip(terrain: Terrain, points: FlatPoints, width: number): Strip {
  let byWidth = strips.get(points);
  if (!byWidth) strips.set(points, (byWidth = new Map()));
  let strip = byWidth.get(width);
  if (!strip) byWidth.set(width, (strip = stripOnGround(terrain, densify(points, terrain.step / 2), width)));
  return strip;
}

/** Lets go of the kept strips once the roads and curbs are built. */
export function forgetStreetStrips(): void {
  strips = new WeakMap();
}

/** For bridges: a strip in a straight slope from the ground at one end to the ground at the other. */
function straightStrip(terrain: Terrain, line: number[], width: number): Strip {
  const n = line.length / 2;
  const h0 = terrain.heightAt(line[0], line[1]);
  const h1 = terrain.heightAt(line[line.length - 2], line[line.length - 1]);
  let total = 0;
  for (let i = 1; i < n; i++) total += Math.hypot(line[i * 2] - line[i * 2 - 2], line[i * 2 + 1] - line[i * 2 - 1]);
  let travelled = 0, last = 0;
  return stripShape(line, width, 2, (_x, _z, i) => {
    if (i !== last) {
      travelled += Math.hypot(line[i * 2] - line[last * 2], line[i * 2 + 1] - line[last * 2 + 1]);
      last = i;
    }
    return h0 + (h1 - h0) * (total ? travelled / total : 0);
  });
}

function stripShape(line: number[], width: number, rows: number, heightAt: (x: number, z: number, i: number) => number): Strip {
  const n = line.length / 2;
  const strip: Strip = { rows, xs: [], ys: [], zs: [], triangles: [] };
  for (let i = 0; i < n; i++) {
    const x = line[i * 2], z = line[i * 2 + 1];
    // Direction: average of the segments either side of this point.
    const px = line[Math.max(i - 1, 0) * 2], pz = line[Math.max(i - 1, 0) * 2 + 1];
    const nx = line[Math.min(i + 1, n - 1) * 2], nz = line[Math.min(i + 1, n - 1) * 2 + 1];
    let dx = nx - px, dz = nz - pz;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len; dz /= len;
    for (let r = 0; r < rows; r++) {
      const across = width * (r / (rows - 1) - 0.5);
      const vx = x - dz * across, vz = z + dx * across;
      strip.xs.push(vx);
      strip.zs.push(vz);
      strip.ys.push(heightAt(vx, vz, i));
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let r = 0; r < rows - 1; r++) {
      const a = i * rows + r, b = a + 1, c = a + rows, d = c + 1;
      // (On the inside of a sharp bend the strip folds back over itself. Those triangles face down, so
      // they'd never be seen, but they'd darken the ones beside them that share their corners.)
      if (facesUp(strip, a, b, c)) strip.triangles.push(a, b, c);
      if (facesUp(strip, b, d, c)) strip.triangles.push(b, d, c);
    }
  }
  return strip;
}

/** Whether a triangle's top is its front, going by its corners' order. */
function facesUp({ xs, zs }: Strip, a: number, b: number, c: number): boolean {
  return (xs[b] - xs[a]) * (zs[c] - zs[a]) - (zs[b] - zs[a]) * (xs[c] - xs[a]) < 0;
}

/**
 * A strip's number for a disc that keeps the asphalt's mended patches (`roads.ts`, a 7% chance in
 * each 11 m by a third of the width) off it: on a disc they'd be straight-edged slices across it.
 * Works the patch test out as the picture does, with a margin for the picture's rounding.
 */
export function unpatchedSeed(radius: number): number {
  for (let k = 0; k < 200; k++) {
    const seed = (k * 0.618034) % 1;
    let clear = true;
    for (let along = Math.floor(-radius / 11); along <= Math.floor(radius / 11) && clear; along++) {
      for (const across of [1, 2, 3]) if (roadHash(along + seed * 97, across + seed * 97) < 0.1) clear = false;
    }
    if (clear) return seed;
  }
  return 0;
}

/** The picture's hash (`roadHash` in `roads.ts`), in single precision as the picture works. */
function roadHash(x: number, y: number): number {
  const f = Math.fround, fract = (v: number) => f(v - Math.floor(v));
  let a = fract(f(f(x) * f(0.1031))), b = fract(f(f(y) * f(0.1031))), c = fract(f(f(x) * f(0.1031)));
  const d = f(f(f(a * f(b + f(33.33))) + f(b * f(c + f(33.33)))) + f(c * f(a + f(33.33))));
  a = f(a + d); b = f(b + d); c = f(c + d);
  return fract(f(f(a + b) * c));
}

/** How far apart the rings of a disc's points are, and roughly how far apart round each ring (metres). */
const DISC_STEP = 1.5;

/**
 * A disc of points hugging the ground: its middle, then rings out to `radius`, joined in triangles,
 * lifted clear of the ground's folds as strips are. (`rows` is unused: a disc has no rows.)
 */
export function discOnGround(terrain: Terrain, x: number, z: number, radius: number): Strip {
  const rings = Math.max(2, Math.ceil(radius / DISC_STEP));
  const sides = Math.max(16, Math.ceil((Math.PI * 2 * radius) / DISC_STEP / 4) * 4);
  const disc: Strip = { rows: 0, xs: [x], ys: [terrain.heightAt(x, z)], zs: [z], triangles: [] };
  for (let ring = 1; ring <= rings; ring++) {
    const r = (radius * ring) / rings;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      disc.xs.push(px);
      disc.zs.push(pz);
      disc.ys.push(terrain.heightAt(px, pz));
    }
  }
  // Point `s` round ring `ring` (ring 0 is the middle).
  const at = (ring: number, s: number) => (ring === 0 ? 0 : 1 + (ring - 1) * sides + (s % sides));
  for (let s = 0; s < sides; s++) disc.triangles.push(0, at(1, s + 1), at(1, s));
  for (let ring = 1; ring < rings; ring++) {
    for (let s = 0; s < sides; s++) {
      const a = at(ring, s), b = at(ring, s + 1), c = at(ring + 1, s), d = at(ring + 1, s + 1);
      disc.triangles.push(a, b, c, b, d, c);
    }
  }
  clearFolds(terrain, disc);
  return disc;
}

/**
 * The ground is made of flat triangles too, so where its folds fall inside one of the strip's
 * triangles the strip would cut through the ground there. Raises each such triangle's corners
 * by as much as the ground stands above it.
 */
export function clearFolds(terrain: Pick<Terrain, 'heightAt'>, { xs, ys, zs, triangles }: Pick<Strip, 'xs' | 'ys' | 'zs' | 'triangles'>): void {
  const raise = new Float32Array(xs.length);
  for (let t = 0; t < triangles.length; t += 3) {
    const a = triangles[t], b = triangles[t + 1], c = triangles[t + 2];
    let worst = 0;
    for (const [u, w] of FOLD_SAMPLES) {
      const x = xs[a] + (xs[b] - xs[a]) * u + (xs[c] - xs[a]) * w;
      const z = zs[a] + (zs[b] - zs[a]) * u + (zs[c] - zs[a]) * w;
      const y = ys[a] + (ys[b] - ys[a]) * u + (ys[c] - ys[a]) * w;
      worst = Math.max(worst, terrain.heightAt(x, z) - y);
    }
    for (const v of [a, b, c]) raise[v] = Math.max(raise[v], worst);
  }
  for (let v = 0; v < ys.length; v++) ys[v] += raise[v];
}

/** Spots inside a triangle (as fractions along two of its sides) where `clearFolds` checks the ground. */
const FOLD_SAMPLES = [[0.5, 0], [0, 0.5], [0.5, 0.5], [1 / 3, 1 / 3], [0.25, 0.25], [0.6, 0.2], [0.2, 0.6], [0.25, 0], [0.75, 0], [0, 0.25], [0, 0.75], [0.25, 0.75], [0.75, 0.25]] as const;

/** Adds points so no segment is longer than `maxStep`, so a strip follows the hills. */
export function densify(points: FlatPoints, maxStep: number): number[] {
  const out: number[] = [points[0], points[1]];
  for (let i = 2; i < points.length; i += 2) {
    const x0 = points[i - 2], z0 = points[i - 1], x1 = points[i], z1 = points[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.01) continue;
    const parts = Math.ceil(len / maxStep);
    for (let s = 1; s <= parts; s++) out.push(x0 + ((x1 - x0) * s) / parts, z0 + ((z1 - z0) * s) / parts);
  }
  return out;
}
