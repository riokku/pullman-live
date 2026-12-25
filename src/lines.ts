import type { FlatPoints } from './data';

/**
 * Small helpers for lines on the map (streets, banks, walls). Looking along a line,
 * "left" is `side` -1 and "right" is +1, as OpenStreetMap means them.
 */

/** How far (x, z) is from the segment (x0, z0)–(x1, z1). */
export function distanceToSegment(x: number, z: number, x0: number, z0: number, x1: number, z1: number): number {
  const dx = x1 - x0, dz = z1 - z0;
  const len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / len2)) : 0;
  return Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t));
}

/** The way along a line at its `i`th point (unit x, z): the average of the stretches either side, as `RibbonBuilder` uses. */
export function directionAt(line: readonly number[], i: number): { dx: number; dz: number } {
  const n = line.length / 2;
  const p = Math.max(i - 1, 0) * 2, q = Math.min(i + 1, n - 1) * 2;
  const dx = line[q] - line[p], dz = line[q + 1] - line[p + 1];
  const len = Math.hypot(dx, dz) || 1;
  return { dx: dx / len, dz: dz / len };
}

/** The line moved `distance` metres to one side (`side` -1 left, +1 right), point by point. */
export function offsetLine(line: FlatPoints, distance: number, side: -1 | 1): number[] {
  const out: number[] = [];
  for (let i = 0; i < line.length / 2; i++) {
    const { dx, dz } = directionAt(line, i);
    out.push(line[i * 2] - dz * distance * side, line[i * 2 + 1] + dx * distance * side);
  }
  return out;
}

/** A line's straight stretches, each `width` wide. */
export function lineStretches(line: FlatPoints, width: number): { x0: number; z0: number; x1: number; z1: number; width: number }[] {
  return Array.from({ length: line.length / 2 - 1 }, (_, i) => ({ x0: line[i * 2], z0: line[i * 2 + 1], x1: line[i * 2 + 2], z1: line[i * 2 + 3], width }));
}

const NOTHING: readonly never[] = [];
/** A grid square's number, from its column and row. */
function squareKey(i: number, k: number): number {
  return (i + 32768) * 65536 + (k + 32768);
}

/** Things kept in grid squares, to find those near a point quickly. */
export class SpatialGrid<T> {
  // Squares by number (a row of 65536 squares, offset so negative ones count too): quicker than text keys.
  private readonly cells = new Map<number, T[]>();

  constructor(private readonly cell: number) {}

  /** Adds `item` to every square its box touches. */
  add(minX: number, minZ: number, maxX: number, maxZ: number, item: T): void {
    const c = this.cell;
    for (let i = Math.floor(minX / c); i <= Math.floor(maxX / c); i++) {
      for (let k = Math.floor(minZ / c); k <= Math.floor(maxZ / c); k++) {
        const key = squareKey(i, k);
        const list = this.cells.get(key);
        if (list) list.push(item);
        else this.cells.set(key, [item]);
      }
    }
  }

  /** What's in the square holding (x, z) (things in other squares may be nearer; size the squares for that). */
  at(x: number, z: number): readonly T[] {
    return this.cells.get(squareKey(Math.floor(x / this.cell), Math.floor(z / this.cell))) ?? NOTHING;
  }
}

/** A stretch of a line, with how far either side of it counts (half a street's width, say). */
export interface Stretch { x0: number; z0: number; x1: number; z1: number; half: number; owner: number }

/** Every stretch of `lines` in a grid, each with its own half-width and the index of the line it's from. */
export function stretchGrid(lines: readonly { p: FlatPoints; half: number; owner: number }[], cell = 25): SpatialGrid<Stretch> {
  const grid = new SpatialGrid<Stretch>(cell);
  for (const line of lines) {
    for (let i = 2; i < line.p.length; i += 2) {
      const s = { x0: line.p[i - 2], z0: line.p[i - 1], x1: line.p[i], z1: line.p[i + 1], half: line.half, owner: line.owner };
      grid.add(Math.min(s.x0, s.x1) - s.half, Math.min(s.z0, s.z1) - s.half, Math.max(s.x0, s.x1) + s.half, Math.max(s.z0, s.z1) + s.half, s);
    }
  }
  return grid;
}
