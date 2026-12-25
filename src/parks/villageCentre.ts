import type { Park } from '../parks';

/** The planted squares let into the walk in front of Village Centre Cinemas, where the survey caught their shrubs, and the tall bushes in the round bed. */
export const park: Park = {
  name: 'Village Centre Cinemas planting',
  over: ([[994.3, 2045.2], [1014.2, 2062.4], [1018.8, 2066.2]] as const)
    .map(([x, z]) => ({ p: [x - 1.9, z - 0.2, x + 0.2, z - 2.1, x + 1.9, z + 0.2, x - 0.2, z + 2.1], s: 'bark' as const })),
  shrubs: [{ x: 1010.6, z: 2042.2, r: 1.9, h: 2.9, c: '#4f8a3c' }, { x: 1013, z: 2046, r: 2.1, h: 3.5, c: '#477d38' }, { x: 1013.4, z: 2042.6, r: 1.2, h: 1.1, c: '#6d9a4a' }, ...[[994.6, 2045.4], [1013.6, 2061.8], [1015, 2063], [1018.8, 2066.2]].map(([x, z], k) => ({ x, z, r: 0.9, h: 1.2 + (k % 2) * 0.4, c: k % 2 ? '#4f7a3e' : '#5f8a42' }))],
};
