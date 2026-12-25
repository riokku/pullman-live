import { CURB_WIDTH, type StreetSides } from './curbs';
import type { FlatPoints, MapData, MapRoad } from './data';
import { distanceToSegment, SpatialGrid } from './lines';
import { insideRing } from './parkingLots';
import { BEHIND_CURB_WIDTH, inDowntown } from './neighbourhoodSidewalks';
import type { Bulb } from './turningCircles';

/**
 * Trees standing in the street. The survey marks the top of a tree's crown, to the metre, and a
 * crown often leans out over the street, so about one tree in forty came out with its trunk on
 * the asphalt, in the curb or on the sidewalk right behind it. Those step straight back to just
 * behind it. See docs/decisions/0256-yard-polish.md.
 */

/** A trunk stands at least this far behind the curb or the sidewalk (metres). */
export const TRUNK_BEHIND = 0.4;
/** A tree with nowhere clear within this far (metres) stays where it is. */
const FURTHEST = 4.5;
/** A tree near a corner may have to step back from more than one street. */
const STEPS = 4;

/** How far out from a street's middle its curb and the sidewalk right behind it reach, on one side. */
function reachOf(road: MapRoad, side: StreetSides['left'] | null, x: number, z: number): number {
  const curb = side && side !== 'n' ? CURB_WIDTH : 0;
  return road.w / 2 + curb + (side === 'y' && !inDowntown(x, z) ? BEHIND_CURB_WIDTH : 0);
}

/** One straight piece of a street, and how far each side of it reaches. */
interface Piece { x0: number; z0: number; x1: number; z1: number; road: MapRoad; sides: StreetSides | null }

/**
 * Steps the trees (five numbers each: x, z, height, radius, evergreen) back off the streets, their
 * curbs and the sidewalks behind them. One with nowhere clear to go stays where it was, as do those `kept`.
 */
export function treesOffStreets(
  trees: number[], map: Pick<MapData, 'roads' | 'buildings'>, sides: readonly (StreetSides | null)[], bulbs: readonly Bulb[] = [], kept: (x: number, z: number) => boolean = () => false,
): number {
  const pieces = new SpatialGrid<Piece>(20), houses = new SpatialGrid<FlatPoints>(25);
  map.roads.forEach((road, i) => {
    if (road.k === 'path' || road.b === 1) return;
    const reach = road.w / 2 + CURB_WIDTH + BEHIND_CURB_WIDTH + TRUNK_BEHIND;
    for (let k = 0; k + 3 < road.p.length; k += 2) {
      const [x0, z0, x1, z1] = road.p.slice(k, k + 4);
      if (x0 === x1 && z0 === z1) continue;
      pieces.add(Math.min(x0, x1) - reach, Math.min(z0, z1) - reach, Math.max(x0, x1) + reach, Math.max(z0, z1) + reach, { x0, z0, x1, z1, road, sides: sides[i] ?? null });
    }
  });
  for (const { p } of map.buildings) {
    const xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2 === 1);
    houses.add(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), p);
  }
  /** Where a trunk at (x, z) steps back to, off the street it's furthest onto, or null if it's clear of them all. */
  const back = (x: number, z: number): [number, number] | null => {
    let over = 0.01, to: [number, number] | null = null;
    for (const { x0, z0, x1, z1, road, sides: s } of pieces.at(x, z)) {
      const away = distanceToSegment(x, z, x0, z0, x1, z1), dx = x1 - x0, dz = z1 - z0, length = Math.hypot(dx, dz);
      // Right of the line is +1 (x east, z south), as `StreetSides` has it.
      const side = dx * (z - z0) - dz * (x - x0) < 0 ? -1 : 1;
      const by = reachOf(road, s && (side < 0 ? s.left : s.right), x, z) + TRUNK_BEHIND - away;
      if (by <= over) continue;
      over = by;
      const along = ((x - x0) * dx + (z - z0) * dz) / length;
      // Straight out from the street's side, or round its end.
      const beside = along >= 0 && along <= length && away > 0.01;
      const [ox, oz] = beside || away <= 0.01 ? [(-dz / length) * side, (dx / length) * side] : along < 0 ? [(x - x0) / away, (z - z0) / away] : [(x - x1) / away, (z - z1) / away];
      to = [x + ox * by, z + oz * by];
    }
    for (const b of bulbs) {
      const away = Math.hypot(x - b.x, z - b.z);
      const by = b.r + (b.curb ? CURB_WIDTH : 0) + (b.sidewalk ? BEHIND_CURB_WIDTH : 0) + TRUNK_BEHIND - away;
      if (by <= over || away > b.r + 3 || away < 0.01) continue;
      over = by;
      to = [x + ((x - b.x) / away) * by, z + ((z - b.z) / away) * by];
    }
    return to;
  };
  let moved = 0;
  for (let t = 0; t + 4 < trees.length; t += 5) {
    if (kept(trees[t], trees[t + 1])) continue;
    let at: [number, number] = [trees[t], trees[t + 1]], next = back(...at);
    if (!next) continue;
    for (let step = 1; next && step < STEPS; step++) {
      at = next;
      next = back(...at);
    }
    if (next || Math.hypot(at[0] - trees[t], at[1] - trees[t + 1]) > FURTHEST || houses.at(...at).some((p) => insideRing(at[0], at[1], p))) continue;
    [trees[t], trees[t + 1]] = at;
    moved++;
  }
  return moved;
}
