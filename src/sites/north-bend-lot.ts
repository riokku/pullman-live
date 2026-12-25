import type { SiteFix } from '../siteFixes';

/** The office lot at the bend on the north side: a narrow walk and beds between the rows. */
export const site: SiteFix = {
  name: 'Lot at the bend',
  islands: [
    // The west end of the north strip.
    { p: [819.9, -2302, 820.8, -2302.7, 822.3, -2302.6, 823.2, -2301.6, 823.1, -2290.7, 822.1, -2289.8, 820.6, -2289.9, 819.9, -2291.2], top: 'bark' },
    // The walk down the north strip.
    { p: [823.2, -2296.7, 834.8, -2296.7, 834.8, -2295.6, 823.2, -2295.6], top: 'concrete' },
    // The middle bed of the north strip.
    { p: [835, -2300.6, 836.9, -2301.2, 839.5, -2300.3, 843.8, -2297.3, 846, -2296.2, 845.6, -2295.6, 835, -2295.7], top: 'bark' },
    // The east end of the north strip.
    { p: [845.7, -2295.4, 847.3, -2295.9, 850.3, -2293.8, 852.1, -2291.6, 851.2, -2290, 849, -2289.7, 846.4, -2289.8, 845.7, -2291.2], top: 'bark' },
    // The west end of the south strip.
    { p: [818.9, -2283.4, 819.9, -2284.7, 822.1, -2284.7, 823.2, -2283.4, 823.5, -2272.1, 822.3, -2270, 820.8, -2269.8, 819.1, -2271.2], top: 'bark' },
    // The south strip.
    { p: [823.7, -2276.9, 857.7, -2276.9, 857.7, -2275.4, 823.7, -2275.4], top: 'bark' },
    // The east end of the south strip.
    { p: [857.9, -2279.9, 859, -2282, 860.8, -2281.6, 862.9, -2279.9, 867.3, -2278.1, 870.1, -2274.7, 870.3, -2271.6, 868.6, -2270.1, 865.5, -2270.8, 860.3, -2273.6, 857.9, -2275.1], top: 'bark' },
    // The corner bed by the street.
    { p: [865.9, -2291.6, 866.9, -2292.7, 869.9, -2292.9, 872.1, -2291.6, 871.6, -2290.3, 869.5, -2288.4, 867.7, -2288.6], top: 'bark' },
  ],
  aisles: [
    // Between the west row and the ends of the beds.
    { p: [815.8, -2304, 815.8, -2264.5], w: 7 },
    // Between the two planted strips.
    { p: [823.5, -2286.2, 857.5, -2286.2], w: 8 },
    // Along the building.
    { p: [823.5, -2266.4, 845, -2266.4], w: 7.6 },
    // North of the strips.
    { p: [823.5, -2305.6, 847, -2305.6], w: 7 },
  ],
};
