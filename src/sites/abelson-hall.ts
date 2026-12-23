import type { SiteFix } from '../siteFixes';

/** Abelson Hall: the juniper bed at its north-east corner, and the end of the walk to its south wing. The rest of that walk, and the beds along the mall, are in campus-library-road.ts. */
export const site: SiteFix = {
  name: 'Abelson Hall',
  paved: [{ p: [902.6, 179.1, 904.8, 179.2, 904.8, 181.6, 902.5, 181.5], m: 'c' }],
  islands: [
    { p: [905.6, 132.8, 910.4, 133.1, 909.8, 143.2, 905, 142.9], top: 'bark' },
  ],
};
