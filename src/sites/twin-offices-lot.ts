import type { SiteFix } from '../siteFixes';

/** The lot in front of the two matching offices on the north side: beds beside the walk that runs through the rows. */
export const site: SiteFix = {
  name: 'Twin offices lot',
  islands: [
    // The bed at the north end of the west wing.
    { p: [1202.3, -2419.1, 1204.7, -2421.2, 1208.5, -2418.5, 1207.9, -2416.5, 1206.2, -2416.7], top: 'bark' },
    // The bed at the corner of the west wing.
    { p: [1198.5, -2386.7, 1199.7, -2389.5, 1201.1, -2391.5, 1206.9, -2389.3, 1209.1, -2392.2, 1213.4, -2392.2, 1213.3, -2385.7, 1199.7, -2385.7], top: 'bark' },
    // The bed beside the walk, north side, west.
    { p: [1257.3, -2389.4, 1262.8, -2389.4, 1262.8, -2383.4, 1258.3, -2383.7, 1257.3, -2385], top: 'bark' },
    // The walk through the north row.
    { p: [1263.1, -2390.9, 1264.4, -2390.9, 1264.4, -2383.2, 1263.1, -2383.2], top: 'concrete' },
    // The bed beside the walk, north side, east.
    { p: [1264.7, -2390.9, 1270.7, -2390.9, 1270.9, -2385, 1269.9, -2383.2, 1264.7, -2383.2], top: 'bark' },
    // The bed by the east office.
    { p: [1279.4, -2388.3, 1280.3, -2389, 1282, -2389, 1282.2, -2383.1, 1280.9, -2382.5, 1279.6, -2383.5], top: 'bark' },
    // The bed beside the walk, south side, west.
    { p: [1257, -2373.8, 1258.3, -2374.5, 1262.8, -2374.5, 1262.8, -2370.3, 1257, -2370.5], top: 'bark' },
    // The walk through the south row.
    { p: [1263.1, -2374.5, 1264.4, -2374.5, 1264.4, -2370.3, 1263.1, -2370.3], top: 'concrete' },
    // The bed beside the walk, south side, east.
    { p: [1264.7, -2374.5, 1269.1, -2374.5, 1270.3, -2373.1, 1270.3, -2370, 1264.7, -2370.2], top: 'bark' },
    // The bed east of the entrance.
    { p: [1278.8, -2373.8, 1280.7, -2374.1, 1282, -2372.6, 1282, -2369.8, 1278.8, -2369.9], top: 'bark' },
  ],
};
