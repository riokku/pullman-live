import type { SiteFix } from '../siteFixes';

/** Kenwood Square: its lot off Nye Street, the concrete patio by the front doors and the islands, traced from the aerial view. */
export const site: SiteFix = {
  name: 'Kenwood Square',
  paved: [
    { p: [165, -985, 181.5, -981, 181.5, -949, 187, -949, 187, -942.5, 181.5, -942.5, 181.5, -925, 164, -925, 164.5, -940] },
    { p: [150.5, -968, 161, -977.5, 164.8, -979.5, 164.6, -962.5, 163.8, -961.5, 159, -961.5, 150.5, -961.5], m: 'c', yard: true },
  ],
  bare: true,
  aisles: [
    { p: [173, -981, 173, -926.5], w: 6.4 },
  ],
  islands: [
    { p: [165.3, -959, 169, -959, 169, -956, 165.3, -956] },
  ],
};
