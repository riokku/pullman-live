import type { SiteFix } from '../siteFixes';

/** SEL's Solution Delivery Center on Northeast Hopkins Court: the walks round it, the sunken dock and the garage's apron, and the planted bank by its east entrance, traced by eye over the aerial photos. */
export const site: SiteFix = {
  name: 'Solution Delivery Center',
  bare: true,
  paved: [
    // The walk along the west and south sides.
    { p: [970.3, -2218.4, 975.2, -2215, 998.3, -2157.5, 1028.9, -2169.8, 1026.2, -2163.1, 997.7, -2153.1], m: 'c', yard: true },
    // The sunken dock.
    { p: [1031.7, -2170.9, 1039.4, -2151.3, 1036, -2157.9, 1029.9, -2155.8, 1026.2, -2163.1, 1028.9, -2169.8], m: 'c', yard: true },
    // The garage's apron.
    { p: [1051.4, -2156.5, 1053.5, -2148.4, 1042.6, -2145, 1037.4, -2155.1, 1039.4, -2151.3], m: 'c', yard: true },
    // The walk down from the street, the way in on the east side, and the walk on past the spaces.
    { p: [1019.3, -2239.2, 1019, -2239.8, 1020.5, -2240.4, 1019, -2239.8, 1031.1, -2209.3, 1031.8, -2207.6, 1033.4, -2204, 1037.1, -2198.6, 1043.4, -2192.8, 1045.6, -2190.3, 1045.8, -2190.1, 1043.1, -2182.5, 1044.9, -2181.8, 1046.3, -2181.1, 1047.1, -2180.5, 1048, -2179.4, 1048.7, -2178.6, 1049, -2177.7, 1049.1, -2176.7, 1047.4, -2176.3, 1045.5, -2179.5, 1040.7, -2181.4, 1043.8, -2189.5, 1035.6, -2196.8, 1031.2, -2203.6, 1025.3, -2202.8, 1023.1, -2208.4, 1029.7, -2208.2], m: 'c', yard: true },
  ],
  islands: [
    // The bed beside the west lot.
    { p: [962.1, -2224.3, 963.6, -2229, 966.7, -2230.3, 969.3, -2222.8, 966.7, -2220.6, 963.8, -2221.4], top: 'bark' },
  ],
  // The garage was built on after the map was drawn.
  newRoofs: [[1030.9, -2169, 1042.8, -2173.8, 1051, -2154.6, 1039, -2149.8]],
  notTrees: [[1024, -2208], [1046, -2190]],
};
