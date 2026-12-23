import type { SiteFix } from '../siteFixes';

/** The lot beside the long green-roofed building on the south side: a grassy strip down each of its two double rows. */
export const site: SiteFix = {
  name: 'Green-roofed building lot',
  islands: [
    // The west strip.
    { p: [426.9, 1859.7, 430, 1859.9, 429.3, 1866.9, 424.7, 1891.9, 421, 1890.8, 424.4, 1873.8] },
    // The east strip.
    { p: [449.6, 1864, 454, 1864.1, 452.9, 1872.4, 448.2, 1895.8, 443.6, 1895, 446.7, 1876.6] },
    // The south end of the east strip.
    { p: [437.6, 1894.3, 439, 1893.3, 443.2, 1895, 448.5, 1896.2, 452.2, 1896.1, 453.1, 1897.3, 451.5, 1897.7, 443.2, 1896.4, 438.3, 1895.2] },
  ],
};
