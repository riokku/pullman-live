import { CIRCLE_ISLANDS, islandOutline } from '../circleIslands';
import type { SiteFix } from '../siteFixes';

/** The islands in the middle of the dead-end streets' turning circles (see circleIslands.ts). */
export const site: SiteFix = {
  name: 'Turning circles with an island',
  islands: CIRCLE_ISLANDS.map(({ island }) => ({ p: islandOutline(island), top: island.top, street: true })),
};
