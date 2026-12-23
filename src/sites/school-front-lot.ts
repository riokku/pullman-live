import type { SiteFix } from '../siteFixes';

/** The lot in front of the school: curbed beds at the ends of its double rows, the pale walk straight through it and the planted strip by the drop-off lane. */
export const site: SiteFix = {
  name: 'School front lot',
  islands: [
    // The north end of the west double row.
    { p: [-183.6, 1332.5, -182.5, 1331.1, -172.4, 1331, -171.1, 1332.3, -172.2, 1333.9, -182.5, 1334], top: 'bark' },
    // The north end of the east double row.
    { p: [-164.3, 1332.5, -163.1, 1331.1, -154.2, 1331, -152.9, 1332.3, -154, 1333.9, -163.1, 1334], top: 'bark' },
    // The south end of the west double row.
    { p: [-183.1, 1408.9, -182, 1407.8, -172.2, 1407.7, -171, 1408.9, -172.1, 1409.9, -181.9, 1409.8], top: 'bark' },
    // The south end of the east double row.
    { p: [-163.6, 1408.9, -162.5, 1407.8, -153.9, 1407.7, -152.6, 1408.9, -153.7, 1409.8, -162.5, 1409.8], top: 'bark' },
    // The walk through the west double row.
    { p: [-183.1, 1377.8, -169.5, 1377.7, -169.5, 1383.2, -183.1, 1383.4], top: 'concrete' },
    // The walk through the east double row.
    { p: [-163.9, 1377.7, -151.4, 1377.5, -151.4, 1383.2, -163.9, 1383.2], top: 'concrete' },
    // The walk through the drop-off strip.
    { p: [-145.5, 1377.7, -136.6, 1377.7, -136.6, 1383.2, -145.5, 1383.2], top: 'concrete' },
    // The strip by the drop-off lane.
    { p: [-145.5, 1331.4, -141.1, 1332.8, -138, 1336.9, -137.5, 1366.1, -139.7, 1366.3, -140.1, 1336.5, -145.5, 1336.2], top: 'bark' },
    // The curb walk north of the crossing.
    { p: [-139.8, 1366.5, -138, 1366.5, -138, 1377.2, -139.8, 1377.2], top: 'concrete' },
    // The curb walk south of the crossing.
    { p: [-139.8, 1383.6, -137.9, 1383.6, -138, 1401.6, -140.1, 1402], top: 'concrete' },
    // The paved band south of the lane, west part.
    { p: [-168.6, 1417.7, -161.6, 1417.7, -161.5, 1423.1, -168.6, 1423.1], top: 'concrete' },
    // The paved band south of the lane, middle part.
    { p: [-156.1, 1417.7, -143.2, 1417.7, -142.9, 1423.1, -156, 1423.1], top: 'concrete' },
    // The paved band south of the lane, by the building.
    { p: [-137.7, 1417.7, -130.4, 1416.9, -130.4, 1423.1, -137.4, 1423], top: 'concrete' },
    // The bed at the south end of the drop-off strip.
    { p: [-145.4, 1403.1, -140.1, 1402.4, -138, 1402, -138.6, 1405, -141.1, 1407.8, -144.6, 1409.6, -145.4, 1408.5], top: 'bark' },
  ],
};
