import type { SiteFix } from '../siteFixes';

/** The Veterinary and Biomedical Research Building: the concrete walk and paved court on its south side, the planting along its wall, and the walled service drive at its entrance end. */
export const site: SiteFix = {
  name: 'Veterinary and Biomedical Research Building',
  paved: [
    { p: [1464.8, -236.4, 1471, -236.6, 1471, -204.6, 1466, -204.6], },
    { p: [1459, -227, 1464.6, -227, 1466, -204.6, 1459, -204.6], m: 'c' },
  ],
  islands: [
    { p: [1500, -190.8, 1561, -190.8, 1561, -189, 1500, -189], top: 'bark' },
    { p: [1459.4, -233, 1464.2, -233, 1464.2, -227.4, 1459.4, -227.4], top: 'bark' },
  ],
  campus: {
    walks: [{ m: 'concrete', turn: 0, p: [1497.6, -188.6, 1566.4, -188.6, 1566.4, -181.6, 1504.2, -181.6, 1504.2, -157, 1497.6, -157] }],
    seatWalls: [{ m: 'concrete', h: 1.4, w: 0.35, p: [1458.6, -234, 1458.6, -203.6, 1470.6, -203.6] }],
    shrubs: [1460.8, -231.6, 1462.8, -231.6, 1461, -229.2, 1462.8, -229, 1503, -190, 1507, -189.8, 1511, -190, 1523, -189.9, 1527, -190, 1541, -189.9, 1545, -190, 1557, -189.9],
  },
};
