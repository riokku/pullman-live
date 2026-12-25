import type { SiteFix } from '../siteFixes';

/** Animal Disease Biotechnology Facility: the low curved concrete walls round its beds, the two rows of square planters down its south-east side with the walk between them, and the walk from the car park to its inward-curving corner. */
export const site: SiteFix = {
  name: 'Animal Disease Biotech Fac.',
  bare: true,
  islands: [
    // The square planters, two rows of four.
    { p: [1434.5, 267.6, 1435.8, 265.1, 1438.3, 266.4, 1437, 268.9], top: 'bark' },
    { p: [1432.9, 270.8, 1434.2, 268.3, 1436.7, 269.6, 1435.4, 272.1], top: 'bark' },
    { p: [1431.3, 274, 1432.6, 271.5, 1435.1, 272.8, 1433.8, 275.3], top: 'bark' },
    { p: [1429.7, 277.2, 1431, 274.7, 1433.5, 276, 1432.2, 278.5], top: 'bark' },
    { p: [1440.1, 269.6, 1441.4, 267.1, 1443.9, 268.4, 1442.6, 270.9], top: 'bark' },
    { p: [1438.5, 272.8, 1439.8, 270.3, 1442.3, 271.6, 1441, 274.1], top: 'bark' },
    { p: [1436.9, 276, 1438.2, 273.5, 1440.7, 274.8, 1439.4, 277.3], top: 'bark' },
    { p: [1435.3, 279.2, 1436.6, 276.7, 1439.1, 278, 1437.8, 280.5], top: 'bark' },
  ],
  campus: {
    walks: [
      // To the doors in the curved corner.
      { m: 'concrete', turn: 26, p: [1438.4, 235.4, 1439.4, 237.4, 1435.4, 243.6, 1433.2, 246.6, 1432.4, 243.4] },
    ],
    seatWalls: [
      // The bed by the car park.
      { p: [1433.6, 233.6, 1436, 232.4, 1439.3, 231.9, 1442.6, 232.2, 1445.8, 233.2, 1449.2, 235], h: 0.5, w: 0.35, m: 'concrete' },
      // The curved bed beyond the crossing, inner and outer.
      { p: [1453.6, 247.2, 1453.4, 250.4, 1451.8, 253.6, 1449, 256.6, 1446.4, 259.6], h: 0.6, w: 0.35, m: 'concrete' },
      { p: [1456.2, 248.2, 1455.8, 252, 1454, 255.4, 1450.8, 258.8, 1448.2, 261.6], h: 0.6, w: 0.35, m: 'concrete' },
    ],
    // Where the walks meet east of the building.
    benches: [{ x: 1475.7, z: 227.4, turn: 90 }],
    boulders: [{ x: 1475.7, z: 224.7, size: 1.1, turn: 20 }],
    lamps: [1452.6, 237.4, 1446.2, 254.6, 1420, 219.2],
    shrubs: [1436.6, 234.6, 1438.4, 233.8, 1440.6, 233.8, 1443, 234.2, 1445.4, 235.2, 1454.6, 249.6, 1454.2, 251.8, 1452.6, 254.4, 1450.6, 256.8, 1448.4, 259, 1439.8, 250.8, 1437.8, 249.6, 1436, 247.8, 1441.6, 252],
  },
};
