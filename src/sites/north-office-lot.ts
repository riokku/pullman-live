import type { SiteFix } from '../siteFixes';

/** The long lot west of the white office on the north side: a wide planted strip down the middle, with a walk across it, and a second one nearer the building. */
export const site: SiteFix = {
  name: 'North side office lot',
  islands: [
    // The wide strip, north of the walk.
    { p: [843, -2171.4, 846.4, -2171.4, 851.4, -2173.3, 851.2, -2137.2, 842.6, -2136.8] },
    // The walk across the wide strip.
    { p: [842.6, -2136.3, 851.2, -2136.8, 851.2, -2135.4, 842.6, -2134.9], top: 'concrete' },
    // The bed on the west side of the walk.
    { p: [836.6, -2134.9, 837.1, -2136.5, 842.3, -2136.8, 842.3, -2133.6, 837.5, -2133.6], top: 'bark' },
    // The bed on the east side of the walk.
    { p: [851.5, -2136.5, 856.5, -2135.9, 856.9, -2134.9, 856.4, -2133.7, 851.5, -2133.6], top: 'bark' },
    // The wide strip, south of the walk.
    { p: [842.6, -2134.5, 851.2, -2134.9, 850.8, -2116.6, 848.9, -2089.9, 841.1, -2089.6, 841.5, -2102.7] },
    // The south end of the wide strip.
    { p: [835.9, -2087.7, 836.4, -2088.8, 840.5, -2089.2, 852.6, -2089.5, 854, -2088.1, 853, -2085.4, 851.2, -2084.5, 837.1, -2081.9, 835.9, -2083.5], top: 'bark' },
    // The bed in the west double row.
    { p: [816.9, -2136.8, 818.3, -2137.5, 828, -2137.5, 829.3, -2136.3, 829.3, -2134.7, 828, -2133.8, 818.6, -2133.8, 816.9, -2134.7], top: 'bark' },
    // The strip nearer the building.
    { p: [870.3, -2181.2, 876, -2183.5, 876.1, -2140.2, 880.3, -2140, 881.4, -2139, 880.8, -2137.9, 865, -2137.7, 864.2, -2138.8, 865, -2140, 870, -2140.2], top: 'bark' },
    // The walk beside the accessible spaces.
    { p: [876.4, -2163.4, 881.7, -2163.4, 881.7, -2161.9, 876.4, -2161.9], top: 'concrete' },
    // The north walk by the building.
    { p: [888.9, -2175.1, 893.9, -2175.1, 893.9, -2173.3, 888.9, -2173.3], top: 'concrete' },
    // The middle walk by the building.
    { p: [888.9, -2154.8, 894, -2154.8, 894, -2153.2, 888.9, -2153.2], top: 'concrete' },
    // The south walk by the building.
    { p: [888.9, -2138.4, 895.8, -2138.4, 895.8, -2137.2, 888.9, -2137.2], top: 'concrete' },
    // The corner bed by the lane to the east.
    { p: [864.3, -2129.4, 865, -2130.5, 875.3, -2130.5, 875.4, -2124.2, 871.7, -2124.2, 870, -2124.9, 869.9, -2128.8, 864.9, -2128.7], top: 'bark' },
    // The walk through the south row.
    { p: [894.7, -2130.2, 896.1, -2130.2, 896.1, -2124.8, 894.7, -2124.8], top: 'concrete' },
    // The bed by the south entrance.
    { p: [821.8, -2077, 823.2, -2077.7, 825.9, -2077.4, 826.9, -2076.3, 825.9, -2071.7, 821.5, -2071.7] },
  ],
};
