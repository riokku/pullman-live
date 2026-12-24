import type { SiteFix } from '../siteFixes';

/**
 * Global Scholars Hall: the broad pavement along Cougar Way with its planted beds, the walk up its east
 * side, the courtyard's paving, the drive, walk and beds along its north side, and the parking lot beyond.
 * Traced over the aerial photo; the north side and the pale lamp posts are from photos by BNBuilders and WSU Housing. The
 * courtyard's steps, benches and beds are part of the model.
 */
export const site: SiteFix = {
  name: 'Global Scholars Hall',
  campus: {
    walks: [
      // From the hall's front to the curb, and up its east side.
      { m: 'concrete', turn: -3, p: [1001.4, -273, 1010.9, -272.4, 1043.6, -270.8, 1055, -271.9, 1062.7, -273.3, 1077, -274.8, 1073.4, -297.8, 1069.4, -305.4, 1072.7, -304.3, 1080, -303.4, 1084.5, -304.9, 1089.5, -308.6, 1091.6, -306.6, 1086.4, -302.6, 1083.4, -296, 1084, -291, 1085.4, -283, 1090, -277.4, 1092, -276.4, 1092, -270.2, 1077.8, -266, 1064.5, -263.5, 1050, -262, 1035.3, -261.7, 1001.4, -263.6] },
      // Under the overhang, between the columns and the timber steps.
      { m: 'concrete', turn: -3, p: [1043.6, -270.8, 1055, -271.9, 1062.7, -273.3, 1077, -274.8, 1073.4, -297.8, 1069.4, -305.4, 1056, -290, 1044, -280] },
      // The courtyard.
      { m: 'paver', turn: 2, p: [1018.4, -306.8, 1042, -306.5, 1058.4, -295.4, 1053.7, -287.4, 1056.2, -285.6, 1056.2, -283.6, 1046.8, -281.9, 1015.2, -283.4, 1015.6, -290, 1016.2, -293.4] },
      // The north side's walk, with the way to its door, and the broad walk over the drive.
      { m: 'concrete', turn: 0, p: [1007.6, -326.6, 1007.6, -324.4, 1018.4, -324.2, 1018.6, -320.6, 1021.6, -320.6, 1021.8, -324.2, 1043.6, -323.6, 1046.6, -321.4, 1048.2, -322.8, 1044.4, -326.2] },
      { m: 'concrete', turn: 20, p: [1021.8, -333.2, 1026.3, -334.6, 1027.2, -339.4, 1032.8, -333.4, 1036.7, -331.2, 1039.7, -331.2, 1047.1, -337.4, 1048.4, -336.1, 1049.6, -325.4, 1046, -326.4, 1038.6, -329.6, 1033.3, -331.4] },
    ],
    poles: [1082.7, -291.5, 1044.2, -326.9, 1016.1, -326.9],
    trees: { turn: -10, p: [1068.4, -266.7, 1082.9, -270.9] },
  },
  bare: true,
  paved: [
    // The drive in front of the north side.
    { yard: true, p: [1004.6, -326.6, 1044.2, -326.4, 1038.4, -329.6, 1033.2, -331.4, 1021.6, -333.2, 1017, -333, 1006, -328] },
    // The lot north of the hall: two rows of spaces along its lane, and a round end to turn in.
    { p: [994.8, -382.4, 989.4, -381.5, 986.1, -378.8, 984.9, -375, 985.7, -370.6, 988.3, -367.1, 991.8, -364.8, 995.9, -358.6, 1000.8, -347.7, 1004.1, -341.2, 1006.8, -337.6, 1011.7, -334.6, 1011.2, -330.4, 1017, -333, 1021.6, -333.2, 1024.8, -336.3, 1021, -347.7, 1012.3, -367.4, 1008.5, -373.9, 1005.2, -373.4, 1003, -376.1, 1000.8, -379.9] },
  ],
  aisles: [{ p: [1003.6, -364.2, 1015.3, -337.7], w: 7.8 }],
  curbs: [
    // Both sides of that lot, and round its end.
    [1011.7, -334.6, 1006.8, -337.6, 1004.1, -341.2, 1000.8, -347.7, 995.9, -358.6, 991.8, -364.8, 988.3, -367.1, 985.7, -370.6, 984.9, -375, 986.1, -378.8, 989.4, -381.5, 994.8, -382.4, 1000.8, -379.9, 1003, -376.1, 1005.2, -373.4, 1008.5, -373.9, 1012.3, -367.4, 1021, -347.7, 1024.8, -336.3],
  ],
  islands: [
    // The planted corner where the lot meets the drive.
    { top: 'bark', p: [1004.6, -334.6, 1006, -336.8, 1010.6, -334, 1010.4, -331.4, 1005.4, -330.4] },
    // The beds under the north side's windows, either side of its door.
    { top: 'bark', p: [1022.2, -320.6, 1041.8, -320.6, 1043, -323.4, 1022.4, -324] },
    { top: 'bark', p: [1008.6, -321.4, 1018, -320.8, 1018, -324, 1008.2, -324.2] },
    // The long planter by the walk up the east side.
    { top: 'bark', p: [1087, -300.3, 1088.6, -299.2, 1084.4, -291.6, 1083.5, -294] },
    // Two long beds along the front, and three short ones by the curb.
    { top: 'bark', p: [1005.6, -269.6, 1031.6, -268.8, 1031.4, -266.9, 1005.6, -267.7] },
    { top: 'bark', p: [1034.5, -268.4, 1044.5, -267.9, 1053.6, -268.8, 1059.5, -269.9, 1059.8, -268.2, 1053.6, -267, 1044.5, -265.9, 1033.8, -266.5] },
    { top: 'bark', p: [1006, -265.6, 1017.2, -265, 1017.2, -263.8, 1006, -264.4] },
    { top: 'bark', p: [1018.4, -265, 1032.6, -264.4, 1032.6, -263.2, 1018.4, -263.8] },
    { top: 'bark', p: [1033.8, -264.2, 1045, -264, 1045, -262.9, 1033.8, -262.9] },
  ],
};
