import type { SiteFix } from '../siteFixes';

/** The Flats at Terre View: the lot round Building A and the office, which the map leaves out, the walks from it up between Buildings B, C and D, and the young trees. Traced by eye over an aerial photo, moved to fit the lidar survey. */
export const site: SiteFix = {
  name: 'The Flats at Terre View',
  paved: [
    // The lot round Building A and the office.
    { p: [1342.2, -1504.2, 1379.2, -1504.2, 1379.2, -1499.5, 1381.7, -1499.5, 1384.7, -1501.5, 1385.7, -1504.5, 1385.7, -1524, 1385.2, -1526, 1381.7, -1528, 1379.7, -1528.5, 1379.7, -1524.8, 1346.7, -1524.8, 1343.7, -1526, 1343.7, -1537, 1355.2, -1537.5, 1355.2, -1542, 1392.7, -1542, 1392.7, -1531.5, 1399.2, -1531.5, 1399.2, -1464.5, 1393.2, -1464.5, 1392.7, -1458, 1385.7, -1458, 1385.7, -1464.3, 1379.3, -1464.3, 1379.3, -1493.5, 1356.7, -1493.5, 1351.7, -1491, 1348.7, -1487, 1348.2, -1457, 1342.2, -1457] },
    // The walk along the front of Building A.
    { p: [1342.7, -1506.9, 1377.7, -1506.9, 1377.7, -1504.2, 1342.7, -1504.2], m: 'c', yard: true },
    // The walk at its east end.
    { p: [1377.7, -1528.3, 1379.9, -1528.3, 1379.9, -1499.6, 1377.7, -1499.6], m: 'c', yard: true },
    // The patio on the west side of the office.
    { p: [1349.7, -1486.3, 1357.5, -1486.3, 1357.5, -1478.5, 1359.2, -1478.5, 1359.2, -1472, 1349.7, -1472], m: 'c', yard: true },
    // The walk below it, along the top of the wall.
    { p: [1348.4, -1472.2, 1378, -1472.2, 1378, -1470.4, 1348.4, -1470.4], m: 'c', yard: true },
    // The walk past the office's doors.
    { p: [1378, -1491, 1379.7, -1491, 1379.7, -1464.3, 1378, -1464.3], m: 'c', yard: true },
    // The walk in front of Buildings B and C.
    { p: [1354.2, -1543.7, 1392.7, -1543.7, 1392.7, -1542, 1354.2, -1542], m: 'c', yard: true },
    // The pad at the way into Building B.
    { p: [1384.7, -1547, 1391.2, -1547, 1391.2, -1543.7, 1384.7, -1543.7], m: 'c', yard: true },
    // The walk that curves up between the buildings.
    { p: [1356, -1543.7, 1356, -1546.6, 1359, -1548.6, 1366.8, -1549.5, 1374.1, -1550.3, 1376.6, -1553.2, 1377, -1561, 1375.6, -1561, 1375.2, -1553.8, 1373.3, -1551.7, 1366.6, -1550.9, 1358.4, -1550, 1354.5, -1547.4, 1354.5, -1543.7], m: 'c', yard: true },
    // The link across the lawn.
    { p: [1369.5, -1549.9, 1370.9, -1549.9, 1370.9, -1543.7, 1369.5, -1543.7], m: 'c', yard: true },
    // The landing between Buildings B, C and D.
    { p: [1374, -1565, 1376.5, -1565, 1380.2, -1561.3, 1378.7, -1560.3, 1374, -1560.3], m: 'c', yard: true },
    // The walk and ramps up from it, past the ways into Buildings C and D.
    { p: [1374, -1577, 1377.3, -1577, 1377.9, -1572, 1377.1, -1565, 1374, -1565], m: 'c', yard: true },
    // The walk from Building E's lot down to the lawn.
    { p: [1359.2, -1612, 1359.2, -1589, 1360.7, -1589, 1360.7, -1612], m: 'c', yard: true },
    // The steps beside it.
    { p: [1356.5, -1598, 1356.5, -1580.6, 1358, -1580.6, 1358, -1598], m: 'c', yard: true },
    // The walk along the top of the lawn.
    { p: [1358.1, -1588.9, 1375.7, -1588.9, 1375.7, -1586.8, 1358.1, -1586.8], m: 'c', yard: true },
    // The ramps at the west end of Building E.
    { p: [1348.2, -1622, 1353, -1622, 1353, -1615, 1350.7, -1604, 1347.7, -1604.5, 1348.7, -1613], m: 'c', yard: true },
  ],
  aisles: [
    { p: [1389.2, -1466, 1389.2, -1530], w: 7 },
    { p: [1344, -1495.8, 1384, -1495.8], w: 5.5 },
    { p: [1345, -1533.3, 1391, -1533.3], w: 7 },
  ],
  islands: [
    // The planted corners of Building A's east lot.
    { p: [1380.7, -1527.6, 1383.2, -1526.6, 1384.9, -1524.6, 1384.9, -1523.8, 1380.7, -1523.8], top: 'bark' },
    // And its south one.
    { p: [1380.7, -1500.4, 1382.7, -1500.8, 1384.5, -1502.4, 1384.9, -1504.5, 1380.7, -1504.5], top: 'bark' },
    // The bed beside the way into Building B.
    { p: [1371.7, -1548.8, 1375.7, -1548.8, 1384.1, -1545.4, 1384.1, -1544.4, 1371.7, -1544.4], top: 'bark' },
  ],
  campus: { trees: { p: [1400.6, -1590, 1400.6, -1582, 1400.6, -1573, 1400.6, -1561, 1400.6, -1550, 1400.6, -1538.5, 1340.4, -1632, 1340.4, -1624, 1340.7, -1616, 1341.2, -1607, 1346.2, -1593, 1342.7, -1577, 1341.7, -1568], turn: 0 } },
};
