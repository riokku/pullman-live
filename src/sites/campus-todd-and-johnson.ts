import type { SiteFix } from '../siteFixes';

/**
 * The walks on Todd Hall's south side and round Johnson Tower's foot. Traced over the aerial photo: the
 * curved walk round Todd's south lawn, the small terrace between the two, and the winding walk past the tower.
 */
export const site: SiteFix = {
  name: 'Todd Hall and Johnson Tower',
  campus: {
    walks: [
      // Round the south lawn.
      { m: 'concrete', turn: 3, p: [998, 143.1, 1001.8, 146, 1007.9, 145.4, 1013.3, 144.9, 1018.6, 145, 1020.4, 147.4, 1021.7, 151.5, 1021.6, 171.6, 1019.8, 171.4, 1020, 163.7, 1020.4, 157, 1019.8, 152, 1017.6, 148.6, 1013.3, 147.4, 1007.9, 148.3, 1004.9, 149.9, 1001.6, 150.6, 998, 146.6] },
      // The terrace by Todd's east door, and the walk south from it.
      { m: 'concrete', turn: 3, p: [1048.9, 139.8, 1055.6, 140, 1057.4, 142.6, 1057.8, 149.2, 1059, 153.8, 1062.9, 157.6, 1069, 161, 1073.4, 164.1, 1075.9, 169, 1076.2, 173.6, 1073.2, 173.4, 1072.8, 170.2, 1069.8, 164.5, 1066.7, 161.8, 1060.6, 157.6, 1057.2, 153.8, 1056.2, 149.2, 1055.8, 147, 1051.8, 146.8, 1051.4, 168, 1048.2, 168, 1048.6, 146] },
      // The narrow walk round the bed at the tower's south foot.
      { m: 'concrete', turn: 100, p: [1077.8, 152.4, 1079.2, 152.4, 1078.7, 158, 1074.9, 165.6, 1073.6, 164.2, 1077.3, 157.6] },
    ],
    bins: [1055, 145.8],
    benches: [{ x: 1050, z: 141, turn: 3 }],
    shrubs: [1003.4, 144.2, 1006, 144.1, 1008.6, 144, 1011.2, 143.9, 1013.8, 143.8, 1016.4, 143.9],
  },
  islands: [
    // The hedge between Todd Hall and the curved walk.
    { top: 'bark', p: [1002, 142.6, 1018.8, 143.4, 1018.6, 145, 1013.3, 144.9, 1007.9, 145.4, 1002, 145.9] },
    // At the tower's south foot.
    { top: 'bark', p: [1061.4, 152.4, 1077.6, 153, 1077.2, 157.6, 1073.4, 164, 1069, 160.9, 1063.2, 157.4] },
  ],
};
