import type { Park } from '../parks';

/** Valley Crest Village's playground and the short walks to its east building's doors, traced over the aerial view (decision 0341). */
export const park: Park = {
  name: 'Valley Crest Village playground and walks',
  walks: [
    { p: [2018.8, -233, 2025.4, -234.2], w: 1.8, s: 'c' },
    { p: [2027.2, -218.2, 2032.8, -218.8], w: 1.8, s: 'c' },
  ],
  playgrounds: [{ at: [1985, -216], fresh: true, p: [1979.2, -220.4, 1990.8, -226.4, 1991.4, -213.2, 1979, -208.4], pieces: [{ kind: 'tower', x: 1985, z: -214, heading: 1.6 }] }],
  walls: [{ p: [1978.2, -220.9, 1991, -227.6], h: 0.5, w: 0.3 }],
};
