import { footprint } from './buildings';
import type { BuildingLook, FlatPoints, MapBuilding } from './data';

/**
 * Buildings the map data has wrong, put right as the map loads (decision 0260): each outline,
 * height and roof measured in the USGS lidar, its roof's colour from the aerial photo. The map
 * data itself stays as OpenStreetMap has it, since it's fetched afresh every week.
 *
 * `was` is the middle of the outline the map data has. If that's gone or has moved, someone has
 * redrawn the building, and the map data's own outline is used. One without `was` is missing from
 * the map data, and is left out once the map data has a building there.
 */
export interface BuildingFix {
  was?: readonly [number, number];
  /** Its real outline, tag and height, where they differ. */
  p?: FlatPoints;
  k?: string;
  h?: number;
  look?: BuildingLook;
  /** Its name, where the map data has none: it can then be tapped and searched for. */
  n?: string;
  /** It has been taken down or moved away. */
  gone?: true;
}

/** How far (metres) the middle of a mapped outline may be from where it was. */
const REACH = 2;

export const BUILDING_FIXES: readonly BuildingFix[] = [
  // Built for the Washington National Guard about 1938, and now lofts, shops and a studio.
  { was: [86.95, 139.48], n: 'Pullman Armory' },
  // Along Grand Avenue near Blaine Street.
  // New Garden: a low wing at the street with its sign, and three flat roofs stepping up to the south.
  { was: [-548.4, 452.7], p: [-545.2, 431.7, -535.2, 438.4, -530, 432.9, -526.4, 436.9, -535.8, 445.5, -540.2, 456.2, -554.4, 482.6, -558.5, 489.4, -567.8, 484, -564.2, 477.6, -549.9, 451, -545.4, 442.5, -550.4, 439.6], h: 5.8, look: { roof: '#c9c8bd', roofAt: 1.58, wall: '#e8dfca', core: [-545.2, 431.7, -535.2, 438.4, -540.4, 446.2, -550.4, 439.6], parts: [
    { at: [-535.2, 438.4, -530, 432.9, -526.4, 436.9, -535.8, 445.5], eaves: [1.68, 1.68], roof: ['#c9c8bd'] },
    { at: [-545.4, 442.4, -535.8, 445.5, -540.2, 456.2, -549.9, 451], eaves: [1.93, 1.93], roof: ['#c9c8bd'] },
    { at: [-549.9, 451, -540.2, 456.2, -554.2, 482.5, -563.9, 477.4], eaves: [3.68, 3.68], roof: ['#f4f3ee'] },
    { at: [-564.4, 478, -554.6, 483.2, -558.5, 489.4, -567.8, 484], eaves: [5.83, 5.83], roof: ['#f4f3ee'] },
  ] } },
  { was: [-506.6, 308.4], p: [-511.1, 296.9, -492.9, 308.6, -501.2, 321.7, -519.5, 310], k: 'commercial', h: 3.7, look: { roof: '#f1f0ea', roofAt: 3.68 } },
  // Stadium Way's three drive-through restaurants, where the 2024 survey has their walls (docs/painting/fast_food.py).
  { was: [438.45, -952.55], p: [438.65, -936.22, 451.25, -961, 438.77, -967.35, 426.17, -942.56], h: 5.6 },
  { was: [453.6, -855.92], p: [446.28, -845.53, 469.71, -854.81, 465.92, -864.39, 442.49, -855.11], h: 6.5 },
  { was: [370.43, -984.35], p: [368.65, -971.73, 379.7, -991.33, 369.85, -996.87, 358.81, -977.27], h: 5.9 },
  // Pizza Hut, Golden Teriyaki and Starbucks on Grand Avenue, the same way; the church between the first two has one floor.
  { was: [323.02, -1045.02], p: [314.88, -1041.35, 334.59, -1031.57, 340.23, -1042.94, 320.53, -1052.72], h: 4.3 },
  { was: [361.1, -1104.25], p: [351.37, -1101.63, 365.47, -1094.07, 372.51, -1107.2, 358.41, -1114.76], h: 4.1 },
  { was: [502.55, -905.9], p: [491.77, -906.23, 511.48, -896.44, 515.43, -904.42, 495.73, -914.2], h: 5.7 },
  { was: [344.1, -1079.2], k: 'commercial', h: 4.6, look: { roof: '#f1efe8', roofAt: 4.5, wall: '#d8cbb4' } },
  // The McDonald's on Bishop Boulevard, the same way.
  { was: [-357.82, 1793.48], p: [-350.96, 1812.57, -346.74, 1773.7, -359.16, 1772.35, -359.69, 1777.22, -361.78, 1777, -363.99, 1797.38, -361.91, 1797.6, -363.39, 1811.22], h: 5.6 },
  // A red metal roof.
  { was: [-513.7, 323.9], p: [-521.1, 324.5, -514.8, 314.8, -506.9, 320, -513.2, 329.7], h: 6.2, look: { parts: [
    { at: [-521.1, 324.5, -514.8, 314.8, -506.9, 320, -513.2, 329.7], eaves: [3.85, 3.35], ridge: 6.2, ridgeAt: 0.45, roof: ['#a65f4e', '#bd7a68'] },
  ] } },
  // Two floors, with a covered walk along the street corner.
  { was: [-583.4, 415.6], p: [-592.7, 400.6, -563, 419.2, -572.2, 433, -601.9, 414.4], k: 'commercial', h: 6.4, look: { roof: '#ece9de', roofAt: 6.36, parts: [
    { at: [-579.5, 408.9, -578.3, 407, -559.9, 418.6, -563, 419.2], eaves: [1.76, 1.76], roof: ['#d9d6c9'], open: true },
    { at: [-563, 419.2, -559.9, 418.6, -570.3, 434.3, -572.2, 433], eaves: [1.76, 1.76], roof: ['#d9d6c9'], open: true },
  ] } },
  // The yards between Grand Avenue and Rocky Way.
  // A low front and side round a taller block, with a square tower.
  { was: [-636.1, 648.9], p: [-647.7, 632.9, -621.3, 634.9, -623.4, 663.5, -651.3, 662.2, -650, 640.8, -648.2, 640.7], k: 'commercial', h: 10.3, look: { roof: '#cfc8b6', roofAt: 3.55, wall: '#e3dac6', parts: [
    { at: [-649.8, 641, -632, 642.1, -633.5, 662.7, -651.1, 661.9], eaves: [5.2, 5.2], roof: ['#e1d8c7'] },
    { at: [-633.9, 650.5, -629.2, 650.5, -629.2, 653.8, -633.9, 653.8], eaves: [10.25, 10.25], roof: ['#b9b5a6'], wall: '#d3ccba' },
  ] } },
  // A shop with a pointed canopy.
  { was: [-632.8, 675.6], p: [-640.7, 671, -627.7, 667.5, -624.6, 679, -637.7, 682.5], h: 4.7, look: { parts: [
    { at: [-640.7, 671, -627.7, 667.5, -624.6, 679, -637.7, 682.5], eaves: [4.3, 4.3], roof: ['#efefeb'], ribbed: true },
    { at: [-651.6, 687, -651.8, 685, -639.3, 682.2, -638.5, 688.2], eaves: [4.7, 3.4], roof: ['#f4f3ee'], open: true },
    { at: [-639.3, 682.9, -628.4, 680.6, -628, 687.6, -638.5, 688.2], eaves: [3.2, 3.2], roof: ['#d8d1bd'], open: true },
  ] } },
  // RPM Express Wash, where the 2024 survey has its walls (docs/painting/rpm_express_wash.py).
  { was: [-90.17, 1829.62], p: [-111.94, 1833.39, -71.18, 1840.65, -68.83, 1827.45, -80.25, 1825.42, -80.48, 1826.7, -98.1, 1823.56, -97.87, 1822.28, -109.59, 1820.19], h: 7 },
  // A metal building with skylights.
  { was: [-621.4, 748.3], p: [-633.2, 728, -626.8, 727.1, -611.3, 725.1, -607.4, 757, -606.4, 764.1, -613.9, 765, -615, 758.2, -622.6, 759.2, -625.8, 733.9, -632.2, 734.8], h: 7.4, look: { parts: [
    { at: [-622.6, 759.2, -626.8, 727.1, -611.3, 725.1, -607.4, 757.2], eaves: [4.85, 4.85], ridge: 7.4, roof: ['#b0bab3', '#cfd4cf'], ribbed: true, skylights: 4 },
    { at: [-613.9, 765, -615, 757.9, -607.4, 757, -606.4, 764.1], eaves: [5.15, 5.15], ridge: 6.15, roof: ['#cfd4cf'], ribbed: true },
    { at: [-633.2, 728, -626.6, 727.1, -625.7, 733.9, -632.2, 734.8], eaves: [3.85, 3.85], roof: ['#f0efe9'], ribbed: true },
  ] } },
  // A shed in the corner of the lot.
  { p: [-615.9, 630.7, -615.9, 626.6, -611, 626.6, -611, 630.7], k: 'shed', h: 3, look: { parts: [
    { at: [-615.9, 630.7, -615.9, 626.6, -611, 626.6, -611, 630.7], eaves: [1.49, 1.49], ridge: 2.59, roof: ['#a5aca1'], ribbed: true },
  ] } },
  // The two big buildings up the lane.
  // A tall house with a low wing.
  { was: [-675.7, 963], p: [-676.6, 956.2, -657.9, 957.1, -658.6, 970.8, -677.3, 969.9], k: 'house', h: 11.8, look: { roof: '#5a6d5f' } },
  // The little drive-through by the Armory: longer, and nearer the street, than the map has it.
  { was: [55.33, 145.78], p: [53.04, 136.7, 63.12, 137.34, 61.94, 156, 51.86, 155.36], h: 4.4 },
  { p: [-692.3, 957.4, -677, 957.4, -677.2, 967.7, -692.5, 967.9], k: 'house', h: 5, look: { roof: '#5a6d5f' } },
  // Built after the survey, which has only its foundations: its outline is theirs, set 1.2 m back so its doorstep clears the lane, and its height is judged from its shadow.
  { was: [-719, 953.5], p: [-724.5, 924.8, -713.7, 925.2, -715.2, 965, -726.4, 964.4], k: 'house', h: 8, look: { roof: '#54554d' } },
  // Starbucks and Chipotle on Brelsford Drive, where the 2024 survey has their walls (docs/painting/fast_food.py).
  { was: [-21.55, 1854.37], p: [-33.49, 1858.78, -9.55, 1862.96, -8.02, 1854.19, -31.96, 1850.01], h: 6 },
  { was: [-61.1, 1927.07], p: [-71.22, 1933.1, -49.84, 1934.18, -49.24, 1922.29, -70.61, 1921.21], h: 5.7 },
  // Washington Trust Bank and Jiffy Lube on Bishop Boulevard, the same way.
  { was: [211.45, 1822.25], p: [200.58, 1831.13, 216.21, 1835.76, 222.17, 1815.62, 206.55, 1810.99], h: 6.3 },
  { was: [282.55, 1848.3], p: [276.94, 1853.98, 296.9, 1859.07, 299.86, 1847.44, 279.9, 1842.35], h: 5.3 },
  // By the creek.
  { was: [-538.7, 1368.6], p: [-549.7, 1364.5, -528.5, 1358.2, -524, 1373.4, -545.2, 1379.7], k: 'commercial', h: 5.1, look: { roof: '#f4f4f0', roofAt: 5.13 } },
  // Two rows of shops under red skirts of roof, with a taller hall between them.
  { was: [-521, 1416.3], k: 'retail', h: 8.8, look: { roof: '#f4f4f0', roofAt: 4.81, skirt: { colour: '#a65f4e', foot: 3.51, top: 5.81, deep: 3.2 }, parts: [
    { at: [-523.8, 1431.7, -505.7, 1426.7, -507.2, 1421.4, -525.1, 1426.2], eaves: [6.81, 6.81], ridge: 8.81, roof: ['#a65f4e'], wall: '#e8dfca' },
    { at: [-533.7, 1400.6, -528.6, 1398.9, -527.2, 1403.9, -532.3, 1405.5], eaves: [6.81, 6.81], ridge: 8.16, hip: true, roof: ['#a65f4e'], wall: '#e8dfca' },
    { at: [-522.7, 1396.3, -517.4, 1394.7, -516, 1399.7, -521.3, 1401.3], eaves: [6.81, 6.81], ridge: 8.16, hip: true, roof: ['#a65f4e'], wall: '#e8dfca' },
    { at: [-516.7, 1408.9, -513.2, 1407.9, -514.3, 1404.2, -517.8, 1405.3], eaves: [3.96, 3.96], ridge: 6.01, from: 3.41, roof: ['#a65f4e'], wall: '#e8dfca' },
    { at: [-514, 1418, -510.5, 1417, -511.6, 1413.3, -515.1, 1414.4], eaves: [3.96, 3.96], ridge: 6.01, from: 3.41, roof: ['#a65f4e'], wall: '#e8dfca' },
    { at: [-527.3, 1410.9, -530.8, 1412, -531.9, 1408.3, -528.4, 1407.3], eaves: [3.96, 3.96], ridge: 6.01, from: 3.41, roof: ['#a65f4e'], wall: '#e8dfca' },
    { at: [-524.6, 1420, -528.1, 1421.1, -529.2, 1417.4, -525.7, 1416.4], eaves: [3.96, 3.96], ridge: 6.01, from: 3.41, roof: ['#a65f4e'], wall: '#e8dfca' },
  ] } },
  { was: [-510.5, 1440.7], p: [-521.8, 1429.9, -506.8, 1425.6, -498.5, 1453.7, -513.5, 1458], k: 'retail', h: 8.3, look: { roof: '#f4f4f0', roofAt: 4.97, skirt: { colour: '#a65f4e', foot: 3.67, top: 5.97, deep: 3.2 }, parts: [
    { at: [-514.8, 1453.2, -509.7, 1451.8, -508.1, 1456.7, -513.4, 1458.3], eaves: [6.97, 6.97], ridge: 8.32, hip: true, roof: ['#a65f4e'], wall: '#e8dfca' },
    { at: [-504.4, 1450.4, -499.2, 1448.9, -498.1, 1453.9, -503, 1455.4], eaves: [6.97, 6.97], ridge: 8.32, hip: true, roof: ['#a65f4e'], wall: '#e8dfca' },
    { at: [-507.5, 1435.1, -504, 1434, -505.1, 1430.4, -508.6, 1431.5], eaves: [4.12, 4.12], ridge: 6.17, from: 3.57, roof: ['#a65f4e'], wall: '#e8dfca' },
    { at: [-505, 1443.7, -501.4, 1442.7, -502.5, 1439, -506.1, 1440.1], eaves: [4.12, 4.12], ridge: 6.17, from: 3.57, roof: ['#a65f4e'], wall: '#e8dfca' },
    { at: [-516, 1437.5, -519.6, 1438.5, -520.6, 1434.9, -517.1, 1433.8], eaves: [4.12, 4.12], ridge: 6.17, from: 3.57, roof: ['#a65f4e'], wall: '#e8dfca' },
    { at: [-513.3, 1446.6, -516.9, 1447.6, -518, 1444, -514.4, 1442.9], eaves: [4.12, 4.12], ridge: 6.17, from: 3.57, roof: ['#a65f4e'], wall: '#e8dfca' },
  ] } },
  // A drive-through with a red-roofed corner.
  { was: [-420.3, 1519.5], p: [-428, 1508.7, -418.7, 1506, -413.3, 1524, -422.6, 1526.4], k: 'commercial', h: 8.4, look: { roof: '#f4f4f0', roofAt: 5.1, wall: '#e6d9bd', parts: [
    { at: [-428.3, 1510.9, -421.9, 1509, -420, 1515.3, -426.4, 1517.1], eaves: [6.45, 6.45], ridge: 8.45, hip: true, roof: ['#c4685a'] },
  ] } },
  // Gypsy Java, the coffee stand, with its wing (docs/painting/gypsy_java.py).
  { was: [872.58, 1751.7], p: [870.32, 1755.67, 877.9, 1752.3, 875.91, 1747.82, 871.8, 1749.65, 870.7, 1747.18, 867.23, 1748.73], h: 3.7 },
  // A kiosk.
  { was: [-418.1, 1554.2], p: [-418.7, 1560, -421.4, 1551.3, -416.1, 1549.7, -413.4, 1558.4], k: 'yes', h: 3.2, look: { parts: [
    { at: [-418.7, 1560, -421.4, 1551.3, -416.1, 1549.7, -413.4, 1558.4], eaves: [2.39, 2.39], ridge: 3.24, hip: true, roof: ['#79867a'] },
  ] } },
  // A white flat-roofed end, and a longer metal part whose roof slopes up to the east.
  { was: [-342, 1657.3], p: [-348.1, 1614.6, -336.6, 1614.8, -336.9, 1634.1, -338.2, 1680.1, -349.6, 1679.8, -348.3, 1634], h: 6.7, look: { parts: [
    { at: [-348.1, 1614.6, -336.6, 1614.8, -336.9, 1634.1, -348.3, 1634], eaves: [5.08, 5.08], roof: ['#f4f4f0'] },
    { at: [-349.6, 1679.8, -348.3, 1634, -336.9, 1634.1, -338.2, 1680.1], eaves: [5.73, 6.73], roof: ['#b4bcb6'], ribbed: true },
  ] } },
  // A broad white roof with a low ridge.
  { was: [-316.6, 1612.1], k: 'commercial', h: 5.6, look: { parts: [
    { at: [-323.7, 1626.1, -323.8, 1607.8, -307.4, 1607.8, -307.2, 1626], eaves: [4.72, 5.12], ridge: 5.57, ridgeAt: 0.63, roof: ['#f4f4f0'] },
    { at: [-318.9, 1607.9, -318.9, 1602.7, -307.4, 1602.6, -307.4, 1607.9], eaves: [5.02, 5.12], ridge: 5.52, ridgeAt: 0.47, roof: ['#f4f4f0'] },
  ] } },
  { was: [-417.9, 1944.2], k: 'commercial', h: 3, look: { roof: '#f4f4f0', roofAt: 2.97 } },
  // The Chamber of Commerce: an office, not a home, with one floor under a flat roof (docs/painting/pullman_chamber.py).
  { was: [-210.17, -186.75], p: [-211.09, -176.33, -198.31, -192.1, -206.32, -198.58, -219.09, -182.81], k: 'commercial', h: 3.3 },
  // A barn with a tan roof and two lean-tos.
  { was: [-1430.6, 2117.4], p: [-1441.3, 2109.2, -1427.4, 2106.2, -1424.9, 2118.3, -1428.4, 2119.1, -1426.9, 2125, -1436.3, 2127.2], k: 'farm_auxiliary', h: 4.9, look: { parts: [
    { at: [-1438, 2121.3, -1441.3, 2109.2, -1427.4, 2106.2, -1424.9, 2118.3], eaves: [3.71, 3.51], ridge: 4.91, ridgeAt: 0.39, roof: ['#b2a281'], ribbed: true },
    { at: [-1437.9, 2121.4, -1428.4, 2119.2, -1426.9, 2125, -1436.3, 2127.2], eaves: [2.71, 2.71], roof: ['#afc0be'], ribbed: true },
    { at: [-1427.3, 2106.2, -1425, 2105.8, -1423, 2113.8, -1425.7, 2114.4], eaves: [3.21, 3.21], roof: ['#e4e4e2'], ribbed: true },
  ] } },
  // The storage yard and the workshops at the southern edge of town.
  { was: [-1667.5, 2307.2], p: [-1685.9, 2310.8, -1653.9, 2292.5, -1647.5, 2303.6, -1679.5, 2321.9], h: 6.4, look: { parts: [
    { at: [-1685.9, 2310.8, -1653.9, 2292.5, -1647.5, 2303.6, -1679.5, 2321.9], eaves: [4.39, 4.39], ridge: 6.39, roof: ['#6d9a95', '#a3aea4'], wall: '#dfdccf', units: [2] },
  ] } },
  { was: [-1623.1, 2281.9], p: [-1641.5, 2285.4, -1609.6, 2267.1, -1603.2, 2278.3, -1635.2, 2296.5], h: 6.4, look: { parts: [
    { at: [-1641.5, 2285.4, -1609.6, 2267.1, -1603.2, 2278.3, -1635.2, 2296.5], eaves: [4.37, 4.37], ridge: 6.37, roof: ['#669892', '#9baa9f'], wall: '#dfdccf', units: [2] },
  ] } },
  { was: [-1652.3, 2333.4], p: [-1670.6, 2336.7, -1638.6, 2318.4, -1632.3, 2329.5, -1664.3, 2347.8], h: 5.1, look: { parts: [
    { at: [-1670.6, 2336.7, -1638.6, 2318.4, -1632.3, 2329.5, -1664.3, 2347.8], eaves: [3.14, 3.14], ridge: 5.14, roof: ['#5f8f8b', '#a1ada4'], wall: '#dfdccf', units: [2] },
  ] } },
  { was: [-1565.8, 2244.8], p: [-1590.6, 2256.1, -1544.6, 2225.3, -1539.1, 2233.3, -1585.1, 2264.1], h: 4.7, look: { parts: [
    { at: [-1590.6, 2256.1, -1544.6, 2225.3, -1539.1, 2233.3, -1585.1, 2264.1], eaves: [3.54, 3.54], ridge: 4.74, roof: ['#5e7b84', '#79969b'], wall: '#dfdccf', units: [2] },
  ] } },
  { was: [-1589.6, 2297.6], p: [-1590.5, 2307.2, -1598.3, 2293.5, -1587.2, 2287.2, -1579.4, 2300.9], h: 6.3, look: { parts: [
    { at: [-1590.5, 2307.2, -1598.3, 2293.5, -1587.2, 2287.2, -1579.4, 2300.9], eaves: [4.26, 4.26], ridge: 6.26, roof: ['#64878f', '#5d848d'], wall: '#dfdccf', units: [0, 2] },
  ] } },
  { was: [-1544.3, 2265.5], p: [-1542.3, 2278.1, -1550.1, 2254.6, -1543.9, 2252.5, -1536, 2276.1], h: 3.5, look: { parts: [
    { at: [-1542.3, 2278.1, -1550.1, 2254.6, -1543.9, 2252.5, -1536, 2276.1], eaves: [2.68, 2.68], ridge: 3.53, roof: ['#8a9fa1'], wall: '#dfdccf', units: [0, 2] },
  ] } },
  { was: [-1554.7, 2272.2], p: [-1553, 2285, -1560.8, 2261.4, -1554.3, 2259.2, -1546.5, 2282.8], h: 3.5, look: { parts: [
    { at: [-1553, 2285, -1560.8, 2261.4, -1554.3, 2259.2, -1546.5, 2282.8], eaves: [2.66, 2.66], ridge: 3.51, roof: ['#8a9fa1'], wall: '#dfdccf', units: [0, 2] },
  ] } },
  { was: [-1565.3, 2279], p: [-1563.5, 2291.8, -1571.3, 2268.2, -1564.9, 2266.1, -1557.1, 2289.7], h: 3.5, look: { parts: [
    { at: [-1563.5, 2291.8, -1571.3, 2268.2, -1564.9, 2266.1, -1557.1, 2289.7], eaves: [2.7, 2.7], ridge: 3.55, roof: ['#8a9fa1'], wall: '#dfdccf', units: [0, 2] },
  ] } },
  { was: [-1575.3, 2287.5], p: [-1574.1, 2298.7, -1580.8, 2278, -1574.5, 2275.9, -1567.7, 2296.6], h: 3.7, look: { parts: [
    { at: [-1574.1, 2298.7, -1580.8, 2278, -1574.5, 2275.9, -1567.7, 2296.6], eaves: [2.83, 2.83], ridge: 3.68, roof: ['#8a9fa1'], wall: '#dfdccf', units: [0, 2] },
  ] } },
  { was: [-1533.6, 2258.7], p: [-1531.8, 2271, -1539.5, 2247.5, -1533.3, 2245.6, -1525.6, 2269], h: 3.5, look: { parts: [
    { at: [-1531.8, 2271, -1539.5, 2247.5, -1533.3, 2245.6, -1525.6, 2269], eaves: [2.67, 2.67], ridge: 3.52, roof: ['#8a9fa1'], wall: '#dfdccf', units: [0, 2] },
  ] } },
  { was: [-1602.1, 2178.4], p: [-1591, 2203.6, -1617.2, 2155.4, -1611.5, 2152.4, -1585.3, 2200.6], h: 2.8, look: { parts: [
    { at: [-1591, 2203.6, -1617.2, 2155.4, -1611.5, 2152.4, -1585.3, 2200.6], eaves: [2.78, 2.78], roof: ['#cbcbbf'], wall: '#dfdccf', units: [0, 2] },
  ] } },
  { was: [-1592.6, 2171.3], p: [-1585.3, 2190.4, -1603.7, 2154.8, -1597.6, 2151.6, -1579.2, 2187.2], h: 2.7, look: { parts: [
    { at: [-1585.3, 2190.4, -1603.7, 2154.8, -1597.6, 2151.6, -1579.2, 2187.2], eaves: [2.66, 2.66], roof: ['#cbcbbf'], wall: '#dfdccf', units: [0, 2] },
  ] } },
  { was: [-1584.4, 2165.9], p: [-1577.9, 2183.6, -1594.8, 2150.8, -1588.7, 2147.6, -1571.8, 2180.4], h: 2.6, look: { parts: [
    { at: [-1577.9, 2183.6, -1594.8, 2150.8, -1588.7, 2147.6, -1571.8, 2180.4], eaves: [2.6, 2.6], roof: ['#cbcbbf'], wall: '#dfdccf', units: [0, 2] },
  ] } },
  { was: [-1576, 2160.6], p: [-1570.3, 2176.8, -1586, 2146.7, -1579.9, 2143.5, -1564.2, 2173.6], h: 2.6, look: { parts: [
    { at: [-1570.3, 2176.8, -1586, 2146.7, -1579.9, 2143.5, -1564.2, 2173.6], eaves: [2.65, 2.65], roof: ['#cbcbbf'], wall: '#dfdccf', units: [0, 2] },
  ] } },
  { was: [-1566.2, 2154.9], p: [-1563.9, 2167.9, -1575.2, 2146, -1566.4, 2141.4, -1555.1, 2163.3], h: 2.6, look: { parts: [
    { at: [-1563.9, 2167.9, -1575.2, 2146, -1566.4, 2141.4, -1555.1, 2163.3], eaves: [2.65, 2.65], roof: ['#cbcbbf'], wall: '#dfdccf', units: [0, 2] },
  ] } },
  { was: [-1602.3, 2303.6], p: [-1602.2, 2310.4, -1608.5, 2299.4, -1602.7, 2296, -1596.3, 2307], h: 2.7, look: { parts: [
    { at: [-1602.2, 2310.4, -1608.5, 2299.4, -1602.7, 2296, -1596.3, 2307], eaves: [2.73, 2.73], roof: ['#c3c9c4'], wall: '#dfdccf', units: [0, 2] },
  ] } },
  { was: [-1613.5, 2312.8], p: [-1610.9, 2322.6, -1620.4, 2306.1, -1614.6, 2302.7, -1605.1, 2319.3], h: 2.7, look: { parts: [
    { at: [-1610.9, 2322.6, -1620.4, 2306.1, -1614.6, 2302.7, -1605.1, 2319.3], eaves: [2.7, 2.7], roof: ['#c3c9c4'], wall: '#dfdccf', units: [0, 2] },
  ] } },
  { was: [-1623.9, 2321.2], p: [-1622.1, 2330.8, -1631.6, 2314.3, -1625.7, 2310.9, -1616.2, 2327.4], h: 2.8, look: { parts: [
    { at: [-1622.1, 2330.8, -1631.6, 2314.3, -1625.7, 2310.9, -1616.2, 2327.4], eaves: [2.75, 2.75], roof: ['#c3c9c4'], wall: '#dfdccf', units: [0, 2] },
  ] } },
  { p: [-1634.1, 2166.8, -1637.1, 2161.1, -1627.7, 2156.1, -1624.6, 2161.8], k: 'shed', h: 4, look: { parts: [
    { at: [-1634.1, 2166.8, -1637.1, 2161.1, -1627.7, 2156.1, -1624.6, 2161.8], eaves: [2.25, 2.25], ridge: 4.05, roof: ['#d9c3a0'], ribbed: true },
  ] } },
  { p: [-1634.4, 2191.2, -1625.9, 2186.2, -1622.8, 2191.5, -1631.2, 2196.5], k: 'shed', h: 4, look: { parts: [
    { at: [-1634.4, 2191.2, -1625.9, 2186.2, -1622.8, 2191.5, -1631.2, 2196.5], eaves: [2.77, 2.77], ridge: 3.67, roof: ['#8b9b9a'], ribbed: true },
  ] } },
  { was: [-1520.3, 2249.4], p: [-1519.9, 2264.2, -1528.2, 2237.1, -1518.6, 2234.2, -1510.8, 2261.4], h: 4.8, look: { parts: [
    { at: [-1519.9, 2264.2, -1528.2, 2237.1, -1518.6, 2234.2, -1510.8, 2261.4], eaves: [3.64, 3.64], ridge: 4.79, roof: ['#8a9fa1'], wall: '#dfdccf', units: [0, 2] },
  ] } },
  // The ridge of its roof is nearer its north-west side.
  { was: [-1721.7, 2368.6], p: [-1742.2, 2367, -1715.9, 2344.3, -1693.2, 2370.7, -1719.6, 2393.4], h: 5.2, look: { parts: [
    { at: [-1742.2, 2367, -1715.9, 2344.3, -1693.2, 2370.7, -1719.6, 2393.4], eaves: [4.41, 3.01], ridge: 5.16, ridgeAt: 0.3, roof: ['#99aaa4', '#bbc7c3'], ribbed: true },
    { at: [-1696, 2368.2, -1688.4, 2362, -1682.9, 2368, -1690.5, 2374.2], eaves: [3.71, 3.11], roof: ['#bbc7c3'], ribbed: true },
  ] } },
  // The two long rows of storage units; Chris knows them (decision 0304).
  { was: [-1947.3, 2466.6], p: [-1969.1, 2486.4, -1934.9, 2438.6, -1924.2, 2446.2, -1958.4, 2493.9], h: 3.8, look: { parts: [
    { at: [-1969.1, 2486.4, -1934.9, 2438.6, -1924.2, 2446.2, -1958.4, 2493.9], eaves: [2.78, 2.78], ridge: 3.83, roof: ['#f1f2ef'], ribbed: true, wall: '#dfdccf', units: [0, 2] },
  ] } },
  { was: [-1928.6, 2464.5], p: [-1950.6, 2487.2, -1916.4, 2439.4, -1908.6, 2444.9, -1942.8, 2492.7], h: 3.4, look: { parts: [
    { at: [-1946.5, 2481.5, -1916.4, 2439.4, -1908.6, 2444.9, -1938.7, 2487], eaves: [2.1, 2.5], ridge: 3.4, ridgeAt: 0.55, roof: ['#839889', '#c1c2ba'], ribbed: true, wall: '#dfdccf', units: [0, 2] },
    { at: [-1950.6, 2487.2, -1946.5, 2481.5, -1938.7, 2487, -1942.8, 2492.7], eaves: [2.1, 2.5], ridge: 3.4, ridgeAt: 0.55, roof: ['#f1f2ef'], ribbed: true, wall: '#dfdccf', units: [0, 2] },
  ] } },
  // Homes in the home park that the map lacks, and one plot that is empty now.
  // The small gabled building between the Armory and the turn to Spring Street, which the map lacks. Its roofs are in houseSurvey.ts.
  { p: [109.9, 132.5, 116.5, 127.3, 124.8, 137.9, 118.2, 143.1, 117.6, 142.3, 115.9, 143.6, 112.5, 139.2, 114.1, 137.9], k: 'house', h: 5 },
  { p: [-827.2, 1345.5, -817.1, 1352.9, -814.9, 1349.8, -808.4, 1354.5, -813.2, 1361.1, -829.8, 1349.1], k: 'yes', h: 4, look: { roof: '#aeb5b0' } },
  { p: [-744.3, 1467.1, -740.4, 1469.5, -750.2, 1485.6, -754.2, 1483.2], k: 'yes', h: 4, look: { roof: '#c9cbc4' } },
  { p: [-736.5, 1516.2, -731.9, 1518.6, -735.7, 1526, -740.4, 1523.6], k: 'yes', h: 4, look: { roof: '#dad9d1' } },
  { p: [-655.2, 1515.7, -651.5, 1517.6, -660.3, 1534.5, -664, 1532.6], k: 'yes', h: 4, look: { roof: '#ecebe5' } },
  { p: [-668.4, 1506.4, -679.7, 1524.9, -686.4, 1520.8, -675.1, 1502.3], k: 'yes', h: 5, look: { roof: '#8a6250' } },
  { p: [-689.3, 1387, -698, 1397.7, -691.8, 1402.8, -683.1, 1392.1], k: 'yes', h: 4, look: { roof: '#e6e5de' } },
  { was: [-716.5, 1450.9], gone: true },
  // The gas station where Main and Paradise meet. Its model has the pump canopy the map draws as a building of its own.
  { was: [-60.55, 192.63], n: 'Conoco' },
  { was: [-49.4, 180.9], gone: true },
  // Hotel McCoy on Paradise Street, in two buildings (docs/painting/hotel_mccoy.py).
  { was: [-44.75, 228.35], p: [-46.28, 246.34, -26.66, 229.28, -33.22, 221.74, -40.62, 228.16, -44.36, 223.86, -49.04, 227.93, -58.09, 217.52, -65.64, 224.08], k: 'hotel', h: 8.5, n: 'Hotel McCoy' },
  { was: [-12.64, 203.88], p: [-17.52, 221.2, 0.59, 205.46, -8.46, 195.04, -10.12, 196.49, -12.74, 193.47, -17.12, 197.27, -14.5, 200.29, -26.57, 210.79], k: 'hotel', h: 5.9 },
  // College Hill's apartments, between downtown and campus: outlines, eaves and ridges from the 2024 survey, roofs from the photo (decision 0389).
  // The long row above Reaney Way.
  { was: [462.5, -70.7], p: [446.8, -85.6, 484, -58.2, 477, -48.8, 439.7, -76.1], k: 'apartments', h: 13.4, look: { roof: '#575c5e', eaves: 10.6 } },
  // Round three sides of a court.
  { was: [648.1, -353.1], p: [634.9, -368, 658, -367.7, 657.4, -357.5, 656.2, -357.5, 655.7, -347.5, 656.9, -347.4, 656.6, -337.2, 632.2, -337.9, 632.5, -348.9, 645.4, -348.6, 645.8, -358.2, 634.9, -358.4], k: 'apartments', h: 11.2, look: { roof: '#8a7f70', eaves: 9.2 } },
  { was: [815.6, -391.2], p: [804.9, -374.5, 808.3, -409.6, 820.8, -408.4, 817.4, -373.3], k: 'apartments', h: 13.4, look: { roof: '#7b7b76', eaves: 11.1 } },
  // The low flat one round a three-cornered light well, across Spring Street from the park.
  { was: [330.9, 22], k: 'dormitory', h: 5.9, look: { roof: '#7f8880', roofAt: 5.9 } },
  // White and flat, round a court on Maiden Lane.
  { was: [152.6, -144.3], k: 'dormitory', h: 12.2, look: { roof: '#f1efe6', roofAt: 12.2 } },
  // Two wings; the parking has its own roof at the street.
  { was: [273.2, -161.8], p: [283.3, -169.4, 294.2, -169.8, 293.9, -148.1, 260.6, -147.8, 260.3, -160.2, 283, -160.6], k: 'apartments', h: 16, look: { roof: '#b9b7ae', eaves: 14.6 } },
  // Two long ones on the slope above Kamiaken Street.
  { was: [178.8, -417], p: [156, -407.1, 195.8, -434.9, 201.6, -426.6, 161.8, -398.9], k: 'apartments', h: 10.8, look: { roof: '#77736a', eaves: 9.2 } },
  { was: [134.5, -379.2], p: [113.7, -364.3, 147, -399.5, 154, -392.9, 120.7, -357.7], k: 'apartments', h: 11.6, look: { roof: '#7d7a72', eaves: 9.9 } },
  { was: [252.2, -114], k: 'apartments', h: 11.3, look: { roof: '#8b918c', eaves: 10 } },
  // White walls and a white roof.
  { was: [353.7, -146.5], p: [331.9, -142.7, 346.8, -162.6, 366.5, -148.2, 362.6, -142.9, 360.6, -144.3, 353.6, -135, 349, -137.6, 345.7, -132.4], k: 'dormitory', h: 11, look: { roof: '#f4f3ee', roofAt: 10.9, wall: '#ecebe4' } },
  // Two side by side near the top of the hill.
  { was: [745.1, -639.8], p: [730.2, -644.3, 762.7, -644.2, 762.6, -633.1, 730.1, -633.2], k: 'apartments', h: 12, look: { roof: '#5f6468', eaves: 9.3 } },
  { was: [742.3, -619.4], p: [728.8, -625.6, 759.2, -625.4, 759.1, -612, 728.7, -612.2], k: 'apartments', h: 10.7, look: { roof: '#5f6468', eaves: 7.5 } },
  { was: [329.9, -160.7], k: 'dormitory', h: 11, look: { roof: '#c9c8c0', roofAt: 10.9, wall: '#d8b293' } },
  { was: [813.5, -333.5], p: [808.5, -346.2, 817, -346, 816.2, -319.7, 807.4, -320], k: 'apartments', h: 13.9, look: { roof: '#747b76', eaves: 11.8 } },
  { was: [467.9, -800.4], p: [460, -805, 475.4, -806.7, 476.7, -794.7, 461.3, -793], k: 'apartments', h: 6.3, look: { roof: '#6e7370', eaves: 4.1 } },
  { was: [838.1, -343.1], p: [829.2, -345.5, 846.2, -345.5, 846.1, -337.5, 829.1, -337.5], k: 'apartments', h: 7.6, look: { roof: '#7b807b', eaves: 5.8 } },
  { was: [843.2, -357.8], p: [834.6, -361.2, 848, -361, 847.9, -353.3, 834.5, -353.5], k: 'apartments', h: 5, look: { roof: '#7a6a58', eaves: 3 } },
  { was: [513.1, -845.1], k: 'apartments', h: 11.4, look: { roof: '#857863', eaves: 8.9 } },
  { was: [485.8, -829.2], p: [496.5, -835.4, 496.5, -825.7, 487.5, -825.7, 487.5, -835.4], k: 'apartments', h: 11.5, look: { roof: '#80715c', eaves: 8.9 } },
  { was: [305.1, -169.2], p: [297.2, -164.1, 299.3, -175.2, 307, -173.8, 304.9, -162.7], k: 'dormitory', h: 9.8, look: { roof: '#dcdad0', roofAt: 9.7, wall: '#ece6d6' } },
  // The roof over the parking at the street (open, on posts), and a house the map has where the white building's lawn is.
  { p: [257.5, -172.3, 283, -173, 283, -169.6, 260.2, -166.8], k: 'carport', h: 4.2, look: { parts: [
    { at: [257.5, -172.3, 283, -173, 283, -169.6, 260.2, -166.8], eaves: [4.1, 4.1], roof: ['#cfcabb'], open: true },
  ] } },
  { was: [362.8, -140.6], gone: true },
];

function middleOf(p: FlatPoints): [number, number] {
  const ring = footprint(p);
  return [ring.reduce((sum, c) => sum + c[0], 0) / ring.length, ring.reduce((sum, c) => sum + c[1], 0) / ring.length];
}

/** Puts the measured buildings right, in place, before anything reads them. */
export function fixBuildings(buildings: MapBuilding[], fixes: readonly BuildingFix[] = BUILDING_FIXES): void {
  const middles = buildings.map(({ p }) => middleOf(p));
  const near = ([x, z]: readonly [number, number], reach: number) => middles.findIndex(([mx, mz]) => Math.abs(mx - x) <= reach && Math.abs(mz - z) <= reach);
  const gone = new Set<number>(), added: MapBuilding[] = [];
  for (const { was, gone: takenDown, p, k, h, n, look } of fixes) {
    if (!was) {
      // Someone has mapped it since: theirs will do.
      if (p && near(middleOf(p), 4) < 0) added.push({ p: closed(p), k: k ?? 'yes', h: h ?? 4, ...(look && { look }) });
      continue;
    }
    const index = near(was, REACH);
    if (index < 0) continue;
    if (takenDown) gone.add(index);
    else Object.assign(buildings[index], { ...(p && { p: closed(p) }), ...(k && { k }), ...(h && { h }), ...(n && { n }), ...(look && { look }) });
  }
  const kept = buildings.filter((_, i) => !gone.has(i));
  buildings.splice(0, buildings.length, ...kept, ...added);
}

/** The outline with its first corner repeated at the end, as the map data has them. */
function closed(p: FlatPoints): FlatPoints {
  return [...p, p[0], p[1]];
}
