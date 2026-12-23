import type { SiteFix } from '../siteFixes';

/** Northside Residence Hall: the broad pavement between it and Cougar Way, with its young trees and corner bed. Traced over the aerial photo. */
export const site: SiteFix = {
  name: 'Northside Residence Hall',
  campus: {
    walks: [
      { m: 'concrete', turn: -41, p: [1171, -337.4, 1223.8, -379, 1227, -379.6, 1229.4, -376.2, 1168.6, -318.7, 1165.6, -322.6, 1167.6, -327, 1168, -332.1] },
    ],
    trees: { turn: -41, p: [1224.2, -373.6, 1217.6, -367.2] },
  },
  islands: [
    { top: 'bark', p: [1168.2, -332.1, 1171.4, -336.5, 1179, -342.5, 1180.7, -341.2, 1180.3, -338.9, 1169.4, -331.5] },
  ],
};
