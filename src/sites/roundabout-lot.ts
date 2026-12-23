import type { SiteFix } from '../siteFixes';

/** The research park lot east of the small roundabout: beds by the building and two square planters. */
export const site: SiteFix = {
  name: 'Lot east of the roundabout',
  islands: [
    // The bed at the north end of the building row.
    { p: [710.9, -1914.7, 714.7, -1916, 715.9, -1915.2, 715.6, -1913.8, 711.7, -1912.5], top: 'bark' },
    // The bed by the entrance, north of the walk.
    { p: [714.5, -1904.8, 719.1, -1906.4, 720, -1904.3, 715.3, -1902.6], top: 'bark' },
    // The walk to the entrance.
    { p: [715.3, -1902.6, 720, -1904.3, 720.7, -1902.4, 716.1, -1900.8], top: 'concrete' },
    // The bed by the entrance, south of the walk.
    { p: [716.1, -1900.8, 720.7, -1902.4, 720.8, -1899.8, 716.9, -1898.6], top: 'bark' },
    // The bed at the south end of the building row.
    { p: [733.4, -1860.5, 736.7, -1862.1, 737.2, -1860.7, 735.6, -1858, 734.7, -1857.2], top: 'bark' },
    // The north planter.
    { p: [722.4, -1931.2, 725.7, -1931.4, 726.3, -1928.4, 723, -1927.9], top: 'bark' },
    // The south planter.
    { p: [747.2, -1866.3, 750.5, -1867.4, 751, -1864.6, 747.9, -1863.5], top: 'bark' },
    // The bed at the south end, by the building.
    { p: [759.5, -1847.4, 759.7, -1850.6, 761.3, -1851.7, 763.2, -1851.4, 764.3, -1849.1] },
  ],
};
