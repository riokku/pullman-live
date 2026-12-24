import type { SiteFix } from '../siteFixes';

/**
 * Troy Mall's south half, from Wilson-Short Hall down between Johnson Tower and the Smith Center to the
 * top of the drive by Troy Hall, with the walks that meet it. Traced over the aerial photo, with the
 * Smith Center's doors, terrace and beds checked against photos on Wikimedia Commons taken from Webster Hall.
 */
export const site: SiteFix = {
  name: 'Troy Mall',
  campus: {
    walks: [
      // The mall itself, opening out where the drives meet it.
      { m: 'concrete', turn: 3, p: [1128.5, 122.5, 1138, 123.5, 1137.6, 136, 1137.4, 140.6, 1136.2, 155.8, 1137.4, 161, 1141.6, 168.5, 1142.2, 171.9, 1137.4, 175.7, 1133.6, 176.2, 1131, 184, 1129.8, 184, 1127, 179.5, 1122.1, 176.4, 1117, 175.9, 1117, 169.2, 1120.5, 168.6, 1126.2, 159.5, 1126.9, 153, 1126.9, 135.6, 1128.6, 135.4] },
      // The panel of small pavers in front of the Smith Center's doors.
      { m: 'paver', over: 1, turn: 3, p: [1129, 124.4, 1137.7, 124.8, 1137.3, 136, 1128.8, 135.6] },
      // The Smith Center's forecourt, the walk along its west side and the terrace on its south.
      { m: 'concrete', turn: 3, p: [1138, 123.9, 1145.6, 124.4, 1158.8, 125.6, 1157.9, 140.8, 1148, 140.4, 1148.4, 154, 1150.4, 164.5, 1160.4, 165.2, 1160.4, 167.7, 1170.6, 168.4, 1171.1, 165.2, 1181, 165.9, 1181, 170.2, 1168.4, 169.6, 1168.4, 175.6, 1153.8, 175.2, 1153.8, 168.9, 1149.6, 168.2, 1146.2, 165.6, 1142.9, 168.4, 1141.6, 168.5, 1143.3, 162.4, 1142.2, 160.4, 1142.8, 153.5, 1140.8, 148, 1139.6, 142, 1139.8, 136.2, 1137.6, 136] },
      { m: 'concrete', turn: 3, p: [1137.2, 160, 1142.1, 160, 1143.3, 162.4, 1137.6, 161.3] },
      // Between Wilson-Short Hall and Johnson Tower, over from the walk past Todd Hall, with a spur up to Wilson-Short.
      { m: 'concrete', turn: 3, p: [1076.8, 99.2, 1084.6, 98.8, 1091, 99, 1102, 99.4, 1110.4, 100.8, 1115.6, 100.6, 1116, 92.8, 1119.2, 93, 1119.2, 100.2, 1129.9, 101.4, 1129.6, 106, 1120.5, 104.9, 1112, 104.2, 1100, 106.2, 1086, 105.4, 1076.8, 104.4] },
      { m: 'concrete', turn: 94, p: [1109.2, 104.7, 1112, 104.3, 1111.5, 121.6, 1108.6, 121.4] },
      // Red brick in front of Wilson-Short Hall's south doors.
      { m: 'brick', turn: 3, p: [1101.8, 92.8, 1110.2, 92.8, 1110.3, 100.7, 1103.6, 99.5] },
      // To Johnson Tower's east door.
      { m: 'concrete', turn: 3, p: [1117, 132, 1128.7, 132.4, 1128.6, 135.4, 1117, 135] },
    ],
    seatWalls: [
      // Round the Smith Center's terrace, and at the top of the drive.
      { h: 0.5, p: [1153.8, 170.4, 1153.8, 175.4, 1168.4, 175.8, 1168.4, 170.8] },
      { h: 0.45, p: [1141.8, 169.2, 1145.6, 166.6, 1149.4, 169.6] },
    ],
    poles: [1128.2, 125.8],
    benches: [{ x: 1125.4, z: 132.9, turn: 3 }, { x: 1144.6, z: 135, turn: 3 }],
    bins: [1127.8, 137],
    shrubs: [1138.4, 144, 1138.2, 147, 1138.6, 150, 1139.8, 153, 1140.2, 156, 1139.4, 158.6, 1141, 114.4, 1142.8, 117.4, 1141.2, 120.4],
  },
  islands: [
    // The round bed in the Smith Center's forecourt.
    { top: 'bark', p: [1144.4, 130.3, 1145.2, 128.4, 1147.2, 127.6, 1149.4, 128.2, 1150.4, 130.3, 1149.4, 132.4, 1147.2, 133, 1145.2, 132.3] },
    // Along its west side.
    { top: 'bark', p: [1137.5, 137, 1139.7, 137, 1139.6, 141, 1137.4, 141] },
    { top: 'bark', p: [1137.3, 142.2, 1139.6, 142.2, 1140.8, 148, 1142.7, 153.5, 1142.1, 160, 1137.2, 160, 1136.3, 155.8] },
    { top: 'bark', p: [1137.5, 161.2, 1143.4, 162.4, 1141.6, 168.4] },
    { top: 'bark', p: [1138.6, 113.2, 1144.6, 113.4, 1144.4, 123.6, 1138, 123.2] },
    // Under the trees across from it.
    { top: 'bark', p: [1112.8, 112, 1116, 107.4, 1128.8, 107.6, 1128.4, 121.8, 1112.2, 121.4] },
    // Either side of the spur up to Wilson-Short Hall.
    { top: 'bark', p: [1119.4, 93.6, 1129.4, 94, 1129, 100.8, 1119.4, 99.9] },
  ],
};
