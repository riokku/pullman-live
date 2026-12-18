import * as THREE from 'three';

/**
 * Shapes shared by the storybook vehicles built in code (the bus in `transit/busModel.ts`, the
 * cars in `carKit.ts`): rounded slabs seen from the side, boxes, and the painted light. A vehicle
 * is built facing +z with its left side towards +x, 1 unit = 1 m, its wheels on the ground at 0.
 */

/** The roundness of each corner of a slab seen from the side, in metres. */
export interface Corners {
  topFront: number;
  topBack: number;
  bottomFront: number;
  bottomBack: number;
}

/** How far the edges of a slab are rounded off across its width. */
const BEVEL = 0.06;

/**
 * A slab running from `z0` to `z1` along the vehicle and from `y0` to `y1` up, `width` across,
 * with its corners rounded as seen from the side and its edges softened across.
 */
export function roundedSlab(z0: number, z1: number, y0: number, y1: number, width: number, corners: Corners): THREE.BufferGeometry {
  // The bevel grows the outline, so the outline drawn is that much smaller.
  const a = z0 + BEVEL, b = z1 - BEVEL, c = y0 + BEVEL, d = y1 - BEVEL;
  const r = (v: number) => Math.max(0, Math.min(v - BEVEL, (b - a) / 2, (d - c) / 2));
  const tf = r(corners.topFront), tb = r(corners.topBack), bf = r(corners.bottomFront), bb = r(corners.bottomBack);
  const shape = new THREE.Shape();
  shape.moveTo(a + bb, c);
  shape.lineTo(b - bf, c);
  if (bf) shape.absarc(b - bf, c + bf, bf, -Math.PI / 2, 0, false);
  shape.lineTo(b, d - tf);
  if (tf) shape.absarc(b - tf, d - tf, tf, 0, Math.PI / 2, false);
  shape.lineTo(a + tb, d);
  if (tb) shape.absarc(a + tb, d - tb, tb, Math.PI / 2, Math.PI, false);
  shape.lineTo(a, c + bb);
  if (bb) shape.absarc(a + bb, c + bb, bb, Math.PI, (3 * Math.PI) / 2, false);
  return pushedAcross(shape, width);
}

/**
 * A slab with the outline `points` (along the vehicle, z, and up, y; anticlockwise seen from the
 * left, +x), its corners rounded by `round` and its edges softened across, `width` across.
 */
export function profileSlab(points: readonly [number, number][], width: number, round: number): THREE.BufferGeometry {
  return pushedAcross(roundedOutline(offsetOutline(points, -BEVEL), round), width);
}

/** The outline `points` (z, y) as a shape with its corners rounded off by `round` metres (less on short edges). */
export function roundedOutline(points: readonly [number, number][], round: number): THREE.Shape {
  const inner = points;
  const shape = new THREE.Shape();
  inner.forEach((p, i) => {
    const before = inner[(i + inner.length - 1) % inner.length], after = inner[(i + 1) % inner.length];
    const cut = (to: [number, number]) => {
      const length = Math.hypot(to[0] - p[0], to[1] - p[1]);
      const t = Math.min(round, length / 2.2) / length;
      return [p[0] + (to[0] - p[0]) * t, p[1] + (to[1] - p[1]) * t] as const;
    };
    const [inZ, inY] = cut(before), [outZ, outY] = cut(after);
    if (i === 0) shape.moveTo(inZ, inY);
    else shape.lineTo(inZ, inY);
    shape.quadraticCurveTo(p[0], p[1], outZ, outY);
  });
  shape.closePath();
  return shape;
}

/** An outline (anticlockwise) moved out by `by` metres on every side (in, if `by` is negative). */
export function offsetOutline(points: readonly [number, number][], by: number): [number, number][] {
  const n = points.length;
  // Each edge moved along its outward normal, then each corner where two moved edges meet.
  const lines = points.map((a, i) => {
    const b = points[(i + 1) % n];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nz = (b[1] - a[1]) / length, ny = -(b[0] - a[0]) / length;
    return { z: a[0] + nz * by, y: a[1] + ny * by, dz: b[0] - a[0], dy: b[1] - a[1] };
  });
  return lines.map((line, i) => {
    const prev = lines[(i + n - 1) % n];
    const det = prev.dz * line.dy - prev.dy * line.dz;
    if (Math.abs(det) < 1e-9) return [line.z, line.y];
    const t = ((line.z - prev.z) * line.dy - (line.y - prev.y) * line.dz) / det;
    return [prev.z + prev.dz * t, prev.y + prev.dy * t];
  });
}

/** A side-view outline pushed out across the vehicle (x), centred, with softened edges. */
function pushedAcross(shape: THREE.Shape, width: number): THREE.BufferGeometry {
  const depth = width - 2 * BEVEL;
  const slab = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 1, curveSegments: 4 });
  // The outline is drawn along the vehicle (z) and up (y) and pushed out across it (x), centred.
  return slab.rotateY(-Math.PI / 2).translate(depth / 2, 0, 0);
}

/** A flat panel with the outline `points` (z, y) lying on the vehicle's side at `x`, facing out (+x if `x` > 0). */
export function sideShape(points: readonly [number, number][], x: number): THREE.BufferGeometry {
  const side = Math.sign(x) || 1;
  // Drawn in its own plane facing +z, then turned to face the side; the +x side's outline is mirrored so it lands the right way round.
  const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(side > 0 ? -z : z, y)));
  return new THREE.ShapeGeometry(shape).rotateY((side * Math.PI) / 2).translate(x, 0, 0);
}

/** A box `w` wide, `h` tall and `l` long, its bottom `y` up. */
export function box(w: number, h: number, l: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(w, h, l).translate(x, y + h / 2, z);
}

const COOL = new THREE.Color(0.8, 0.84, 0.95);
const WARM = new THREE.Color(1.06, 1.03, 0.95);

/** The painted light at a height on a vehicle `tall` metres tall: cool and a little darker underneath, warm on top. */
export function paintedLight(y: number, tall: number, into = new THREE.Color()): THREE.Color {
  const t = THREE.MathUtils.smoothstep(y / tall, 0.05, 0.95);
  return into.copy(COOL).lerp(WARM, t);
}
