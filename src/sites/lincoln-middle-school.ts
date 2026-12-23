import type { SiteFix } from '../siteFixes';

/**
 * Lincoln Middle School: the concrete plaza and walk along its west front, the walk round the
 * classroom wing, the service yard to the north, and the patio and asphalt between the school and
 * the turning circle to the east. Its lots' islands are left to the lots' own files.
 */
export const site: SiteFix = {
  name: 'Lincoln Middle School',
  bare: true,
  paved: [
    { p: [-130.2, 1321.3, -126.4, 1321.3, -126.4, 1349, -126.4, 1360, -123.6, 1374, -120.8, 1374, -120.8, 1419, -122.4, 1419, -122.4, 1456, -129.8, 1456, -129.8, 1451.5], m: 'c' },
    { p: [-173.4, 1451.9, -167.7, 1451.9, -129.8, 1451.5, -129.8, 1455.8, -169.8, 1455.8, -169.8, 1472, -173.4, 1472], m: 'c' },
    { p: [-126.4, 1321.5, -57, 1323.5, -57, 1326, -89, 1328, -89, 1337.4, -109, 1337.4, -110, 1354, -118.6, 1350.4, -126.4, 1350.4] },
    { p: [-66.4, 1381, -51, 1381, -51, 1411.6, -58.8, 1411.6, -58.8, 1391.6, -66.4, 1391.6], m: 'c' },
    { p: [-59, 1411.6, -51.6, 1411.6, -50, 1418, -45, 1425, -37, 1429.6, -37, 1438.6, -43.6, 1444.4, -47.6, 1457, -43.6, 1469.8, -37, 1476, -37, 1481, -56, 1481] },
  ],
};
