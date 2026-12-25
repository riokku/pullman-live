import type { SiteFix } from '../siteFixes';

/** Whitcom 911's two buildings on Northeast Hopkins Court: the way in from the street and the walks to their doors, traced over the Port of Whitman's 2025 photo, laid flat on the lidar ground. */
export const site: SiteFix = {
  name: 'Whitcom 911',
  bare: true,
  paved: [
    // The way in from the street.
    { p: [693.2, -2197.9, 700.8, -2197.9, 702.2, -2190.6, 695.2, -2188.4], yard: true },
    // The walk round the west and south sides, from the entrance to the lawn.
    { p: [700.8, -2231.4, 700.8, -2226.6, 701.8, -2226.6, 701.8, -2218.2, 700.1, -2216.4, 702.7, -2213.8, 703.6, -2214.7, 708.4, -2214.7, 708.4, -2212.9, 713.5, -2212.9, 713.5, -2216.4, 725.4, -2216.4, 725.4, -2213.2, 715.4, -2212.8, 711.6, -2211.1, 700.2, -2211.1, 698.6, -2213.4, 698.6, -2231.4], m: 'c', yard: true },
    // The paving by the roller doors, and the little yard.
    { p: [707, -2231.4, 707.2, -2243.8, 709.2, -2243.8, 709.2, -2233.1, 714.1, -2233.1, 714.1, -2225.4, 709.5, -2225.4, 701.8, -2225.4, 701.8, -2226.6, 700.8, -2226.6, 700.8, -2231.4], m: 'c', yard: true },
    // The north building's walk.
    { p: [713.8, -2261.6, 713.8, -2259.9, 708.3, -2259.9, 708.3, -2250.4, 706.3, -2250.4, 706.3, -2261.6], m: 'c', yard: true },
    // The way through between them, to the steps behind.
    { p: [732, -2249.8, 732, -2248.2, 707.4, -2248.2, 707.4, -2249.8], m: 'c', yard: true },
  ],
  // The row of spaces along the west side.
  aisles: [{ p: [693.3, -2246, 693.3, -2199.5], w: 8.6 }],
  // The round shrubs by the tower.
  campus: { shrubs: [706.2, -2214, 707.6, -2214.1] },
};
