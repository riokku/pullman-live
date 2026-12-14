/**
 * Which neighbourhoods are newer: their streets weren't there in 1975. `public/data/street-ages.json`,
 * as written by `tools/fetch-street-ages.mjs` from the USGS's 1975 aerial photo map of Pullman: a
 * grid of squares over the map, each newer ('1') or not ('0'). See
 * docs/decisions/0058-metal-poles-on-newer-streets.md.
 */
export interface StreetAges {
  /** Each square is this many metres across... */
  cell: number;
  /** ...and the grid starts at this corner of the map (its north-west). */
  west: number;
  north: number;
  /** A row of squares for each `cell` metres south from `north`, west to east. */
  newer: string[];
}

/** Whether (x, z) is in a neighbourhood built since 1975. Off the grid counts as older. */
export function inNewerNeighbourhood(ages: StreetAges, x: number, z: number): boolean {
  const i = Math.floor((x - ages.west) / ages.cell);
  const j = Math.floor((z - ages.north) / ages.cell);
  return ages.newer[j]?.[i] === '1';
}
