import type { SiteFix } from '../siteFixes';

/** Walmart on SE Harvest Drive: the drive between its lot and its front walk (the walk is part of the building's model), the lane down its east side, the truck yard behind with its concrete dock apron and bin store, the bed with the young tree by the flagpole, and their curbs. */
export const site: SiteFix = {
  name: 'Walmart Supercenter',
  bare: true,
  paved: [
    { p: [30, 2033, 74, 2034, 130, 2035.9, 188, 2037.6, 219.5, 2038.2, 219, 2048.5, 217.5, 2079, 215, 2105, 207.5, 2119, 188.8, 2137.7, 176.5, 2148.5, 171, 2161, 171.2, 2169, 157, 2169, 156, 2177, 147.8, 2174, 120.7, 2173, 91.3, 2172, 91.2, 2170, 62.2, 2169.2, 49.5, 2170, 48.4, 2157.5, 77, 2158.5, 77, 2139, 30, 2139] },
    { p: [30, 2139, 77, 2139, 77, 2158.5, 48.4, 2157.5, 49.5, 2170, 41.7, 2170, 30, 2168], m: 'c' },
    { p: [62.2, 2169.2, 91.2, 2170, 91, 2175.6, 62, 2174.4], m: 'c' },
  ],
  islands: [{ p: [106.8, 2044.1, 118.2, 2044.5, 118.2, 2046.9, 106.8, 2046.5], top: 'bark' }],
  notTrees: [[113, 2160]],
  curbs: [
    [219, 2048.5, 217.5, 2079, 215, 2105, 207.5, 2119, 188.8, 2137.7, 176.5, 2148.5, 171, 2161, 171.6, 2182],
    [156.4, 2182, 155.6, 2177, 147.8, 2174, 120.7, 2173, 91.3, 2172],
  ],
};
