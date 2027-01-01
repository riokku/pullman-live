import type { SiteFix } from '../siteFixes';

/** The Palouse Discovery Science Center: its big lot, the walks along its front and down to the street, and the loading walk on its east side. */
export const site: SiteFix = {
  name: 'Palouse Discovery Science Center',
  paved: [
    // The lot, round to the loading side.
    { p: [1002.5, -2304, 1008.5, -2308, 1026, -2318.5, 1050, -2335.5, 1053.5, -2343, 1032, -2379, 1040, -2385, 1053, -2385, 1068, -2375, 1082, -2361, 1073, -2354, 1092, -2317, 1104, -2311, 1090, -2302, 1084, -2310, 1078, -2308, 1030, -2281, 1026, -2285, 1025, -2277, 1030, -2269, 1021, -2263.5, 1013.5, -2283, 1007, -2296] },
    // The walk along the front and its apron at the doors.
    { p: [1000.5, -2304.5, 1002.5, -2304, 1008.5, -2308, 1026, -2318.5, 1050, -2335.5, 1051, -2339.5, 1032, -2328, 1017, -2319, 1014.5, -2321.5, 1003, -2315] , m: 'c' },
    // The walk down to the street.
    { p: [1000.5, -2304.5, 1002.5, -2304, 1007, -2296, 1013.5, -2283, 1021, -2263.5, 1019.3, -2263, 1011.9, -2282.3, 1005.5, -2295.2], m: 'c' },
    // The loading walk.
    { p: [1030, -2377, 1032.5, -2379, 1054, -2343, 1050.5, -2341], m: 'c' },
  ],
  aisles: [
    { p: [1017, -2304.5, 1067, -2334.5], w: 7 },
    { p: [1034, -2287, 1084, -2315], w: 7 },
  ],
};
