import type { MapData } from './data';

/**
 * Where the town's grass grows wild (decision 0293). The map only says what's a park, a field or a
 * lot, so the rest of the green ground was drawn as one big mown lawn, right up the hillsides.
 * Pullman's open slopes are really tall bunchgrass with wildflowers in spring. Grass is left wild
 * where nobody would mow it: well away from buildings, streets, paths and everything mapped, and
 * only where there's a good stretch of it, so the lawns between buildings stay lawns.
 */

/** Size of a square of the wild ground's map (m). */
export const WILD_CELL = 6;
/** Mown this far out from a building's walls (m): a yard... */
const YARD = 22;
/** ...from a street's edge, and from a path's. */
const VERGE = 9, PATH_VERGE = 5;
/** A smaller stretch of open ground than this is mown (square metres). */
export const SMALLEST_WILD = 16_000;

export interface WildGround {
  /** 0 (mown) to 255 (wild) for each square, row by row from the north-west. */
  cells: Uint8Array;
  cols: number;
  rows: number;
  /** Its north-west corner. */
  minX: number;
  minZ: number;
  /** How wild it is at a point: 0 to 1. */
  at(x: number, z: number): number;
}

export function wildGround(map: Pick<MapData, 'buildings' | 'roads' | 'areas'>, { minX, minZ, maxX, maxZ }: { minX: number; minZ: number; maxX: number; maxZ: number }): WildGround {
  const cols = Math.ceil((maxX - minX) / WILD_CELL), rows = Math.ceil((maxZ - minZ) / WILD_CELL);
  const open = new Uint8Array(cols * rows).fill(1);
  const column = (x: number) => (x - minX) / WILD_CELL - 0.5, row = (z: number) => (z - minZ) / WILD_CELL - 0.5;
  /** Mows everything within `reach` of a line (or of an outline's edge). */
  const mowLine = (p: readonly number[], reach: number) => {
    const r = reach / WILD_CELL;
    for (let i = 2; i < p.length; i += 2) {
      const ax = column(p[i - 2]), az = row(p[i - 1]), dx = column(p[i]) - ax, dz = row(p[i + 1]) - az, long = dx * dx + dz * dz || 1;
      for (let z = Math.max(0, Math.ceil(Math.min(az, az + dz) - r)); z <= Math.min(rows - 1, Math.max(az, az + dz) + r); z++) {
        for (let x = Math.max(0, Math.ceil(Math.min(ax, ax + dx) - r)); x <= Math.min(cols - 1, Math.max(ax, ax + dx) + r); x++) {
          const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / long));
          if ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2 <= r * r) open[z * cols + x] = 0;
        }
      }
    }
  };
  /** Mows everything inside an outline. */
  const mowInside = (p: readonly number[]) => {
    let top = Infinity, bottom = -Infinity;
    for (let i = 1; i < p.length; i += 2) { top = Math.min(top, row(p[i])); bottom = Math.max(bottom, row(p[i])); }
    for (let z = Math.max(0, Math.ceil(top)); z <= Math.min(rows - 1, bottom); z++) {
      const crossings: number[] = [];
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const az = row(p[j + 1]), bz = row(p[i + 1]);
        if (az > z !== bz > z) crossings.push(column(p[j]) + ((z - az) / (bz - az)) * (column(p[i]) - column(p[j])));
      }
      crossings.sort((a, b) => a - b);
      for (let k = 0; k + 1 < crossings.length; k += 2) {
        for (let x = Math.max(0, Math.ceil(crossings[k])); x <= Math.min(cols - 1, crossings[k + 1]); x++) open[z * cols + x] = 0;
      }
    }
  };
  for (const { p } of map.buildings) { mowInside(p); mowLine(p, YARD); }
  for (const { p, w, k } of map.roads) mowLine(p, w / 2 + (k === 'path' ? PATH_VERGE : VERGE));
  // Woods keep their own long grass (`grassTufts.ts`).
  for (const { p, k } of map.areas) { mowInside(p); mowLine(p, k === 'farm' || k === 'water' ? 2 : 6); }
  mowScraps(open, cols, rows);
  const cells = soften(soften(open.map((o) => o * 255), cols, rows), cols, rows);
  const at = (x: number, z: number): number => {
    const c = Math.min(cols - 1.001, Math.max(0, column(x))), r = Math.min(rows - 1.001, Math.max(0, row(z)));
    const i = Math.floor(r) * cols + Math.floor(c), tx = c % 1, tz = r % 1;
    return ((cells[i] * (1 - tx) + cells[i + 1] * tx) * (1 - tz) + (cells[i + cols] * (1 - tx) + cells[i + cols + 1] * tx) * tz) / 255;
  };
  return { cells, cols, rows, minX, minZ, at };
}

/** Mows every stretch of open ground too small to be left wild. */
function mowScraps(open: Uint8Array, cols: number, rows: number): void {
  const seen = new Uint8Array(open.length);
  for (let start = 0; start < open.length; start++) {
    if (!open[start] || seen[start]) continue;
    const stretch = [start];
    seen[start] = 1;
    for (let k = 0; k < stretch.length; k++) {
      const i = stretch[k], x = i % cols;
      for (const [next, inside] of [[i - 1, x > 0], [i + 1, x < cols - 1], [i - cols, i >= cols], [i + cols, i < cols * (rows - 1)]] as const) {
        if (!inside || !open[next] || seen[next]) continue;
        seen[next] = 1;
        stretch.push(next);
      }
    }
    if (stretch.length * WILD_CELL ** 2 < SMALLEST_WILD) for (const i of stretch) open[i] = 0;
  }
}

/** Each square the average of itself and its neighbours, so wild grass thins out into lawn. */
function soften(from: Uint8Array, cols: number, rows: number): Uint8Array {
  const to = new Uint8Array(from.length);
  for (let z = 1; z < rows - 1; z++) {
    for (let x = 1; x < cols - 1; x++) {
      const i = z * cols + x;
      to[i] = (from[i - cols - 1] + from[i - cols] + from[i - cols + 1] + from[i - 1] + from[i] + from[i + 1] + from[i + cols - 1] + from[i + cols] + from[i + cols + 1]) / 9;
    }
  }
  return to;
}
