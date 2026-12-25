import type { SiteFix } from '../siteFixes';

/** The SEL Family Center at 2560 Northeast Hopkins Court: the walks round it, the two van spaces, the patio and the gravel-edged beds. Traced by eye over an aerial photo and checked against the Port of Whitman's 2025 photos. The play yards south of it are in `src/parks/selFamilyCenter.ts`, and the beds in its east lot in `north-corner-lots.ts`. */
export const site: SiteFix = {
  name: 'SEL Family Center',
  bare: true,
  paved: [
    // The walk along the west side, from the street to the patio.
    { p: [1429.8, -2347.4, 1432, -2347.4, 1430.5, -2289, 1433.8, -2288.9, 1456.2, -2288.3, 1456.2, -2284.7, 1427.1, -2284.7, 1427.8, -2302.8, 1429.5, -2339], m: 'c', yard: true },
    // The paving at the entrance.
    { p: [1430.9, -2316, 1434.4, -2316, 1434.2, -2305.8, 1430.6, -2305.8], m: 'c', yard: true },
    // The two spaces for the vans.
    { p: [1412, -2303.6, 1420.3, -2303.2, 1420.3, -2295.5, 1412, -2295.5], yard: true },
    // The walk to the play yard gate.
    { p: [1412, -2295.5, 1427.2, -2295.5, 1427.2, -2293.8, 1412, -2293.8], m: 'c', yard: true },
    // The walk down the east side, from the street.
    { p: [1467.3, -2347, 1470.2, -2347, 1470.7, -2335.4, 1468.6, -2268.5, 1465.7, -2268.5, 1465.2, -2288, 1466.7, -2331], m: 'c', yard: true },
    // The one along the end of the east lot.
    { p: [1465.7, -2268.5, 1513.4, -2266.9, 1513.4, -2265.1, 1465.6, -2266.6], m: 'c', yard: true },
  ],
  islands: [
    // The grass beside the vans.
    { p: [1420.6, -2302.6, 1426.8, -2302.4, 1426.7, -2295.9, 1420.6, -2295.9] },
    // The bed at the way in from the street.
    { p: [1422.4, -2344.6, 1428.9, -2344.4, 1429, -2339.6, 1423.4, -2339.6, 1422.4, -2340.6], top: 'bark' },
    // The bed on the bank at the south-east corner.
    { p: [1457, -2286.8, 1464.4, -2286.6, 1464.6, -2276, 1457, -2276], top: 'bark' },
  ],
  campus: {
    // The young trees, as the 2025 photo shows them: by the vans and the street, and round the east lot.
    // The last three are the dark conifers in the middle of the turning circle.
    trees: { p: [1426, -2302.2, 1409.8, -2297.6, 1412.4, -2348.9, 1438.3, -2342.6, 1486.6, -2283.4, 1480.2, -2266, 1492.4, -2266, 1504.3, -2266, 1510, -2325.5, 1508.6, -2309.6, 1509, -2294, 1509.6, -2338, 1511, -2334.4, 1507.6, -2341], turn: 0, spruces: 3 },
    // The bushes and tall grasses on the bank.
    shrubs: [1459, -2284.6, 1462.4, -2284.8, 1460.8, -2281.8, 1463, -2279.6, 1458.6, -2278.6, 1426, -2343.4, 1427.6, -2341.4],
  },
};
