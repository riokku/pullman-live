import type { Park } from '../parks';

/** The planted squares let into the walk in front of Village Centre Cinemas, where the survey caught their shrubs, and the tall bushes in the round bed. */
export const park: Park = {
  name: 'Village Centre Cinemas planting',
  over: ([[994.3, 2045.2], [1014.2, 2062.4], [1018.8, 2066.2]] as const)
    .map(([x, z]) => ({ p: [x - 1.9, z - 0.2, x + 0.2, z - 2.1, x + 1.9, z + 0.2, x - 0.2, z + 2.1], s: 'bark' as const })),
  shrubs: [...[[1010, 2041.4, 1.2, 2.2], [1010.6, 2043, 1.3, 2.6], [1011.9, 2045.6, 1.3, 2.5], [1013.6, 2046.4, 1.3, 2.7], [1012.6, 2043.9, 1.1, 1.7], [1014.4, 2044.4, 1, 1.2]].map(([x, z, r, h], k) => ({ x, z, r, h, c: ['#4f8a3c', '#477d38', '#5b9244'][k % 3] })), ...[[994.6, 2045.4], [1013.6, 2061.8], [1015, 2063], [1018.8, 2066.2]].map(([x, z], k) => ({ x, z, r: 0.9, h: 1.2 + (k % 2) * 0.4, c: k % 2 ? '#4f7a3e' : '#5f8a42' }))],
};
