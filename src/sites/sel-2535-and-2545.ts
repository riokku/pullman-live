import type { SiteFix } from '../siteFixes';

/** SEL 2535 and SEL 2545, the matching pair on Northeast Hopkins Court: the walks to their doors and porches, the paving by the loading doors, the planted strips. Traced by eye over an aerial photo and checked against the Port of Whitman's 2025 photos. The beds in their lot are in `twin-offices-lot.ts`. */
export const site: SiteFix = {
  name: 'SEL 2535 and 2545',
  bare: true,
  paved: [
    // The walk along 2535's south side.
    { p: [1213.5, -2394.3, 1263.1, -2392.8, 1263.1, -2391.1, 1213.5, -2392.7], m: 'c', yard: true },
    // The one aslant beside the west lot.
    { p: [1208.6, -2392.9, 1219.7, -2410.7, 1221.4, -2410, 1210.4, -2392.7], m: 'c', yard: true },
    // Between the two.
    { p: [1220.6, -2408.7, 1221.8, -2409.3, 1221.8, -2394, 1220.6, -2394], m: 'c', yard: true },
    // The paving by 2535's loading door.
    { p: [1216, -2422.4, 1222.6, -2422.4, 1222.6, -2416.4, 1215, -2416.4], yard: true },
    // The step along its west doors.
    { p: [1222.6, -2424, 1225.4, -2424, 1224.9, -2409, 1222.4, -2409], m: 'c', yard: true },
    // The ground under 2535's porch.
    { p: [1252.4, -2398.1, 1261.3, -2397.8, 1261.5, -2400, 1263.1, -2400, 1263.1, -2392.8, 1255.2, -2392.9, 1252.4, -2396.8], m: 'c', yard: true },
    // The landings at its east doors.
    { p: [1262.4, -2420, 1264.8, -2420, 1264.6, -2408, 1261.8, -2408], m: 'c', yard: true },
    // The walk between the buildings.
    { p: [1263.1, -2391.1, 1263.1, -2392.8, 1264.7, -2430.6, 1266.2, -2430.6, 1264.8, -2391.1], m: 'c', yard: true },
    // On to the street.
    { p: [1263.1, -2370.3, 1264.4, -2370.3, 1264.4, -2360.6, 1263.1, -2360.6], m: 'c', yard: true },
    // The walk along 2545's south side.
    { p: [1286, -2391, 1333.9, -2389.4, 1333.9, -2387.7, 1286, -2389.2], m: 'c', yard: true },
    // Up its east side.
    { p: [1332.6, -2417.6, 1334.4, -2417.6, 1333.9, -2389.4, 1332.2, -2389.4], m: 'c', yard: true },
    // The landings at its east doors.
    { p: [1330.5, -2418.6, 1332.6, -2418.6, 1332.4, -2404.6, 1329.9, -2404.6], m: 'c', yard: true },
    // Up its west side.
    { p: [1286.9, -2414.4, 1288.7, -2414.4, 1287.9, -2391, 1286.1, -2391], m: 'c', yard: true },
    // The ground under 2545's porch.
    { p: [1287.9, -2391, 1288.1, -2398.2, 1292.2, -2398.2, 1292.2, -2396.4, 1300.4, -2396.1, 1297, -2390.7], m: 'c', yard: true },
    // The paving by its loading doors.
    { p: [1287.3, -2427.4, 1293.6, -2427.4, 1293.1, -2414.4, 1286.9, -2414.4], yard: true },
    // The generator's pad.
    { p: [1278.3, -2434.6, 1282, -2434.6, 1282, -2441, 1284.4, -2441, 1284.4, -2434.6, 1285.4, -2434.6, 1285.4, -2431, 1278.3, -2431], m: 'c', yard: true },
  ],
  islands: [
    // The lawn by the west lot.
    { p: [1215.2, -2413.2, 1216.4, -2415.4, 1222, -2415.6, 1222, -2410.4, 1220, -2411.2] },
    // The strip under 2535's south windows.
    { p: [1226.6, -2398.9, 1233.2, -2398.7, 1233.6, -2397.3, 1251.4, -2396.7, 1251.2, -2395.3, 1226.6, -2396.1], top: 'bark' },
    // The strip along 2545's west wall.
    { p: [1289, -2413.8, 1292.8, -2413.8, 1292.1, -2398.6, 1288.5, -2398.6], top: 'bark' },
    // The bed beside its porch.
    { p: [1288.2, -2393.9, 1291, -2391.7, 1288.2, -2391.5], top: 'bark' },
    // The strip under 2545's south windows.
    { p: [1301.8, -2393.7, 1319, -2393, 1319.2, -2394.3, 1327, -2394, 1327, -2392.6, 1301.6, -2392.2], top: 'bark' },
  ],
  // The dark conifers behind the buildings, still green in the winter photo.
  evergreens: [[1211, -2441], [1213, -2433], [1208, -2417], [1268, -2436], [1304, -2436], [1312, -2431], [1335, -2428], [1340, -2422], [1340, -2410], [1341, -2371]],
  campus: {
    // The leafy trees along the street and at the corners of the lot, as the 2025 photos show them.
    trees: { p: [1198, -2371, 1209, -2370, 1217, -2371, 1227.6, -2371.6, 1202, -2389, 1192, -2400, 1210.4, -2390, 1223.8, -2394.8, 1270, -2372, 1282, -2372, 1271, -2390, 1318, -2366, 1329, -2366], turn: 0 },
    // The bushes under the windows.
    shrubs: [1222.4, -2404.2, 1223, -2401.4, 1228, -2397.2, 1230.2, -2397.1, 1232.4, -2397, 1235, -2396.1, 1237.6, -2395.8, 1240.1, -2396.1, 1242.7, -2395.8, 1245.3, -2396.1, 1247.8, -2395.8, 1250.4, -2396, 1291.1, -2412.4, 1290.2, -2410, 1291, -2407.5, 1290, -2405.1, 1290.8, -2402.6, 1289.9, -2400.2, 1289, -2392.4, 1303.4, -2393.1, 1305.9, -2392.8, 1308.4, -2393.1, 1310.9, -2392.8, 1313.4, -2393.1, 1315.9, -2392.8, 1318.4, -2393, 1321, -2393.4, 1323.5, -2393.3, 1326, -2393.2],
  },
};
