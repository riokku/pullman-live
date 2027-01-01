import type { SiteFix } from '../siteFixes';

/** Building Two of the research park: the lot and turning circle behind it, the drive's spaces, and the walk along its toothed front. */
export const site: SiteFix = {
  name: 'Research park, Building Two',
  paved: [
    // The lot and the circle behind the building.
    { p: [1211, -1576.5, 1228, -1577, 1242, -1577.5, 1249, -1575, 1257, -1571.5, 1260, -1577, 1271, -1577.5, 1290, -1568.8, 1294, -1573, 1301, -1577.5, 1309, -1578, 1317, -1573.5, 1321.5, -1566, 1322, -1550, 1316, -1546.5, 1323, -1538, 1318, -1534, 1246, -1570, 1236, -1571, 1222, -1564, 1214, -1566] },
    // The pad at the west corner and the walk along both toothed sides.
    { p: [1237, -1570.5, 1246, -1570, 1245.5, -1560.5, 1261, -1515.6, 1273.5, -1510, 1318, -1524.5, 1322.5, -1535, 1324.5, -1534.5, 1319.6, -1521, 1274.5, -1506.3, 1261, -1502.3, 1257.3, -1514, 1242, -1560], m: 'c' },
    // The pad at the back door.
    { p: [1281, -1552.5, 1291, -1547.5, 1292, -1553, 1284, -1557], m: 'c' },
  ],
};
