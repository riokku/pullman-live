import * as THREE from 'three';
import { paintedLight } from './vehicleKit';

/**
 * Soft shapes for the storybook people (see `peopleKit.ts`): rounded tubes, sheets wrapped round a
 * body or a head, ribbons and little discs. Each is shaded smoothly on its own, and keeps a crisp
 * edge where it meets the next. Angles go round from the front (+z, 0) towards the left (+x).
 */

export interface Point { x: number; y: number; z: number }

/** One ring of a tube: how high, how wide and deep, where its middle is, and its colour. */
export interface Ring {
  y: number;
  rx: number;
  rz: number;
  x?: number;
  z?: number;
  colour: string;
  /** Lighter (above 1) or darker (below 1) than its colour. */
  shade?: number;
}

export interface TubeLook {
  sides: number;
  /** 2 for an oval; more for squarer corners. */
  square?: number;
  /** A change of width (1 for none) and of shade at an angle, for pleats and folds. */
  fold?: (angle: number, ring: number) => { wide?: number; shade?: number };
  /** Leaves the top or bottom open (hidden inside another shape). */
  open?: 'top' | 'bottom' | 'both';
}

/** Where a ring's edge is at an angle. */
export function ringPoint(ring: Pick<Ring, 'y' | 'rx' | 'rz' | 'x' | 'z'>, angle: number, square = 2, wide = 1): Point {
  const s = Math.sin(angle), c = Math.cos(angle), e = 2 / square;
  return {
    x: (ring.x ?? 0) + Math.sign(s) * Math.abs(s) ** e * ring.rx * wide,
    y: ring.y,
    z: (ring.z ?? 0) + Math.sign(c) * Math.abs(c) ** e * ring.rz * wide,
  };
}

/** Gathers shapes into one geometry, each corner with its colour, the way it faces and its limb. */
export class Sculpture {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  private readonly limbs: number[] = [];
  private readonly index: number[] = [];
  private limb: [number, number, number, number] = [0, 0, 0, 0];
  private readonly light = new THREE.Color();
  /** Moves every point added from now on (for a child's bigger head); null for none. */
  reshape: ((p: Point) => Point) | null = null;

  /** `tall` is how tall the person stands, for the painted light: cool at the feet, warm at the top. */
  constructor(private readonly tall: number) {}

  /** What's added from now on swings with `limb` (see `LIMB`) about `pivot`. */
  movesWith(limb: number, pivot: readonly [number, number, number] = [0, 0, 0]): void {
    this.limb = [pivot[0], pivot[1], pivot[2], limb];
  }

  /** Adds corners joined by `faces` (three at a time), rounded off by sharing each corner's direction. */
  mesh(corners: readonly Point[], faces: readonly number[], colours: readonly THREE.Color[]): void {
    const points = this.reshape ? corners.map(this.reshape) : corners;
    // Corners in one place share a direction, so a change of colour or a seam doesn't show as a crease.
    const places = new Map<number, THREE.Vector3>();
    const normals = points.map((p) => {
      const place = (Math.round(p.x * 5000) + 16384) * 2 ** 34 + (Math.round(p.y * 5000) + 16384) * 2 ** 17 + Math.round(p.z * 5000) + 16384;
      const shared = places.get(place) ?? new THREE.Vector3();
      places.set(place, shared);
      return shared;
    });
    const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
    const start = this.positions.length / 3;
    for (let f = 0; f < faces.length; f += 3) {
      const i = faces[f], j = faces[f + 1], k = faces[f + 2];
      const p = points[i], q = points[j], r = points[k];
      a.set(q.x - p.x, q.y - p.y, q.z - p.z);
      b.set(r.x - p.x, r.y - p.y, r.z - p.z);
      n.crossVectors(a, b);
      if (n.lengthSq() < 1e-16) continue; // nothing to see: two corners in one place
      normals[i].add(n);
      normals[j].add(n);
      normals[k].add(n);
      this.index.push(start + i, start + j, start + k);
    }
    for (const normal of places.values()) normal.normalize();
    points.forEach((p, i) => {
      const normal = normals[i];
      this.positions.push(p.x, p.y, p.z);
      this.normals.push(normal.x, normal.y, normal.z);
      // The painted light: warm towards the top, and lighter on tops than underneath.
      paintedLight(p.y, this.tall, this.light);
      const tone = 1 + normal.y * (normal.y > 0 ? 0.07 : 0.16);
      const c = colours[i];
      this.colours.push(c.r * this.light.r * tone, c.g * this.light.g * tone, c.b * this.light.b * tone);
      this.limbs.push(this.limb[0], this.limb[1], this.limb[2], this.limb[3]);
    });
  }

  /**
   * A sheet of `rows` by `columns` corners, listed from the top row down and, seen from outside,
   * from left to right; `wrap` joins the last column to the first.
   */
  sheet(rows: number, columns: number, wrap: boolean, at: (row: number, column: number) => Point, colour: (row: number, column: number) => THREE.Color): void {
    const points: Point[] = [], colours: THREE.Color[] = [], faces: number[] = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) { points.push(at(r, c)); colours.push(colour(r, c)); }
    for (let r = 0; r + 1 < rows; r++) {
      for (let c = 0; c < (wrap ? columns : columns - 1); c++) {
        const p = r * columns + c, q = r * columns + ((c + 1) % columns);
        faces.push(p, p + columns, q, q, p + columns, q + columns);
      }
    }
    this.mesh(points, faces, colours);
  }

  /** A soft tube through `rings`, from the top down, closed at the ends. Two rings in one place make a crisp change of colour. */
  tube(rings: readonly Ring[], { sides, square = 2, fold, open }: TubeLook): void {
    const points: Point[] = [], colours: THREE.Color[] = [], faces: number[] = [];
    rings.forEach((ring, r) => {
      for (let s = 0; s < sides; s++) {
        const angle = (s / sides) * Math.PI * 2;
        const f = fold?.(angle, r);
        points.push(ringPoint(ring, angle, square, f?.wide ?? 1));
        colours.push(tint(ring.colour, (ring.shade ?? 1) * (f?.shade ?? 1)));
      }
    });
    for (let r = 0; r + 1 < rings.length; r++) {
      const a = rings[r], b = rings[r + 1];
      if (a.y === b.y && a.rx === b.rx && a.rz === b.rz) continue;
      for (let s = 0; s < sides; s++) {
        const p = r * sides + s, q = r * sides + ((s + 1) % sides);
        faces.push(p, p + sides, q, q, p + sides, q + sides);
      }
    }
    const end = (ring: Ring, first: number, top: boolean) => {
      const middle = points.length;
      points.push({ x: ring.x ?? 0, y: ring.y, z: ring.z ?? 0 });
      colours.push(tint(ring.colour, ring.shade ?? 1));
      for (let s = 0; s < sides; s++) {
        const p = first + s, q = first + ((s + 1) % sides);
        if (top) faces.push(middle, p, q);
        else faces.push(middle, q, p);
      }
    };
    if (open !== 'top' && open !== 'both') end(rings[0], 0, true);
    if (open !== 'bottom' && open !== 'both') end(rings[rings.length - 1], (rings.length - 1) * sides, false);
    this.mesh(points, faces, colours);
  }

  /** A soft ball, wider or flatter by `rx`, `ry`, `rz`, with `bands` rings between its top and bottom. */
  ball(middle: Point, rx: number, ry: number, rz: number, colour: string, sides: number, bands: number): void {
    const rings: Ring[] = [];
    for (let i = 0; i < bands; i++) {
      // (The ends are flat caps a little in from the poles.)
      const a = ((i + 0.45) / (bands - 0.1)) * Math.PI;
      rings.push({ x: middle.x, z: middle.z, y: middle.y + Math.cos(a) * ry, rx: Math.sin(a) * rx, rz: Math.sin(a) * rz, colour });
    }
    this.tube(rings, { sides });
  }

  /** A flat ribbon along `path`, facing `out` at each point, `wide` across there. */
  ribbon(path: readonly { at: Point; out: Point; wide: number }[], colour: string): void {
    const along = new THREE.Vector3(), out = new THREE.Vector3();
    const across = path.map((p, i) => {
      const a = path[Math.max(0, i - 1)].at, b = path[Math.min(path.length - 1, i + 1)].at;
      along.set(b.x - a.x, b.y - a.y, b.z - a.z);
      return new THREE.Vector3().crossVectors(along, out.set(p.out.x, p.out.y, p.out.z)).normalize().multiplyScalar(p.wide / 2);
    });
    this.sheet(path.length, 2, false, (r, c) => {
      const p = path[r].at, w = across[r], side = c === 0 ? 1 : -1;
      return { x: p.x + w.x * side, y: p.y + w.y * side, z: p.z + w.z * side };
    }, () => tint(colour));
  }

  /** A little round spot: `edge` points round `middle`, anticlockwise from outside, fading from one colour to the other. */
  spot(middle: Point, edge: readonly Point[], inside: THREE.Color, rim: THREE.Color): void {
    const faces: number[] = [];
    edge.forEach((_, i) => faces.push(0, i + 1, ((i + 1) % edge.length) + 1));
    this.mesh([middle, ...edge], faces, [inside, ...edge.map(() => rim)]);
  }

  /** The finished geometry, `scale` times the size. */
  finish(scale: number): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions.map((v) => v * scale), 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    geometry.setAttribute('paint', new THREE.Float32BufferAttribute(new Float32Array(this.positions.length / 3), 1));
    // Joints scale with the person; the shin's knee-to-hip length (its kind's fraction) does too.
    const limbs = this.limbs.map((v, i) => (i % 4 === 3 ? Math.floor(v) + (v % 1) * scale : v * scale));
    geometry.setAttribute('limb', new THREE.Float32BufferAttribute(limbs, 4));
    geometry.setIndex(this.index);
    geometry.computeBoundingBox();
    return geometry;
  }
}

/** Colours already read from their names, as reading one is slow and every corner asks. */
const READ = new Map<string, THREE.Color>();

/** A colour, lighter (above 1) or darker (below 1). */
export function tint(hex: string, by = 1): THREE.Color {
  let colour = READ.get(hex);
  if (!colour) READ.set(hex, colour = new THREE.Color(hex));
  return colour.clone().multiplyScalar(by);
}

/** The same, as a colour's name. */
export function shade(hex: string, by: number): string {
  return `#${tint(hex, by).getHexString()}`;
}

/** A value read off a list of [at, value] pairs in order, sliding between them. */
export function along(list: readonly (readonly [number, number])[], at: number): number {
  if (at <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) {
    const [b, vb] = list[i], [a, va] = list[i - 1];
    if (at <= b) return va + ((vb - va) * (at - a)) / (b - a || 1);
  }
  return list[list.length - 1][1];
}
