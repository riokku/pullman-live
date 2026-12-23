import type { SiteFix } from '../siteFixes';

/** The lot round a square lawn, with a grassy strip between the rows north of it. */
export const site: SiteFix = {
  name: 'Lawn lot',
  islands: [
    // The lawn in the middle.
    { p: [623.8, 1514.2, 657.2, 1517.2, 655.8, 1535.3, 622.6, 1531.8] },
    // The strip between the north rows.
    { p: [624.4, 1494.4, 625.7, 1494.1, 645.1, 1495.6, 657.6, 1497.2, 657.6, 1498, 644.1, 1497.8, 625.5, 1495.6] },
  ],
};
