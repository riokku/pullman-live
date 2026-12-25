import type { Park } from '../parks';

/**
 * The play yards of the SEL Family Center's day care: the oval of bark in its concrete rim, the square one beside it,
 * the artificial lawns, the blue shades and the black fences. Traced by eye over an aerial photo and checked against
 * the Port of Whitman's 2025 photo. That photo shows where the play pieces stand but not quite what each one is.
 */
export const park: Park = {
  name: 'SEL Family Center play yards',
  // The map has one big playground here, over the lawns, the patio and the bank.
  without: { playgrounds: [[1440, -2275]], areas: [{ k: 'park', at: [1440, -2275] }] },
  under: [
    // The artificial lawns.
    { p: [1413.2, -2293.6, 1427.1, -2293.6, 1427.1, -2284.7, 1456.6, -2284.7, 1456.6, -2266.7, 1413, -2266.7], s: 'turf' },
    { p: [1418, -2266.7, 1448.8, -2266.7, 1448.6, -2241.2, 1418, -2241.2], s: 'turf' },
    // The gravel along the west wall.
    { p: [1431.5, -2332, 1435.9, -2332.1, 1435.1, -2315.9, 1431, -2315.9], s: 'gravel' },
    { p: [1430.7, -2305.9, 1434.7, -2305.9, 1433.9, -2289, 1430.3, -2289], s: 'gravel' },
  ],
  over: [
    { p: [1440.7, -2283.3, 1442.7, -2282.8, 1444.2, -2281.3, 1444.7, -2279.3, 1444.7, -2272.8, 1444.2, -2270.8, 1442.7, -2269.3, 1440.7, -2268.8, 1430.1, -2268.8, 1428.1, -2269.3, 1426.6, -2270.8, 1426.1, -2272.8, 1426.1, -2279.3, 1426.6, -2281.3, 1428.1, -2282.8, 1430.1, -2283.3], s: 'concrete' },
    { p: [1440.5, -2282.1, 1442, -2281.7, 1443.1, -2280.6, 1443.5, -2279.1, 1443.5, -2273, 1443.1, -2271.5, 1442, -2270.4, 1440.5, -2270, 1430.3, -2270, 1428.8, -2270.4, 1427.7, -2271.5, 1427.3, -2273, 1427.3, -2279.1, 1427.7, -2280.6, 1428.8, -2281.7, 1430.3, -2282.1], s: 'bark' },
    { p: [1446.8, -2282.5, 1456.4, -2282.5, 1456.4, -2268.1, 1446.8, -2268.1], s: 'bark' },
    { p: [1412.9, -2273.3, 1419.1, -2273.3, 1419.1, -2267.3, 1412.9, -2267.3], s: 'chips' },
  ],
  fences: [
    { k: 'chain', p: [1427.3, -2288.8, 1427.3, -2293.7, 1413.2, -2293.7, 1413, -2266.7, 1456.8, -2266.7, 1465.4, -2269, 1465.2, -2287.4], h: 1.5 },
    { k: 'chain', p: [1418, -2266.7, 1418, -2241.2, 1448.6, -2241.2, 1448.8, -2266.7], h: 1.5 },
    { k: 'chain', p: [1445.8, -2284.6, 1445.8, -2266.7], h: 1.2 },
  ],
  // The low bushes in the gravel.
  shrubs: [[1433.6, -2330], [1433.4, -2327], [1433.2, -2323.6], [1433, -2320.4], [1432.7, -2317.6], [1432.4, -2303.6], [1432.2, -2300.4], [1432, -2297.4], [1431.8, -2294.2], [1431.6, -2291]]
    .map(([x, z], k) => ({ x, z, r: 0.55 + (k % 3) * 0.12, h: 0.7 + (k % 2) * 0.25, c: ['#5f7d3f', '#4c7a3c'][k % 2] })),
  things: [
    { kind: 'archClimber', x: 1431.4, z: -2280, heading: 0.2, c: '#6cb84a' },
    { kind: 'tyre', x: 1429, z: -2275 }, { kind: 'tyre', x: 1432.8, z: -2274.2 },
    { kind: 'monkeyBars', x: 1439.4, z: -2278.6, heading: 0.9, c: '#4a78b8' },
    { kind: 'shadeFrame', x: 1423.2, z: -2272.4, len: 3.6 }, { kind: 'shadeSail', x: 1423.2, z: -2272.4, len: 3.6, c: '#2f62b0', c2: '#2a579e', summer: true },
    { kind: 'shadeFrame', x: 1449.2, z: -2284, len: 3.6 }, { kind: 'shadeSail', x: 1449.2, z: -2284, len: 3.6, c: '#2f62b0', c2: '#2a579e', summer: true },
    { kind: 'playTrain', x: 1450.4, z: -2278.6, heading: 1.2, c: '#e07a2c', c2: '#4f9a48' },
    { kind: 'spinner', x: 1454.2, z: -2279.4, c: '#e07a2c' },
    { kind: 'swingSeat', x: 1450, z: -2271.4, heading: 0.4, c: '#4f9a48' },
  ],
};
