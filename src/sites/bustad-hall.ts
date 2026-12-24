import type { SiteFix } from '../siteFixes';

/** Bustad Hall: the yard it shares with McCoy Hall and the teaching hospital, the concrete ramp at its loading dock, and the garden court's planting. */
export const site: SiteFix = {
  name: 'Bustad Hall',
  bare: true,
  paved: [
    // The yard, and the lane that leaves it to the south.
    { p: [1299.4, 263.6, 1308.4, 263.6, 1308.4, 277, 1312, 283.4, 1331, 284.4, 1331.6, 271, 1351.4, 272.4, 1351.2, 277.4, 1361.8, 278.2, 1360.8, 301.4, 1357.4, 302.6, 1348.4, 317.6, 1326.4, 317.6, 1325, 330, 1319, 330, 1319.4, 318, 1316.2, 316.4, 1315.8, 326, 1303.6, 341, 1296.6, 341, 1296.6, 333, 1299.4, 333] },
    // The dock's ramp.
    { p: [1318.6, 270, 1331.2, 271, 1331, 284.4, 1312.6, 283.4], m: 'c' },
  ],
  aisles: [{ p: [1333, 288.2, 1352, 289], w: 11 }],
  islands: [
    { p: [1308.8, 268, 1317.6, 268.6, 1317.4, 275.4, 1312.2, 282, 1309.6, 278.6, 1308.6, 274], top: 'bark' },
    // Between the parked cars and the lane south.
    { p: [1316.8, 318.4, 1318.8, 319.4, 1318.8, 330, 1316.4, 330], top: 'grass' },
    // The garden court's shady east side.
    { p: [1371.4, 257.4, 1376.4, 257.4, 1376.4, 270.6, 1372.6, 268.4], top: 'bark' },
  ],
};
