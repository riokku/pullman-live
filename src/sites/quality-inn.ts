import type { SiteFix } from '../siteFixes';

/** The Quality Inn on Bishop Boulevard: the paved ground on its north side, from the canopy round to the lots by the pool, the walks along both long sides, and the planted corner by the sign. */
export const site: SiteFix = {
  name: 'Quality Inn Paradise Creek',
  paved: [
    // The drive under the canopy and the lots behind, one paved ground with the building to the north.
    { p: [988, 1136.5, 988, 1142.5, 992.1, 1142.5, 995.2, 1142.9, 1004.5, 1146.6, 1006.6, 1147.9, 1015.9, 1149.3, 1031.6, 1147.9, 1083.6, 1143, 1091.3, 1138.6, 1091.5, 1124.1, 1089.1, 1122.9, 1078.9, 1117.1, 1069.1, 1116.3, 1061.9, 1111.2, 1056.2, 1115.3, 1050, 1109.1, 1045.9, 1102.4, 1041.2, 1099.8, 1031.4, 1104.5, 1033.5, 1132.4, 1032.4, 1133.9, 1008.7, 1133.9, 1007.1, 1131.8, 1007.6, 1117.4, 1009.2, 1116.9, 1008.7, 1103.2, 999.4, 1090, 998.3, 1090, 1001.4, 1121, 1003.5, 1136] },
    // The south sidewalk, against the building.
    { p: [1009.2, 1169.6, 1008.7, 1167.7, 1026.7, 1166.7, 1086.2, 1161.1, 1100.6, 1160.1, 1101.5, 1162.3, 1087.2, 1163.6, 1086.2, 1162.5, 1027.3, 1168.2], m: 'c' },
    // The strip beside Bleasner Drive.
    { p: [1001.9, 1175.4, 1009.2, 1172.7, 1112, 1164.9, 1112, 1167, 1054.1, 1171.6, 1008.7, 1175.6] },
  ],
  islands: [
    // The walk along the lobby and the long front.
    { p: [1005.1, 1151.5, 1008.1, 1149.8, 1016.1, 1149.1, 1018.1, 1148.9, 1033.6, 1147.1, 1034, 1147.4, 1099.3, 1141.5, 1099.4, 1143.5, 1005.1, 1152], top: 'concrete' },
    // The floor of the recess at the lobby doors.
    { p: [1013, 1149.6, 1023, 1148.5, 1023.5, 1153, 1013.5, 1154.1], top: 'concrete' },
    // The bed at the corner, by the sign.
    { p: [994.2, 1142.5, 995.7, 1143.2, 1004.5, 1147, 1005, 1151, 1003.5, 1147.9, 994.4, 1151, 993.8, 1149.4], top: 'bark' },
  ],
};
