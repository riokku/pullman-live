import type { SiteFix } from '../siteFixes';

/** Plant Biosciences Building: the paved terrace under its raised west end, the walk along its south side, and the street and yard beyond the grass that the map leaves out. The benches and planters on the terrace are part of the model. */
export const site: SiteFix = {
  name: 'Plant Biosciences Building',
  paved: [
    // The street with its slanted parking, and the yard east of Johnson Hall.
    { p: [1467, -120.4, 1556, -120.4, 1565.6, -116.4, 1565.6, -110.4, 1557, -108.8, 1557, -102.4, 1538.6, -102.4, 1538.6, -76, 1513.4, -76, 1513.4, -113, 1467, -113] },
  ],
  bare: true,
  curbs: [[1467, -120.4, 1556, -120.4]],
  campus: {
    walks: [
      { m: 'cobble', turn: 0, p: [1463.2, -139.2, 1476.4, -139.2, 1476.4, -127, 1463.2, -127] },
      { m: 'concrete', turn: 0, p: [1466.6, -124.7, 1564.6, -124.7, 1564.6, -122.9, 1466.6, -122.9] },
    ],
    lamps: [1476.4, -121.7, 1494, -121.7, 1512, -121.7, 1530, -121.7],
  },
};
