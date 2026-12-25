import type { SiteFix } from '../siteFixes';

/** The Chevrolet dealership's lot, paved from the bank behind it to the bed along Bishop Boulevard, traced over an aerial photo. The map already has the ways between its rows of cars. */
export const site: SiteFix = {
  name: 'Chevrolet',
  paved: [
    { p: [-325.9, 1597.8, -322.8, 1596.8, -301.2, 1599.1, -283.4, 1600.5, -266.7, 1602.3, -259, 1602.8, -233.2, 1607.3, -226.4, 1610.4, -220.1, 1615.4, -207, 1616.3, -207, 1624.5, -208.3, 1651.2, -211.5, 1680.1, -204.7, 1681.8, -204.4, 1720.3, -232.7, 1720.3, -234.1, 1717.2, -259, 1715, -282.5, 1713.2, -281.6, 1677, -324.1, 1675.6, -327.4, 1668.8, -327.4, 1630.8] },
  ],
  islands: [
    // The planted corner by the showroom's east end.
    { p: [-232.2, 1688.2, -227.8, 1687.4, -227.6, 1691.2, -229, 1693.2, -231.8, 1692.4], top: 'bark' },
  ],
  curbs: [
    [-207, 1624.5, -208.3, 1651.2, -211.5, 1680.1],
    [-282.5, 1713.2, -259, 1715, -234.1, 1717.2],
    [-324.1, 1675.6, -281.6, 1677, -282.5, 1713.2],
  ],
};
