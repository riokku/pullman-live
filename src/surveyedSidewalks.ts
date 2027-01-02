import type { MapRoad } from './data';

/**
 * Streets near campus with a curb and sidewalk along both sides, as aerial photos show, where
 * OpenStreetMap doesn't say and `curbs.ts` guessed a side had none: it goes by how many houses
 * face a street, and a few big buildings don't add up to enough. See decision 0392.
 * (Kamiaken Street's hillside below Maple Street really has none.)
 */
export const BOTH_SIDES: readonly { street: string; /** Where its stretch on the map starts (x, z). */ from: readonly [number, number] }[] = [
  { street: 'Northeast Palouse Street', from: [-75, 57] },
  { street: 'Northeast Whitman Street', from: [-97, -88] },
  { street: 'Northeast Linden Street', from: [810, -228] },
  { street: 'Northeast Oak Street', from: [525, -43] },
  { street: 'Northeast Morton Street', from: [63, 45] },
  { street: 'Northeast California Street', from: [703, -412] },
  { street: 'Northeast Ruby Street', from: [515, -424] },
  { street: 'Northeast Colorado Street', from: [356, -393] },
  { street: 'Northeast Thatuna Street', from: [844, -189] },
  { street: 'Northeast Cougar Way', from: [775, -271] },
  { street: 'Northeast Cougar Way', from: [794, -271] },
];

/** Notes those streets' sidewalks, before anything asks where the curbs go. What OpenStreetMap does say stands. */
export function noteSidewalks(roads: readonly MapRoad[]): void {
  for (const { street, from: [x, z] } of BOTH_SIDES) {
    const road = roads.find((r) => r.n === street && r.k !== 'path' && Math.hypot(r.p[0] - x, r.p[1] - z) < 1.5);
    if (road) road.sw = (road.sw ?? '??').replaceAll('?', 'y');
  }
}
