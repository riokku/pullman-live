import type { SiteFix } from '../siteFixes';

/** The walks round the Crop Improvement Association's office on Hopkins Court: down the side of its lot to the street, across the landing to the door, round the front to the west corner, and the pad by the back door. Traced over an aerial photo. */
export const site: SiteFix = {
  name: 'Crop Improvement Association',
  paved: [
    { p: [1465.5, -2362, 1466.4, -2384.8, 1464.7, -2390.6, 1463.7, -2392.2, 1462.8, -2394.8, 1467, -2396.6, 1468.5, -2395.4, 1467.1, -2363.8, 1470.2, -2355.2, 1468.2, -2354.6], m: 'c', yard: true },
    { p: [1463.7, -2392.2, 1458, -2389.5, 1454.5, -2389.3, 1452.9, -2392.8, 1451.7, -2392.2, 1453.9, -2388, 1458.2, -2388, 1464.7, -2390.6], m: 'c', yard: true },
    { p: [1475, -2400, 1480.6, -2399.1, 1480.6, -2397.8, 1475.2, -2398.4, 1473, -2402.2, 1471.6, -2403.6, 1472.4, -2404.6, 1474.2, -2402.8], m: 'c', yard: true },
  ],
  // Three tall narrow trees by the building that the map's survey left out; the lidar's own points show them.
  campus: { trees: { p: [1450.3, -2379.6, 1453, -2420.6, 1473, -2419], turn: 0 } },
};
