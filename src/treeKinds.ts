import type { MapData } from './data';
import type { TreeSpot } from './trees';

/**
 * The five kinds of tree the map draws. Nobody publishes which species stands
 * where in Pullman, so each tree's kind is picked from what the lidar measured
 * (evergreen or leafy, how slender) and where it stands, by what typically
 * grows there (Chris's choice):
 * - evergreens: ponderosa pines in the woods, out on the hills away from
 *   houses, and the very tallest anywhere; spruces in yards, parks and on
 *   campus, with the odd pine among them;
 * - leafy trees: cottonwoods (and willows) along the creeks; poplars where the
 *   crown is tall and narrow, like the windbreak rows on farms; otherwise
 *   round street and yard trees (maples, lindens and the like from the city's
 *   street-tree list).
 */
export type TreeKind = 'maple' | 'poplar' | 'cottonwood' | 'spruce' | 'pine';
export const TREE_KINDS: readonly TreeKind[] = ['maple', 'poplar', 'cottonwood', 'spruce', 'pine'];

/** Which kinds lose their leaves (and turn with the seasons). */
export const LEAFY: Record<TreeKind, boolean> = { maple: true, poplar: true, cottonwood: true, spruce: false, pine: false };

/** What's around a spot, for picking a tree's kind. */
export interface TreeSetting {
  byCreek(x: number, z: number): boolean;
  amongHouses(x: number, z: number): boolean;
  inWoods(x: number, z: number): boolean;
}

/** Evergreens at least this tall (m) are taken for ponderosa pines wherever they stand. */
const TALL_PINE = 24;
/** Among the houses, this share of the evergreens are pines; the rest are spruces. */
const PINES_IN_TOWN = 0.2;
/** A leafy tree at least this tall (m), and this many times taller than its crown is wide, is a poplar. */
const POPLAR_HEIGHT = 10;
const POPLAR_SLENDER = 2.6;

/** The kind of a tree. `roll` is a number from 0 to 1 that stays the same for the tree (its shade). */
export function treeKind(tree: Pick<TreeSpot, 'x' | 'z' | 'height' | 'radius' | 'conifer' | 'spruce'>, setting: TreeSetting, roll: number): TreeKind {
  const { x, z } = tree;
  if (tree.spruce) return 'spruce';
  if (tree.conifer) {
    if (setting.inWoods(x, z) || !setting.amongHouses(x, z) || tree.height >= TALL_PINE) return 'pine';
    return roll < PINES_IN_TOWN ? 'pine' : 'spruce';
  }
  if (setting.byCreek(x, z)) return 'cottonwood';
  if (tree.height >= POPLAR_HEIGHT && tree.height >= tree.radius * 2 * POPLAR_SLENDER) return 'poplar';
  return 'maple';
}

/** Creeks, houses and woods from the map data, looked up on a 10 m grid. */
export function treeSetting(map: Pick<MapData, 'buildings' | 'areas' | 'waterways'>, bounds: { minX: number; maxX: number; minZ: number; maxZ: number }): TreeSetting {
  const cell = 10;
  const cols = Math.ceil((bounds.maxX - bounds.minX) / cell) + 1;
  const rows = Math.ceil((bounds.maxZ - bounds.minZ) / cell) + 1;
  const index = (x: number, z: number) => {
    const c = Math.floor((x - bounds.minX) / cell), r = Math.floor((z - bounds.minZ) / cell);
    return c >= 0 && r >= 0 && c < cols && r < rows ? r * cols + c : -1;
  };
  const creek = new Uint8Array(cols * rows), houses = new Uint8Array(cols * rows), woods = new Uint8Array(cols * rows);
  const markAround = (grid: Uint8Array, x: number, z: number, reach: number) => {
    for (let dz = -reach; dz <= reach; dz += cell) {
      for (let dx = -reach; dx <= reach; dx += cell) {
        const i = index(x + dx, z + dz);
        if (i >= 0) grid[i] = 1;
      }
    }
  };
  // Within about 30 m of a creek or a pond.
  for (const w of map.waterways) {
    for (let i = 0; i + 3 < w.p.length; i += 2) {
      const [ax, az, bx, bz] = [w.p[i], w.p[i + 1], w.p[i + 2], w.p[i + 3]];
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / cell);
      for (let s = 0; s <= steps; s++) markAround(creek, ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps, 30);
    }
  }
  // Within about 60 m of a building.
  for (const b of map.buildings) markAround(houses, b.p[0], b.p[1], 60);
  for (const a of map.areas) {
    if (a.k === 'water') for (let i = 0; i < a.p.length; i += 2) markAround(creek, a.p[i], a.p[i + 1], 30);
    if (a.k === 'wood') fillArea(woods, a.p, bounds.minX, bounds.minZ, cell, cols, rows);
  }
  return {
    byCreek: (x, z) => creek[index(x, z)] === 1,
    amongHouses: (x, z) => houses[index(x, z)] === 1,
    inWoods: (x, z) => woods[index(x, z)] === 1,
  };
}

/** Marks the grid squares whose middles are inside an outline. */
function fillArea(grid: Uint8Array, p: number[], minX: number, minZ: number, cell: number, cols: number, rows: number): void {
  for (let r = 0; r < rows; r++) {
    const z = minZ + (r + 0.5) * cell;
    const xs: number[] = [];
    for (let i = 0; i + 3 < p.length; i += 2) {
      const za = p[i + 1], zb = p[i + 3];
      if ((za <= z) !== (zb <= z)) xs.push(p[i] + ((z - za) / (zb - za)) * (p[i + 2] - p[i]));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k] - minX) / cell - 0.5)), c1 = Math.min(cols - 1, Math.floor((xs[k + 1] - minX) / cell - 0.5));
      for (let c = c0; c <= c1; c++) grid[r * cols + c] = 1;
    }
  }
}
