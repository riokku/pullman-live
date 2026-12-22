import * as THREE from 'three';

/**
 * The curved surfaces the storybook cars are made of (`carKit.ts`, decision 0196): sheets of
 * triangles that shade smoothly where the metal curves and stay crisp where two panels meet.
 */

/** A point: across the car (x), up (y) and along it (z). */
export type Point = readonly [x: number, y: number, z: number];

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
const facing = new THREE.Vector3(), towards = new THREE.Vector3();

/** Triangles added a piece at a time, each turned to face away from a point inside. */
export class Skin {
  private readonly corners: number[] = [];

  /** A triangle facing away from `inside`; one with no area is left out. */
  tri(p: Point, q: Point, r: Point, inside: Point): void {
    a.set(...p); b.set(...q); c.set(...r);
    facing.subVectors(b, a).cross(towards.subVectors(c, a));
    if (facing.lengthSq() < 1e-14) return;
    towards.copy(a).add(b).add(c).divideScalar(3).sub(c.set(...inside));
    if (facing.dot(towards) >= 0) this.corners.push(...p, ...q, ...r);
    else this.corners.push(...p, ...r, ...q);
  }

  /** A triangle facing the way its corners go round (anticlockwise seen from outside); one with no area is left out. */
  private wound(p: Point, q: Point, r: Point): void {
    a.set(...p); b.set(...q).sub(a); c.set(...r).sub(a);
    if (b.cross(c).lengthSq() >= 1e-14) this.corners.push(...p, ...q, ...r);
  }

  /** A four-sided panel, its corners in order round it. */
  quad(p: Point, q: Point, r: Point, s: Point, inside: Point): void {
    this.tri(p, q, r, inside);
    this.tri(p, r, s, inside);
  }

  /** Panels joining two rows of points, one to one. */
  band(row: readonly Point[], next: readonly Point[], inside: Point, closed = false): void {
    for (let i = 0; i + (closed ? 0 : 1) < row.length; i++) {
      const j = (i + 1) % row.length;
      this.quad(row[i], row[j], next[j], next[i], inside);
    }
  }

  /** Skin stretched along a car between two cuts across it, each running from its left side (+x) up and over to its right, `next` further forward. */
  stretch(cut: readonly Point[], next: readonly Point[]): void {
    for (let i = 0; i + 1 < cut.length; i++) {
      this.wound(cut[i], cut[i + 1], next[i + 1]);
      this.wound(cut[i], next[i + 1], next[i]);
    }
  }

  /** Fills in a ring that bulges out everywhere (no dips). */
  fill(ring: readonly Point[], inside: Point): void {
    for (let i = 1; i + 1 < ring.length; i++) this.tri(ring[0], ring[i], ring[i + 1], inside);
  }

  /** The sheet, shading smoothly across edges that turn less than `crease` degrees. */
  geometry(crease = 50): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.corners, 3));
    return smoothed(geometry, crease);
  }
}

/** Which corners share a spot, by its place to a tenth of a millimetre. */
function sameSpots(position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): number[][] {
  const spots = new Map<string, number[]>();
  for (let i = 0; i < position.count; i++) {
    const key = `${Math.round(position.getX(i) * 1e4)},${Math.round(position.getY(i) * 1e4)},${Math.round(position.getZ(i) * 1e4)}`;
    const list = spots.get(key);
    if (list) list.push(i); else spots.set(key, [i]);
  }
  return [...spots.values()];
}

/** Which way each triangle faces, as long as twice its area. */
function facings(position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): Float32Array {
  const out = new Float32Array(position.count);
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    b.cross(c).toArray(out, i);
  }
  return out;
}

/**
 * Gives a shape (no index: three corners a triangle) normals that run smoothly over edges turning
 * less than `crease` degrees. Bigger triangles count for more, so flat panels stay flat and the
 * narrow curves between them carry the bend.
 */
export function smoothed(shape: THREE.BufferGeometry, crease: number): THREE.BufferGeometry {
  const geometry = shape.index ? shape.toNonIndexed() : shape;
  const position = geometry.getAttribute('position');
  const faces = facings(position), normals = new Float32Array(position.count * 3);
  const least = Math.cos(THREE.MathUtils.degToRad(crease));
  const own = new THREE.Vector3(), other = new THREE.Vector3(), sum = new THREE.Vector3();
  for (const corners of sameSpots(position)) {
    for (const i of corners) {
      own.fromArray(faces, i - (i % 3)).normalize();
      sum.set(0, 0, 0);
      for (const j of corners) {
        other.fromArray(faces, j - (j % 3));
        if (other.dot(own) >= least * other.length()) sum.add(other);
      }
      sum.normalize().toArray(normals, i * 3);
    }
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return geometry;
}

/** The sets of corners of a shape that shade as one: at the same spot, facing the same way. */
export function shadingGroups(shape: THREE.BufferGeometry): number[][] {
  const position = shape.getAttribute('position'), normal = shape.getAttribute('normal');
  const groups: number[][] = [];
  for (const corners of sameSpots(position)) {
    const here: number[][] = [];
    for (const i of corners) {
      a.fromBufferAttribute(normal, i);
      const group = here.find(([j]) => a.dot(b.fromBufferAttribute(normal, j)) > 0.995);
      if (group) group.push(i); else here.push([i]);
    }
    groups.push(...here);
  }
  return groups;
}

/** Works out a bent shape's normals afresh, each of its `groups` (see `shadingGroups`) still shading as one. */
export function reshade(shape: THREE.BufferGeometry, groups: readonly number[][]): void {
  const normal = shape.getAttribute('normal');
  const faces = facings(shape.getAttribute('position'));
  const sum = new THREE.Vector3(), one = new THREE.Vector3();
  for (const group of groups) {
    sum.set(0, 0, 0);
    for (const i of group) sum.add(one.fromArray(faces, i - (i % 3)));
    sum.normalize();
    for (const i of group) normal.setXYZ(i, sum.x, sum.y, sum.z);
  }
  normal.needsUpdate = true;
}

/** A box with its edges softened by `bevel`, its bottom `y` up, shaded so it looks rounded. */
export function softBox(w: number, h: number, l: number, x: number, y: number, z: number, bevel = 0.03): THREE.BufferGeometry {
  const skin = new Skin(), middle: Point = [x, y + h / 2, z];
  const e = Math.min(bevel, w / 2.2, h / 2.2, l / 2.2);
  const at = (sx: number, sy: number, sz: number, flush: 0 | 1 | 2): Point => [
    x + sx * (w / 2 - (flush === 0 ? 0 : e)), middle[1] + sy * (h / 2 - (flush === 1 ? 0 : e)), z + sz * (l / 2 - (flush === 2 ? 0 : e)),
  ];
  const ends = [1, -1] as const;
  for (const s of ends) {
    skin.quad(at(s, 1, 1, 0), at(s, 1, -1, 0), at(s, -1, -1, 0), at(s, -1, 1, 0), middle);
    skin.quad(at(1, s, 1, 1), at(1, s, -1, 1), at(-1, s, -1, 1), at(-1, s, 1, 1), middle);
    skin.quad(at(1, 1, s, 2), at(1, -1, s, 2), at(-1, -1, s, 2), at(-1, 1, s, 2), middle);
    for (const t of ends) {
      skin.quad(at(s, t, 1, 0), at(s, t, -1, 0), at(s, t, -1, 1), at(s, t, 1, 1), middle);
      skin.quad(at(s, 1, t, 0), at(s, -1, t, 0), at(s, -1, t, 2), at(s, 1, t, 2), middle);
      skin.quad(at(1, s, t, 1), at(-1, s, t, 1), at(-1, s, t, 2), at(1, s, t, 2), middle);
      for (const u of ends) skin.tri(at(s, t, u, 0), at(s, t, u, 1), at(s, t, u, 2), middle);
    }
  }
  return skin.geometry(60);
}

/**
 * A round thing turned about an axle: `profile` gives rings (how far out along the axle, radius)
 * from the inside to the outside; a radius of 0 closes it. The axle runs across the car, out
 * towards `side`, or along it (`'z'`), out towards that end.
 */
export function turned(profile: readonly (readonly [out: number, radius: number])[], segments: number, at: Point, axle: 'x' | 'z', side: number, crease = 40): THREE.BufferGeometry {
  const skin = new Skin();
  const rings = profile.map(([out, radius]) => Array.from({ length: segments }, (_, i): Point => {
    const angle = (i / segments) * Math.PI * 2;
    const up = -Math.cos(angle) * radius, along = Math.sin(angle) * radius;
    return axle === 'x' ? [at[0] + side * out, at[1] + up, at[2] + along] : [at[0] + along, at[1] + up, at[2] + side * out];
  }));
  for (let i = 0; i + 1 < rings.length; i++) {
    const [o0, r0] = profile[i], [o1, r1] = profile[i + 1];
    for (let k = 0; k < segments; k++) {
      const j = (k + 1) % segments;
      const mid = (n: 0 | 1 | 2) => (rings[i][k][n] + rings[i][j][n] + rings[i + 1][k][n] + rings[i + 1][j][n]) / 4;
      const middle: [number, number, number] = [mid(0), mid(1), mid(2)];
      // The band's outward way: across the profile's direction of travel, to its left.
      const length = Math.hypot(o1 - o0, r1 - r0) || 1;
      const outAlong = -(r1 - r0) / length, outRound = (o1 - o0) / length;
      const angle = ((k + 0.5) / segments) * Math.PI * 2;
      const up = -Math.cos(angle) * outRound, along = Math.sin(angle) * outRound;
      const behind: Point = axle === 'x'
        ? [middle[0] - side * outAlong, middle[1] - up, middle[2] - along]
        : [middle[0] - along, middle[1] - up, middle[2] - side * outAlong];
      skin.quad(rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k], behind);
    }
  }
  return skin.geometry(crease);
}

/** A flat outline (across, up) with each corner rounded off by `round`, in `steps` steps a corner (0 leaves them sharp). */
export function roundCorners(points: readonly (readonly [number, number])[], round: number, steps: number): [number, number][] {
  if (steps === 0) return points.map(([u, v]) => [u, v]);
  return points.flatMap((p, i) => {
    const before = points[(i + points.length - 1) % points.length], after = points[(i + 1) % points.length];
    const cut = (to: readonly [number, number]) => {
      const length = Math.hypot(to[0] - p[0], to[1] - p[1]);
      const t = Math.min(round, length / 2.2) / length;
      return [p[0] + (to[0] - p[0]) * t, p[1] + (to[1] - p[1]) * t];
    };
    const from = cut(before), to = cut(after);
    return Array.from({ length: steps + 1 }, (_, k): [number, number] => {
      const t = k / steps, s = 1 - t;
      return [s * s * from[0] + 2 * s * t * p[0] + t * t * to[0], s * s * from[1] + 2 * s * t * p[1] + t * t * to[1]];
    });
  });
}

/** Where the light catches a window, along the slant across it (0 to 1 or so): a broad soft streak, then a thin one. */
const STREAKS: readonly (readonly [slant: number, shine: number])[] = [[0.4, 0], [0.54, 1], [0.68, 1], [0.8, 0]];
const GLASS_LOW = new THREE.Color('#2c5566'), GLASS_HIGH = new THREE.Color('#86b9c9'), SHINE = new THREE.Color('#cfe8ea');

/**
 * A pane of glass with the outline `outline` (across, up), put in place by `place`: deep teal at
 * the bottom, sky blue at the top, with a soft streak of light slanting across (only when `shiny`).
 * The colours go in `tint`, on top of the glass's own colour.
 */
export function glazed(outline: readonly (readonly [number, number])[], place: (u: number, v: number) => Point, inside: Point, shiny = true): THREE.BufferGeometry {
  const us = outline.map(([u]) => u), vs = outline.map(([, v]) => v);
  const u0 = Math.min(...us), v0 = Math.min(...vs), wide = Math.max(...us) - u0, high = Math.max(...vs) - v0;
  const slant = (u: number, v: number) => ((u - u0) / wide) * 0.7 + ((v - v0) / high) * 0.35;
  const skin = new Skin();
  const colours = new Map<string, THREE.Color>();
  const put = (u: number, v: number): Point => {
    const p = place(u, v), s = slant(u, v);
    const colour = GLASS_LOW.clone().lerp(GLASS_HIGH, ((v - v0) / high) ** 1.3);
    if (shiny) {
      let shine = 0;
      for (let i = 0; i + 1 < STREAKS.length; i++) {
        const [s0, a0] = STREAKS[i], [s1, a1] = STREAKS[i + 1];
        if (s >= s0 && s <= s1) shine = Math.max(shine, a0 + (a1 - a0) * (s - s0) / (s1 - s0));
      }
      colour.lerp(SHINE, shine * 0.5);
    }
    colours.set(p.map((n) => Math.fround(n).toFixed(4)).join(), colour);
    return p;
  };
  // Cut along each edge of the streak, so its colours run true.
  let rest = outline.map(([u, v]) => [u, v] as [number, number]);
  for (const [edge] of shiny ? STREAKS : []) {
    const [below, above] = cutAlong(rest, (p) => slant(p[0], p[1]) - edge);
    if (below.length > 2) skin.fill(below.map(([u, v]) => put(u, v)), inside);
    rest = above;
  }
  if (rest.length > 2) skin.fill(rest.map(([u, v]) => put(u, v)), inside);
  const geometry = skin.geometry(20);
  const position = geometry.getAttribute('position'), tint = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const colour = colours.get([position.getX(i), position.getY(i), position.getZ(i)].map((n) => n.toFixed(4)).join()) ?? GLASS_LOW;
    tint.set([colour.r / GLASS_LOW.r, colour.g / GLASS_LOW.g, colour.b / GLASS_LOW.b], i * 3);
  }
  geometry.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  return geometry;
}

/** Cuts an outline with no dips in two, where `side` changes sign: the part below 0, and the part above. */
function cutAlong(outline: readonly [number, number][], side: (p: [number, number]) => number): [[number, number][], [number, number][]] {
  const below: [number, number][] = [], above: [number, number][] = [];
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length];
    const sp = side(p), sq = side(q);
    if (sp <= 0) below.push(p);
    if (sp >= 0) above.push(p);
    if ((sp < 0 && sq > 0) || (sp > 0 && sq < 0)) {
      const t = sp / (sp - sq);
      const cut: [number, number] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      below.push(cut);
      above.push(cut);
    }
  });
  return [below, above];
}
