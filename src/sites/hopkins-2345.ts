import type { SiteFix } from '../siteFixes';

/** 2345 Northeast Hopkins Court: the walks along its west and south walls, the paving behind it and down its east side, traced over the Port of Whitman's 2025 photo, laid flat on the lidar ground. */
export const site: SiteFix = {
  name: '2345 Hopkins Court',
  bare: true,
  paved: [
    // The way in from the street.
    { p: [738.6, -2201.1, 745.9, -2201.1, 745.9, -2190.4, 738.6, -2190.4], yard: true },
    // The walk to the entrance and along the west wall.
    { p: [745.6, -2249.2, 747.4, -2249.2, 747.4, -2239.2, 749, -2239.2, 749, -2238.6, 746.7, -2238.6, 746.7, -2228.3, 749, -2228.3, 749, -2217.4, 764, -2217.4, 764, -2215.8, 745.4, -2215.8], m: 'c', yard: true },
    // The paving round the containers.
    { p: [755.9, -2249, 755.9, -2262.5, 770, -2262.5, 770, -2249], yard: true },
    // The strip down the east side.
    { p: [768.8, -2249, 768.8, -2197.4, 767.2, -2197.4, 767.2, -2217.4, 768.1, -2217.4, 768.1, -2249], yard: true },
  ],
  islands: [
    // The strip under the row of trees on the west side.
    { p: [731.2, -2262.3, 732.4, -2262.3, 732.1, -2201.2, 731, -2201.2] },
  ],
  aisles: [
    // The rows of spaces down the west side and beside the lawn.
    { p: [741.5, -2261.8, 741.4, -2201.5], w: 7.4 },
  ],
  // The junipers over the bank to the east, and the clump on the lawn by the street.
  campus: { shrubs: [772.3, -2249, 771.3, -2247.2, 772.3, -2245.4, 771.3, -2243.6, 772.3, -2241.9, 771.3, -2240.1, 772.3, -2238.3, 771.3, -2236.5, 772.3, -2234.7, 771.3, -2232.9, 772.3, -2231.1, 771.3, -2229.4, 772.3, -2227.6, 771.3, -2225.8, 772.3, -2224, 771.3, -2222.2, 772.3, -2220.4, 771.3, -2218.6, 772.3, -2216.9, 771.3, -2215.1, 772.3, -2213.3, 771.3, -2211.5, 772.3, -2209.7, 771.3, -2207.9, 772.3, -2206.1, 771.3, -2204.4, 772.3, -2202.6, 771.3, -2200.8, 772.3, -2199, 760.4, -2198.6, 761.9, -2197.4, 763.3, -2198.9, 761.8, -2199.9] },
};
