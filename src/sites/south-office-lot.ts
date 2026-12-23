import type { SiteFix } from '../siteFixes';

/** The lot round the long building by the south end of town: a raised corner and two planted corners. */
export const site: SiteFix = {
  name: 'Lot round the south office building',
  islands: [
    // The raised corner by the building.
    { p: [-193.6, 1799.5, -192.1, 1796.2, -190.7, 1795.7, -189.8, 1796.9, -190.2, 1799.3, -190.5, 1801, -194.2, 1800.7], top: 'concrete' },
    // The lawn by the east walk.
    { p: [-151.6, 1806.4, -144.3, 1808.9, -147.9, 1809.6, -148.5, 1811.5, -153, 1811.6] },
    // The bed at the south-east corner.
    { p: [-160.1, 1846.5, -159.1, 1844.6, -155, 1844, -153.8, 1846.2, -154, 1849.2, -156.4, 1850.9, -160.4, 1850.5], top: 'bark' },
  ],
};
