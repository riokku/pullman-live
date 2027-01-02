import type { SiteFix } from '../siteFixes';

/** The Laurel Apartments on NW Turner Drive: the lot in front with its way out to the street, and the walk across the garden court. */
export const site: SiteFix = {
  name: 'Laurel Apartments',
  paved: [
    { p: [119.5, -1468.5, 124, -1468, 130, -1463, 127, -1459, 131.5, -1451.5, 124, -1444, 109, -1430.5, 103, -1429, 94.5, -1441, 97, -1446] },
    { p: [89.3, -1467.2, 99.3, -1476.2, 98.5, -1477.1, 88.5, -1468.1], m: 'c' },
  ],
  aisles: [{ p: [102, -1437.5, 124, -1457.5], w: 6.6 }],
};
