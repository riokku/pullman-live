import type { SiteFix } from '../siteFixes';

/** Owen Science and Engineering Library: the concrete plaza along its south side, the paving in under its open north side by College Mall, and the narrow bed between its east wall and Waller Way Mall. */
export const site: SiteFix = {
  name: 'Owen Science and Engineering Library',
  bare: true,
  islands: [
    { p: [903, 236, 904.5, 236, 903.7, 251, 902.2, 251], top: 'bark' },
  ],
  campus: {
    walks: [
      { m: 'concrete', turn: 3, p: [863.4, 275.2, 875, 275.8, 875.1, 274.1, 884.1, 274.5, 883.8, 279.7, 896.8, 280.4, 899.8, 280.6, 899.4, 288.5, 862.8, 286.6] },
      { m: 'concrete', turn: 3, p: [871.4, 217.5, 898.4, 218.9, 898.1, 223.3, 895.5, 223.2, 895.3, 228.4, 886.3, 227.9, 886.2, 229.9, 874, 229.3, 874.2, 226.1, 871, 225.9] },
    ],
    lamps: [867, 282.7, 900.8, 221.8],
    bins: [881.8, 280.3],
    benches: [{ x: 877.1, z: 282.2, turn: 3 }, { x: 888.1, z: 282.8, turn: 3 }],
    shrubs: [903.6, 237, 903.5, 240, 903.3, 243.5, 903.1, 247],
  },
};
