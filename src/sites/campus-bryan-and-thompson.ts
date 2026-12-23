import type { SiteFix } from '../siteFixes';

/** The middle of Library Road Mall runs a little west of south: its x at each z. */
const roadX = (z: number) => +(928.9 - 0.052 * (z + 35)).toFixed(1);
const bandAcross = (z0: number, z1: number, half = 4.7) => [roadX(z0) - half, z0, roadX(z0) + half, z0 + 0.3, roadX(z1) + half, z1 + 0.3, roadX(z1) - half, z1];

/**
 * The walks round Bryan Hall (with the clock tower) and Thompson Hall, and Library Road Mall
 * between Bryan and Holland halls. Traced over the aerial photo; the grey pavers with their pale
 * concrete bands, the doors' beds and the boulders are from WSU's 2025 design guidelines and
 * Wikimedia Commons.
 */
export const site: SiteFix = {
  name: 'Bryan Hall and Thompson Hall',
  campus: {
    walks: [
      // Library Road Mall, down to Terrell Mall, with its bands of concrete.
      { m: 'cobble', turn: 3, p: [roadX(-75) - 4.6, -75, roadX(-75) + 4.6, -75, roadX(-35) + 4.6, -35, roadX(24.3) + 4.6, 24.3, roadX(24.3) - 4.6, 24.1, roadX(-35) - 4.6, -35] },
      ...[[-75, -72.4], [-60.1, -57.5], [-35.2, -32.8], [-6.1, -3.4]].map(([a, b]) => ({ m: 'concrete' as const, over: 1 as const, turn: 2, p: bandAcross(a, b) })),
      { m: 'concrete', over: 1, turn: 2, p: [920.8, 21.9, 934.6, 22.4, 934.6, 24.5, 920.8, 24] },
      // Over to Holland Library.
      { m: 'concrete', turn: 2, p: [932.2, -5.7, 961.4, -4.6, 961.2, -0.1, 931.4, -0.9] },
      // Bryan Hall's east door and the paved corner at its south-east one.
      { m: 'concrete', turn: 2, p: [917.4, -40.8, 924.9, -40.4, 924.7, -36.3, 917.2, -36.7] },
      { m: 'concrete', turn: 2, p: [906.4, -17, 914, -16.6, 914, -15.8, 923.8, -15.4, 923, -3.4, 905, -4.4, 904.6, -9.4, 906.2, -9.4] },
      // Along its south and west sides.
      { m: 'concrete', turn: 2, p: [905, -4.4, 905, -6.8, 884, -7.6, 884, -5.4] },
      { m: 'concrete', turn: 93, p: [879.6, -57, 885, -56.8, 884.8, -50.6, 881.8, -50.4, 880, -20.6, 882.6, -20.4, 881.6, -9, 884, -7.6, 884, -5.4, 879.6, -4, 876.6, -7.4, 877.4, -20, 879, -51] },
      // Where the walks meet at its south-west corner.
      { m: 'concrete', turn: 33, p: [844.4, -10.6, 858, -10.1, 865.4, -13.2, 871, -9.7, 876.6, -7.4, 879.6, -4, 883, 1.4, 890, 8.6, 899.6, 12.6, 908.6, 21.8, 910.9, 23.4, 910.9, 37, 906.6, 36.8, 906.2, 30.2, 895, 29.8, 895, 26.6, 904, 26.4, 895, 17.2, 880.7, 7.9, 880.4, 14, 875.8, 14, 876, 4, 874.8, -1, 870.6, -5.6, 863.4, -7.2, 844.4, -7.4] },
      // Thompson Hall: the pavement on Veterans Mall, the red brick by its north corner...
      { m: 'concrete', turn: 94, p: [798.4, -72, 800, -72, 798, -46, 796.6, -20, 796, -0.6, 795.6, 13, 791, 13, 790.6, 9.6, 782, 9.2, 767.4, 6.4, 764.8, 1.4, 766.4, 0, 772.4, 2.6, 789.4, 3.6, 791.2, -1.2, 791.6, -10, 793.8, -20, 794.6, -44, 796.4, -62] },
      { m: 'brick', turn: 45, p: [784.4, -56.6, 790.8, -63, 790.2, -69.4, 797.2, -70, 796.4, -62, 794.6, -43.4, 790.2, -48.4] },
      // ...and the walk along its west front.
      { m: 'concrete', turn: 93, p: [757.6, -26.6, 758, -37, 759.4, -42.4, 750.4, -38.6, 749.2, -41, 760.4, -46, 762, -43, 761.2, -26, 760.8, -7.4, 758, -7.2, 757.6, -24.2, 735, -25, 735, -27.4] },
    ],
    seatWalls: [
      { h: 0.45, p: [930.3, 16.4, 930, 21.8] },
      { h: 0.45, p: [911.2, 24.6, 911.2, 36] },
    ],
    poles: [924.6, -42, 924.4, -9.6, 936.4, -62, 931.8, 14],
    lamps: [762.4, -9, 756.8, -29.4, 882.8, -3.2, 875.4, -14],
    bins: [910, -14.4, 792.4, 6.4],
    boulders: [
      { x: 751, z: -29.4, size: 1.6, turn: 70 }, { x: 750.4, z: -31.4, size: 1.2, turn: 20 }, { x: 750.2, z: -33.2, size: 1.8, turn: 100 },
      { x: 750.8, z: -35.2, size: 1.3, turn: 130 }, { x: 752, z: -36.6, size: 1.7, turn: 150 }, { x: 752.4, z: -28, size: 1.1, turn: 40 },
    ],
  },
  islands: [
    // The clipped beds along Library Road Mall, either side of Bryan Hall's door.
    { top: 'bark', p: [918.4, -60.6, 925.6, -60.2, 924.8, -41.2, 918.6, -41.5] },
    { top: 'bark', p: [915.8, -28.4, 918.8, -28.2, 917.4, -35.9, 924.2, -35.6, 923.8, -16.4, 915.2, -16.8] },
    // The hedge and boulders in front of Thompson Hall.
    { top: 'bark', p: [752, -37.4, 757, -39.4, 757, -27.6, 751.8, -27.4, 750, -30, 749.6, -34] },
    // Along the foot of its south wall and its east corner.
    { top: 'bark', p: [769, -0.9, 786.4, 0.2, 786.6, 2.8, 772.6, 1.9, 769, 0.4] },
    { top: 'bark', p: [787.2, -10.4, 791, -10.2, 790.6, -1.4, 787, -1.6] },
  ],
};
