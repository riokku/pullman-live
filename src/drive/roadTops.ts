import type * as THREE from 'three';

/** The road's triangles are filed in squares this big (metres). */
const CELL = 8;
/** A car follows the road surface within this much (metres) above or below where it is, so a road passing under a bridge stays under it. */
const REACH = 3;

/**
 * The top of the streets as they are drawn, for the wheels to roll on. The
 * strips float a little above the land (so they never flicker into the
 * hillside) and are lifted further over crests and at bridge ends (see
 * `ribbons.ts`), so their height can't be worked out from the land alone:
 * it's read from the drawn triangles themselves, filed by grid square so
 * a lookup only checks a handful of them.
 */
export class RoadTops {
  /** The drawn road's corners (x y z each) and which three make each triangle: the mesh's own, not copied. */
  private points: ArrayLike<number> = [];
  private triangles: ArrayLike<number> = [];
  private readonly grid = new Map<number, number[]>();

  constructor(geometry: THREE.BufferGeometry) {
    this.follow(geometry, 0);
  }

  /** Takes in the triangles added to the drawn road since the first `from` were filed. */
  follow(geometry: THREE.BufferGeometry, from = this.triangles.length / 3): void {
    this.points = geometry.getAttribute('position').array as ArrayLike<number>;
    const count = this.points.length / 3;
    this.triangles = (geometry.index?.array as ArrayLike<number> | undefined) ?? Array.from({ length: count }, (_, i) => i);
    for (let t = from; t < this.triangles.length / 3; t++) {
      const [ax, , az, bx, , bz, cx, , cz] = this.corners(t);
      const x0 = Math.floor(Math.min(ax, bx, cx) / CELL), x1 = Math.floor(Math.max(ax, bx, cx) / CELL);
      const z0 = Math.floor(Math.min(az, bz, cz) / CELL), z1 = Math.floor(Math.max(az, bz, cz) / CELL);
      for (let gx = x0; gx <= x1; gx++) {
        for (let gz = z0; gz <= z1; gz++) {
          const key = cellKey(gx, gz);
          const list = this.grid.get(key);
          if (list) list.push(t); else this.grid.set(key, [t]);
        }
      }
    }
  }

  /**
   * The top of the drawn road at (x, z), or null where there's no road. Where roads cross over
   * each other (a bridge over a street), the highest within reach of `near` (the car's height).
   */
  at(x: number, z: number, near = Infinity): number | null {
    let best: number | null = null;
    for (const t of this.grid.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = this.corners(t);
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (det === 0) continue;
      const a = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
      const b = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
      if (a < 0 || b < 0 || a + b > 1) continue;
      const y = a * ay + b * by + (1 - a - b) * cy;
      if (near !== Infinity && y > near + REACH) continue;
      if (best === null || y > best) best = y;
    }
    return best;
  }

  /** Triangle `t`'s three corners, x y z each. */
  private corners(t: number): [number, number, number, number, number, number, number, number, number] {
    const p = this.points, a = this.triangles[t * 3] * 3, b = this.triangles[t * 3 + 1] * 3, c = this.triangles[t * 3 + 2] * 3;
    return [p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]];
  }
}

const made = new WeakMap<THREE.BufferGeometry, RoadTops>();

/** The tops of a drawn street mesh, filed once and shared by the buses and the driving game. */
export function roadTopsOf(asphalt: THREE.BufferGeometry): RoadTops {
  let tops = made.get(asphalt);
  if (!tops) made.set(asphalt, tops = new RoadTops(asphalt));
  return tops;
}

/** One number for a grid square (squares run ±2^20 each way: far beyond the map). */
function cellKey(gx: number, gz: number): number {
  return (gx + 1048576) * 2097152 + (gz + 1048576);
}
