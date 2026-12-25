import type { SiteFix } from '../siteFixes';

/** Biotechnology/Life Sciences Building: the grey paver plaza that reaches into the lawn south of it behind curved stone seat walls, the beds along its wall, and the paving under its glass hall. */
export const site: SiteFix = {
  name: 'Biotechnology/Life Sciences Building',
  islands: [
    // Shrubs and grasses along the south wall, either side of the asphalt walk to the door.
    { p: [1415.6, -156.3, 1426.4, -156.3, 1426.4, -153.6, 1424.4, -151.9, 1417, -152, 1415.2, -154], top: 'bark' },
    { p: [1429.8, -156.3, 1457.6, -156.3, 1451.2, -155.2, 1443, -150.8, 1431, -152.4, 1429.8, -153.6], top: 'bark' },
  ],
  campus: {
    walks: [
      { m: 'cobble', turn: 0, p: [1404, -127, 1404, -135.6, 1418.6, -134.9, 1424.5, -133.5, 1427.5, -138, 1431.5, -140.6, 1434.5, -138.6, 1437, -134, 1440, -131.6, 1443.6, -132.2, 1445, -135, 1443.6, -139.4, 1446.5, -141.6, 1450.6, -142, 1453, -138.6, 1455.6, -134.4, 1460.8, -135.6, 1463, -133.6, 1463, -127] },
      { m: 'concrete', turn: 0, p: [1482.2, -203.2, 1497.4, -203.2, 1497.4, -173.6, 1482.2, -173.6] },
      { m: 'concrete', turn: 0, p: [1482.2, -156, 1497.4, -156, 1497.4, -148.4, 1482.2, -148.4] },
    ],
    seatWalls: [
      { m: 'stone', h: 0.5, w: 0.5, p: [1418.8, -135.2, 1424.2, -133.9, 1427.2, -138.4, 1431.5, -141.1, 1434.9, -138.9] },
      { m: 'stone', h: 0.5, w: 0.5, p: [1443.1, -139.6, 1446.3, -142.1, 1450.8, -142.5, 1453.5, -138.8, 1456, -134.9] },
    ],
    // The smooth pebble-shaped seats.
    boulders: [{ x: 1447.4, z: -137.6, size: 1.2, turn: 20 }, { x: 1449.4, z: -136.2, size: 1, turn: 80 }, { x: 1447.8, z: -135.2, size: 1.1, turn: 140 }, { x: 1430.6, z: -135.8, size: 1.2, turn: 50 }],
    lamps: [1438.6, -133.6, 1457, -132, 1424.6, -147.4],
    shrubs: [1417.4, -153.6, 1419.6, -154.6, 1421.8, -153.4, 1424, -154.6, 1431.6, -154.2, 1434, -153.4, 1436.4, -154.6, 1439, -153.2, 1441.6, -154.4, 1444.4, -153.4, 1447, -154.4, 1450, -155.4],
  },
};
