import type { SiteFix } from '../siteFixes';

/** WSECU on Brelsford Drive: the lot round the building, with curbs along its edges where it meets the grass. */
export const site: SiteFix = {
  name: 'WSECU',
  paved: [
    { p: [-194.6, 1780.25, -154, 1784.75, -144, 1791.25, -145.9, 1805, -150.25, 1822.5, -154, 1840, -155.5, 1851.25, -207.75, 1850, -206.5, 1840, -200.9, 1800] },
  ],
  curbs: [
    [-194.6, 1780.25, -154, 1784.75],
    [-155.5, 1851.25, -207.75, 1850, -206.5, 1840, -200.9, 1800, -194.6, 1780.25],
  ],
};
