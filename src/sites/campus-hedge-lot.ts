import type { SiteFix } from '../siteFixes';

/** The campus lot with a hedge along its north side: a planted bed at each end of its double rows and a narrow walk down the middle of each. */
export const site: SiteFix = {
  name: 'Campus lot by the hedge',
  islands: [
    // The walk at the west end of the hedge.
    { p: [1386.5, 138.8, 1387.8, 140.8, 1389.6, 141.1, 1389.6, 145.7, 1388.7, 145.8, 1387.2, 145.7, 1385.5, 145.6, 1385.6, 144.1, 1385.9, 138.7], top: 'concrete' },
    // The hedge, west of the first walk.
    { p: [1389.9, 139, 1412.6, 139.9, 1412.6, 142.3, 1389.9, 141.1] },
    // The first walk through the hedge.
    { p: [1412.8, 139.9, 1414.7, 140, 1414.7, 142.5, 1412.8, 142.3], top: 'concrete' },
    // The hedge, between the walks.
    { p: [1414.9, 140.1, 1447.5, 141.9, 1447.5, 144.7, 1414.9, 142.5] },
    // The second walk through the hedge.
    { p: [1447.7, 141.9, 1451.4, 142.1, 1451.3, 144.9, 1447.7, 144.7], top: 'concrete' },
    // The hedge, east of the second walk.
    { p: [1451.6, 142.1, 1486.4, 143.9, 1486.1, 147.6, 1451.4, 145] },
    // The west end of the first double row.
    { p: [1384.9, 154.7, 1384.9, 153.9, 1387.3, 153.6, 1388.8, 153.8, 1389.1, 154.9, 1388.8, 161.1, 1388.4, 165.9, 1387.4, 165.9, 1385.7, 165.8, 1384.1, 165.2, 1384.2, 163.2], top: 'bark' },
    // The walk down the first double row.
    { p: [1389.2, 159.8, 1473.8, 165.1, 1473.6, 166.5, 1388.9, 161.3], top: 'concrete' },
    // The east end of the first double row.
    { p: [1474.4, 160.7, 1475, 159.7, 1476.4, 159.2, 1478, 159.6, 1478.8, 160.9, 1477.9, 170.4, 1477.5, 172.1, 1475.9, 171.9, 1474.2, 171.8, 1473.6, 170.8] },
    // The west end of the second double row.
    { p: [1383.3, 174.1, 1383.7, 173, 1385.7, 172.7, 1387.3, 173.3, 1387.5, 175.3, 1387.1, 185.8, 1386.2, 185.7, 1384.5, 185.6, 1382.9, 184.6, 1382.5, 182.6], top: 'bark' },
    // The walk down the second double row.
    { p: [1387.8, 179.5, 1467.4, 184.7, 1467.1, 186.2, 1387.6, 181], top: 'concrete' },
    // The east end of the second double row.
    { p: [1470.5, 180.2, 1471.5, 179.4, 1473.2, 178.9, 1474.8, 179.6, 1474.9, 180.7, 1470.6, 191.1, 1470.1, 191.7, 1468.4, 191.6, 1467.1, 191.5, 1467.4, 189.9, 1467.9, 186, 1470.2, 184.6] },
    // The west end of the third double row.
    { p: [1381.8, 193.9, 1382.9, 192.7, 1385.3, 192.3, 1387.3, 193, 1388.3, 194.4, 1388.5, 202.1, 1386.6, 205.7, 1384.6, 205.6, 1382.5, 205.4, 1381, 204.1], top: 'bark' },
    // The walk down the third double row.
    { p: [1388.9, 200, 1456.5, 204.1, 1456.5, 205.7, 1388.9, 201.5], top: 'concrete' },
    // The east end of the third double row.
    { p: [1461, 200, 1462.1, 199, 1463.8, 198.6, 1465.6, 199.2, 1466, 200.2, 1460.8, 210, 1460.2, 210, 1458.7, 209.9, 1457, 209.8, 1456.6, 209.8, 1457.2, 205.9, 1460.7, 204.1] },
  ],
};
