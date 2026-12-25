import type { SiteFix } from '../siteFixes';

/**
 * McCroskey Hall: the pale plaza at its south doors, the red brick paving that runs on from it, and the walks
 * from the street to its terrace and its north steps. Traced over the aerial photo; the north walk is from a
 * photo of 1956, as trees hide it from above.
 */
export const site: SiteFix = {
  name: 'McCroskey Hall',
  // Seen on photos: nothing grows in front of the north door.
  notTrees: [[787, -125]],
  campus: {
    walks: [
      { m: 'concrete', turn: -3, p: [767.4, -92.6, 769.8, -91, 778.2, -90.6, 778.2, -87.6, 784.6, -87.2, 784.4, -82, 775.4, -82, 769, -88.4] },
      { m: 'brick', turn: -3, p: [775, -82, 784.4, -82, 783.6, -70, 780, -70] },
      { m: 'concrete', turn: 87, p: [783.4, -136.6, 788, -136.6, 789, -130.4, 782, -130.2] },
    ],
  },
};
