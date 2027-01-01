import type { Park } from '../parks';

/** The Riverview Apartments' walks and the play yard beside the office, traced over the aerial view (decision 0344). */
export const park: Park = {
  name: 'Riverview Apartments walks and play yard',
  walks: [
    // Along the north building's front and back.
    { p: [848.8, 2274.5, 850.5, 2287, 853, 2300, 855.8, 2313, 856.2, 2321, 854.5, 2328, 842.5, 2340], w: 1.8, s: 'c' },
    { p: [872, 2274, 875, 2290, 878, 2303], w: 1.6, s: 'c' },
    // Along the fronts of the two south buildings, and round the east end.
    { p: [820.5, 2375.5, 825, 2380.3, 834.5, 2386.6, 847, 2392.4, 860, 2395, 877, 2395.6, 892, 2395.2, 906, 2392.8], w: 1.8, s: 'c' },
    { p: [907.5, 2397, 913, 2392.5, 915, 2382, 912, 2373.5, 906, 2369.6, 898, 2369.6], w: 1.8, s: 'c' },
    { p: [847, 2392.4, 853, 2380, 854, 2371], w: 1.6, s: 'c' },
  ],
  playgrounds: [{ at: [821.5, 2319.5], fresh: true, p: [816.5, 2316.8, 826.5, 2316.5, 827.5, 2322.5, 819.5, 2326.5], pieces: [{ kind: 'tower', x: 821.5, z: 2320.5, heading: 1.3 }] }],
  // The low wall that holds back the hill behind the office.
  walls: [{ p: [808.5, 2292.3, 811.5, 2310, 815.5, 2332], h: 0.9, w: 0.35 }],
};
