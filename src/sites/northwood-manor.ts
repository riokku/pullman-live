import type { SiteFix } from '../siteFixes';

/** Northwood Manor: the short walks from its lot to each way in, traced by eye over an aerial photo and squared to the lidar survey's buildings. */
export const site: SiteFix = {
  name: 'Northwood Manor',
  paved: [
    // Building B's two
    { p: [2147.1, -1285.2, 2149.3, -1285.1, 2149.4, -1289.9, 2147.2, -1290], m: 'c', yard: true },
    { p: [2165.1, -1283.5, 2167.3, -1283.4, 2167.4, -1289.9, 2165.2, -1290], m: 'c', yard: true },
    // Building C's
    { p: [2194.6, -1284.4, 2196.8, -1284.4, 2196.9, -1289.9, 2194.7, -1289.9], m: 'c', yard: true },
    // Building D's two
    { p: [2218.5, -1340.3, 2218.5, -1338.1, 2211.3, -1338.1, 2211.3, -1340.3], m: 'c', yard: true },
    { p: [2220, -1325.2, 2220, -1323, 2211.4, -1323.1, 2211.4, -1325.3], m: 'c', yard: true },
    // Building E's three
    { p: [2155.6, -1324.3, 2156.9, -1326.1, 2161.2, -1323.1, 2159.9, -1321.3], m: 'c', yard: true },
    { p: [2159, -1330, 2160.3, -1331.8, 2164.9, -1328.6, 2163.6, -1326.8], m: 'c', yard: true },
    { p: [2162.9, -1337.2, 2164.2, -1339, 2169.4, -1335.3, 2168.1, -1333.5], m: 'c', yard: true },
  ],
};
