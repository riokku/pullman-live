import type { Park } from '../parks';
import { disc, strip } from '../parkShapes';

/** Along the south wing: `out` metres from its front, `along` metres south from the front door. */
const byWing = (out: number, along: number): { x: number; z: number } => ({
  x: Math.round((-1366 + out * 0.886 + along * 0.4633) * 10) / 10,
  z: Math.round((-1984.3 - out * 0.4633 + along * 0.886) * 10) / 10,
});

/** The numbered boxes of a hopscotch, painted flat on the asphalt. */
const hopscotch = (x: number, z: number) => [0, 1, 2, 3, 4, 5].map((k) => ({ p: strip(x + k * 0.46, z + k * 0.89, x + k * 0.46 + 0.3, z + k * 0.89 + 0.58, k % 2 ? 1.3 : 0.6), s: 'chalk' as const }));

/**
 * Kamiak Elementary's play yards and planting: four hoops and two shade benches on the asphalt, the two squares of
 * wood chips with their dark green climbers, the fences, and the bark beds by the front doors. The survey gives where
 * the hoops, benches, climbers and fences stand; the architect's photos show the big climber. The little ones' set
 * was only seen from far off, so its shape is close, not exact.
 */
export const park: Park = {
  name: 'Kamiak Elementary',
  // The map's lot is a simpler shape than the real one (the site file has it), and its playgrounds have made-up equipment.
  without: { playgrounds: [[-1411, -1924], [-1341, -1885]], areas: [{ k: 'park', at: [-1411, -1924] }, { k: 'park', at: [-1341, -1885] }, { k: 'parking', at: [-1370, -2075] }] },
  under: [
    // The beds along the wing and by the bike racks.
    { p: [-1361.4, -1978.8, -1359.9, -1979.5, -1350.4, -1960.5, -1342.4, -1944.5, -1335.2, -1932.6, -1338.4, -1931.6, -1352.4, -1958.2, -1364.4, -1980.6], s: 'bark' },
    { p: [-1364.4, -2002.2, -1358.2, -2002.2, -1360.4, -1992.7, -1364.4, -1992.7], s: 'bark' },
    { p: [-1346.4, -2054.4, -1345.9, -2059.7, -1343.9, -2060.2, -1341, -2054.2], s: 'bark' },
  ],
  over: [
    { p: [-1408.7, -1932.8, -1400.6, -1919.6, -1412.8, -1913.5, -1420.4, -1926.4], s: 'concrete' },
    { p: [-1408.5, -1932.2, -1401.3, -1919.8, -1412.6, -1914.2, -1419.6, -1926.2], s: 'chips' },
    { p: [-1336.7, -1892.6, -1330.4, -1881.4, -1343.5, -1874.6, -1349.7, -1885.9], s: 'concrete' },
    { p: [-1336.9, -1891.8, -1331.2, -1881.6, -1343.2, -1875.4, -1348.9, -1885.7], s: 'chips' },
    ...hopscotch(-1399.8, -1937), ...hopscotch(-1396, -1938.4), ...hopscotch(-1396.8, -1930.6), ...hopscotch(-1393, -1932),
    ...hopscotch(-1337.4, -1875.4), ...hopscotch(-1333.6, -1877.2),
    { p: disc(-1428, -1964, 1.9), s: 'chalk' }, { p: disc(-1428, -1964, 1.8), s: 'asphalt' },
  ],
  fences: [
    { k: 'chain', p: [-1406.1, -1993.9, -1411.9, -1996.7, -1449.1, -1978.8, -1453.2, -1966.2, -1423.9, -1910, -1425.9, -1902.7], h: 1.8 },
    { k: 'chain', p: [-1330.6, -1913.4, -1326.4, -1908, -1325.7, -1902.2, -1326.2, -1889.2, -1328.4, -1879.2, -1334.8, -1861.7], h: 1.3 },
    { k: 'chain', p: [-1361.2, -1891.5, -1368.6, -1887.6, -1367.7, -1864.2, -1367.2, -1848.4, -1355.9, -1835.2, -1349.4, -1842.2, -1338.9, -1856.2], h: 1.3 },
    { k: 'chain', p: [-1451.4, -1895.2, -1448.2, -1859.2, -1442, -1812.6, -1407.9, -1788.7, -1385.4, -1808.2, -1383, -1810.2, -1355.9, -1835.2], h: 1.3 },
  ],
  shrubs: [...[3, 5.4, 7.6, 12, 14.5, 21, 23.6, 30, 34, 38.5, 44, 48.6, 52].map((along, k) => ({ ...byWing(1.5 + (k % 2) * 0.5, along), r: 0.45 + (k % 3) * 0.1, h: 0.6 + (k % 2) * 0.2, c: ['#4f7a3e', '#64803f', '#7a7f42'][k % 3] })),
    { x: -1361.6, z: -1994.4, r: 0.5, h: 0.6, c: '#4f7a3e' }, { x: -1363.8, z: -1994.2, r: 0.5, h: 0.7, c: '#64803f' }, { x: -1363.4, z: -1999.6, r: 0.55, h: 0.7, c: '#4f7a3e' }],
  grasses: [4.2, 6.5, 10, 13.2, 16, 18.4, 25.5, 27.6, 32, 36, 41, 46, 50.5].map((along, k) => ({ ...byWing(1.2 + (k % 3) * 0.45, along), height: 0.8 + (k % 3) * 0.12, radius: 0.35 }))
    .concat([[-1361.4, -1997.2], [-1362.6, -1996.4], [-1363.8, -1997.6], [-1362.2, -2000.8]].map(([x, z]) => ({ x, z, height: 0.85, radius: 0.35 }))),
  things: [
    { kind: 'hoop', x: -1433.5, z: -1971, heading: 0.48 }, { kind: 'hoop', x: -1418.5, z: -1979.3, heading: 0.48 },
    { kind: 'hoop', x: -1426.1, z: -1956.8, heading: 0.48 + Math.PI }, { kind: 'hoop', x: -1410.7, z: -1964.2, heading: 0.48 + Math.PI },
    { kind: 'openShelter', x: -1422.7, z: -1940.5, heading: 0.46, len: 5.6, wide: 2.2, h: 2.4, rise: 0.4, c: '#9fb4c4', c2: '#5d6a70', c3: '#7f8a90' },
    { kind: 'openShelter', x: -1415.2, z: -1944.4, heading: 0.46, len: 5.6, wide: 2.2, h: 2.4, rise: 0.4, c: '#9fb4c4', c2: '#5d6a70', c3: '#7f8a90' },
    { kind: 'openShelter', x: -1351.2, z: -1901.6, heading: 0.46, len: 6.4, wide: 2.4, h: 2.2, rise: 0.3, c: '#eceee9', c2: '#8a949a', c3: '#8a949a' },
    { kind: 'archClimber', x: -1409.4, z: -1921.2, heading: 1.1, c: '#23423a', c2: '#1fa58c' },
    { kind: 'monkeyBars', x: -1414, z: -1926, heading: 0.46, len: 5, c: '#23423a' },
    { kind: 'spinner', x: -1406.8, z: -1923.4, c: '#1fa58c' },
    { kind: 'archClimber', x: -1337.6, z: -1885.4, heading: 2.3, c: '#23423a', c2: '#1fa58c' },
    { kind: 'ropeCone', x: -1345.2, z: -1885.7, c: '#23423a', c2: '#1fa58c' },
  ],
};
