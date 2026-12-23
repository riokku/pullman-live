import type { SiteFix } from '../siteFixes';

/**
 * Global Scholars Hall: the broad pavement along Cougar Way with its planted beds, the walk up its east
 * side, and the courtyard with its stepped lawn. Traced over the aerial photo; the pale lamp post by its
 * east corner is from a photo by WSU News.
 */
export const site: SiteFix = {
  name: 'Global Scholars Hall',
  campus: {
    walks: [
      // From the hall's front to the curb, and up its east side.
      { m: 'concrete', turn: -3, p: [1001.4, -273, 1010.9, -272.4, 1043.6, -270.8, 1055, -271.9, 1062.7, -273.3, 1077, -274.8, 1073.4, -297.8, 1069.4, -305.4, 1072.7, -304.3, 1080, -303.4, 1084.5, -304.9, 1089.5, -308.6, 1091.6, -306.6, 1086.4, -302.6, 1083.4, -296, 1084, -291, 1085.4, -283, 1090, -277.4, 1092, -276.4, 1092, -270.2, 1077.8, -266, 1064.5, -263.5, 1050, -262, 1035.3, -261.7, 1001.4, -263.6] },
      // The courtyard.
      { m: 'concrete', turn: 2, p: [1018.4, -306.8, 1042, -306.5, 1058.4, -295.4, 1053.7, -287.4, 1056.2, -285.6, 1056.2, -283.6, 1046.8, -281.9, 1015.2, -283.4, 1015.6, -290, 1016.2, -293.4] },
      { m: 'gravel', over: 1, p: [1032, -303, 1041, -304.6, 1046.4, -300.2, 1045.5, -297.5, 1039, -295, 1031.4, -294.8] },
    ],
    // The low walls that step the courtyard's lawn.
    seatWalls: [1021, 1023.5, 1026, 1028.5, 1031].map((x) => ({ h: 0.4, w: 0.35, p: [x + 0.6, -304, x - 0.4, -295.6] })),
    poles: [1081.8, -283.4],
    trees: { turn: -10, p: [1068.4, -266.7, 1082.9, -270.9, 1036.8, -298.4, 1041.8, -299.2] },
  },
  islands: [
    // The stepped lawn.
    { p: [1016.6, -297.4, 1020, -305.4, 1031.8, -304.1, 1031.4, -294.7, 1026.4, -294.7] },
    // Two long beds along the front, and three short ones by the curb.
    { top: 'bark', p: [1005.6, -269.6, 1031.6, -268.8, 1031.4, -266.9, 1005.6, -267.7] },
    { top: 'bark', p: [1034.5, -268.4, 1044.5, -267.9, 1053.6, -268.8, 1059.5, -269.9, 1059.8, -268.2, 1053.6, -267, 1044.5, -265.9, 1033.8, -266.5] },
    { top: 'bark', p: [1006, -265.6, 1017.2, -265, 1017.2, -263.8, 1006, -264.4] },
    { top: 'bark', p: [1018.4, -265, 1032.6, -264.4, 1032.6, -263.2, 1018.4, -263.8] },
    { top: 'bark', p: [1033.8, -264.2, 1045, -264, 1045, -262.9, 1033.8, -262.9] },
  ],
};
