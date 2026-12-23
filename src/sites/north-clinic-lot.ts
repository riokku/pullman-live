import type { SiteFix } from '../siteFixes';

/** The slanting lot behind the white building at the north-east edge of town: a narrow bed at each end of its two double rows. */
export const site: SiteFix = {
  name: 'North side slanting lot',
  islands: [
    // The far end of the upper double row.
    { p: [1597.6, -2219.9, 1598.9, -2221, 1603, -2216.6, 1602.7, -2215.5, 1601, -2215.3, 1597.8, -2218.1] },
    // The near end of the upper double row.
    { p: [1579.7, -2202.4, 1580.7, -2202.4, 1586.4, -2197.4, 1587.1, -2196, 1585.7, -2195.1, 1579.3, -2200.8] },
    // The far end of the lower double row.
    { p: [1568.3, -2189.2, 1569.7, -2190.5, 1571.9, -2189.1, 1575.9, -2185.1, 1576.2, -2183.4, 1574.2, -2182.6, 1571.9, -2183.9, 1568.5, -2187.4], top: 'bark' },
    // The near end of the lower double row.
    { p: [1546.4, -2166, 1547.7, -2166.3, 1549.7, -2164.6, 1552.6, -2161.7, 1554.1, -2159.1, 1553.6, -2159.3, 1552, -2160.7, 1547.8, -2164.7], top: 'bark' },
  ],
};
