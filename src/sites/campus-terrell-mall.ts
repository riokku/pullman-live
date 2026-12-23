import type { SiteFix } from '../siteFixes';

/** The mall's west half runs a little south of east: this many degrees, so many metres for each metre along. */
const TURN = 3.7, SLOPE = 0.0645;
/** A spot on the west half, by how far east it is and how far south of the pale strip's middle. */
const beside = (x: number, south: number): [number, number] => [x, +(35 + SLOPE * (x - 945) + south).toFixed(1)];
const row = (from: number, count: number, every: number, south: number) => Array.from({ length: count }, (_, i) => beside(+(from + i * every).toFixed(1), south)).flat();

/**
 * Glenn Terrell Friendship Mall, from the foot of Library Road to the art museum, with the plazas by the
 * libraries, the Compton Union Building and Todd Hall, and Troy Mall's north end. Traced over the
 * aerial photo; the materials, lamps, benches and steps are from photos in WSU's 2025 design
 * guidelines and its book on campus buildings, and from Wikimedia Commons.
 */
export const site: SiteFix = {
  name: 'Glenn Terrell Friendship Mall',
  campus: {
    walks: [
      // The mall's west half: mauve-grey pavers from the libraries' beds to College Hall's brick.
      { m: 'paver', turn: TURN, p: [911, 23.6, 921, 24, 934.4, 24.9, 956.8, 25.4, 962.5, 24.5, 998.7, 26, 1003, 27, 1012, 27.6, 1018, 29.2, 1026, 31.2, 1035, 31.9, 1044, 31.1, 1051, 29.2, 1055.5, 28.6, 1057, 33, 1055, 40, 1060, 50.5, 1051, 50.5, 1047, 53.5, 1040, 54, 1036, 47, 1030, 43, 1024, 42, 1018, 43.5, 1014.5, 47, 1008, 44.8, 939, 40.3, 938.5, 43, 933, 44.6, 921, 44, 916, 42.4, 911, 36] },
      // Red brick along College Hall, up to its beds and doors.
      { m: 'brick', turn: TURN, p: [939, 40.3, 1008, 44.8, 1014.5, 47, 1013.8, 50.5, 1008.8, 51.6, 1004, 52.2, 990.8, 51.4, 990.6, 52.8, 961.9, 50.9, 962, 48.8, 946, 47.9, 943.5, 46, 938.5, 43] },
      // Concrete in front of Terrell Library, curving out into the mall.
      { m: 'concrete', turn: TURN, p: [1000.5, 16.5, 1005.4, 16.5, 1006, 14, 1055.6, 14.5, 1055.5, 28.6, 1051, 29.2, 1044, 31.1, 1035, 31.9, 1026, 31.2, 1018, 29.2, 1012, 27.6, 1003, 27, 998.7, 26, 1001, 21.5] },
      // Beside Holland Library.
      { m: 'concrete', turn: 90, p: [957.2, -3, 961.9, -3, 962.8, 16, 962.5, 24.5, 956.8, 25.4] },
      // The half-round plaza at Todd Hall's door, laid in rings.
      { m: 'sett', at: [1025.6, 53], p: [1014.5, 47, 1018, 43.5, 1024, 42, 1030, 43, 1036, 47, 1040, 54, 1048, 70.8, 1013.2, 68.9, 1013.8, 50.5] },
      { m: 'slab', over: 1, turn: 0, p: [1019.4, 49.6, 1020.6, 47.4, 1022.8, 46, 1025.6, 45.4, 1028.4, 46, 1030.6, 47.4, 1031.9, 49.6, 1030.4, 50.2, 1029.4, 48.6, 1027.7, 47.5, 1025.6, 47.1, 1023.5, 47.5, 1021.8, 48.6, 1020.9, 50.2] },
      // The pale stone strip down the middle, a dark line along it, and its forked end.
      { m: 'slab', over: 1, turn: TURN, p: [...beside(939, -1.9), ...beside(1003.5, -1.9), ...beside(1003.5, 1.9), ...beside(939, 1.9)] },
      { m: 'slab', over: 1, turn: -30, p: [1003.5, 36.9, 1007.2, 34.8, 1008.4, 36.6, 1003.5, 39] },
      { m: 'slab', over: 1, turn: 37, p: [1003.5, 38.6, 1008.4, 41.3, 1007.2, 43, 1003.5, 40.7] },
      { m: 'sett', over: 1, at: [1003.5, 38.8], p: [1003.6, 38.8, 1008.4, 36.6, 1010.6, 38, 1010.6, 40, 1008.4, 41.3] },
      { m: 'band', over: 2, turn: TURN, p: [...beside(939, -0.22), ...beside(1003.5, -0.22), ...beside(1003.5, 0.22), ...beside(939, 0.22)] },
      // Six-sided pavers round the Compton Union Building's west doors and along its front.
      { m: 'hex', p: [1055.6, 14.5, 1077.8, 15, 1077.8, 23.6, 1128.4, 27.2, 1128.4, 43.4, 1119, 43.2, 1070, 41.6, 1066, 51, 1060, 50.5, 1055, 40, 1057, 33, 1055.5, 28.6] },
      { m: 'concrete', over: 1, turn: 90, p: [1063.8, 14.5, 1070, 14.5, 1070, 25.5, 1063.8, 25.5] },
      // The buff concrete terrace in front of Wilson-Short Hall, up to its doors.
      { m: 'concrete', turn: 2, p: [1070, 41.6, 1119, 43.2, 1128.4, 43.4, 1130.5, 57.9, 1120.7, 58.3, 1120.5, 61.6, 1094.4, 59.8, 1094.6, 56.3, 1081, 55.3, 1078.6, 55, 1078, 49, 1066, 51] },
      // The broad concrete plaza between the Compton Union Building and the art museum, and Troy Mall south from it.
      { m: 'concrete', turn: 2, p: [1128.4, 27.2, 1152.4, 28.9, 1152.5, 24.3, 1176.3, 25.6, 1182.5, 25.8, 1182.5, 9, 1187, 9, 1187, 34.4, 1191.6, 34.4, 1191.6, 49.2, 1203.5, 47.5, 1206.5, 50.5, 1204, 56.8, 1174.4, 61.8, 1175, 66.2, 1156.4, 69.2, 1154.6, 63, 1152.6, 55, 1150, 51, 1149.6, 60, 1150, 88.6, 1141, 89.6, 1139.5, 100, 1138, 123.5, 1128.5, 122.5, 1129.5, 108, 1130.4, 92.5, 1132.9, 59, 1130.5, 57.9, 1128.4, 43.4] },
      { m: 'asphalt', over: 1, p: [1136.3, 64, 1141.4, 64, 1139.6, 91, 1134.4, 91] },
      // Bands of darker pavers across it.
      ...([[1137.4, 31, 56], [1152.2, 30, 51], [1161.2, 29, 68], [1170.4, 35, 66], [1175.4, 35, 61], [1180.9, 35, 60.4], [1186.6, 35, 59.4]] as const).map(([x, from, to]) => {
        const lean = 0.08 * (to - from);
        return { m: 'band' as const, over: 1 as const, turn: 94.6, p: [x, from, x + 0.9, from, x + 0.9 - lean, to, x - lean, to] };
      }),
      // The curving walk down between Todd and Wilson-Short halls.
      { m: 'concrete', turn: 65, p: [1051, 50.5, 1066, 51, 1067.4, 54, 1066.8, 64, 1068.4, 73, 1070.8, 80, 1073.2, 90, 1076.8, 98, 1076.8, 109, 1073.6, 109, 1070.2, 101, 1069.4, 92, 1067.8, 84, 1064.8, 76, 1062.4, 69, 1060.4, 62, 1057, 56] },
    ],
    // Broad steps up from the mall to the Compton Union Building's doors, a stone wall between them.
    flights: [
      { p: [1063.4, 33.2, 1063.4, 28], w: 12.6, rails: true },
      { p: [1078, 33.8, 1078, 28.6], w: 13, rails: true },
    ],
    seatWalls: [
      // Dark split-stone walls along the front of the building.
      { m: 'stone', h: 0.75, w: 0.8, p: [1070.7, 25, 1070.6, 33.4] },
      ...[1085.4, 1092.4, 1099.6, 1106.9, 1114, 1121.2].map((x, i) => ({ m: 'stone' as const, h: 0.5, w: 0.7, p: [x, 28.4 + i * 0.4, x - 0.4, 33.4 + i * 0.4] })),
      // The libraries' beds, held by low concrete walls.
      { h: 0.6, p: [934.4, 13, 934.4, 24.9, 956.8, 25.3] },
      { h: 0.45, p: [962.8, 17, 962.6, 24.3, 998.7, 25.9, 1000.9, 21.5] },
      // Either side of Todd Hall's plaza.
      { h: 0.55, p: [1036.3, 47.3, 1047.6, 70.4] },
      { h: 0.8, w: 0.35, p: [1013.9, 50.5, 1013.4, 58] },
      // By the walk past the plaza's lawn.
      { h: 0.45, p: [1069.2, 66.5, 1072, 68.5] },
    ],
    bannered: { turn: TURN, p: [...row(940.5, 6, 11.5, -4.2), ...row(940.5, 6, 11.5, 4.2), 1070, 35.2, 1084.5, 35.8, 1099, 36.3, 1113.5, 36.9, 1127.6, 38.4, 1069, 45.4, 1083.8, 46.2, 1098.5, 47, 1112.5, 47.4, 1125.5, 45.8] },
    lamps: [1012.4, 39, 1016.5, 25.5, 1047.5, 24.6, 1057.5, 63, 1148.6, 72],
    benches: [
      ...Array.from({ length: 6 }, (_, i) => [-3.6, 3.6].map((south) => { const [x, z] = beside(943 + i * 11.5, south); return { x, z, turn: TURN }; })).flat(),
      ...[1088.6, 1103, 1117.4].map((x) => ({ x, z: 45.8, turn: 2 })),
      { x: 1026.6, z: 28.4, turn: 6 }, { x: 1036, z: 28.8, turn: -2 },
    ],
    bins: [...beside(953.6, -5.2), ...beside(988, 5.2), 1072.4, 36, 1116, 38, 1055, 27, 1149, 48],
    boulders: [{ x: 1055.4, z: 32.4, size: 2.5, turn: 60 }, { x: 1053.4, z: 31, size: 1.9, turn: 20 }],
    trees: { turn: TURN, p: [...row(946.3, 5, 11.5, -5), ...row(957.8, 4, 11.5, 5), 1077.4, 36.2, 1092, 37, 1106.4, 37.8, 1120.6, 38.4, 1078.6, 43.8, 1094, 44.4, 1105.4, 45, 1118.6, 45.4, 1046, 48.4, 1061, 47.8, 1064.6, 40.6, 1044, 40.4] },
  },
  islands: [
    // The bed along Holland Library's front.
    { top: 'bark', p: [963.2, 17.2, 1000.2, 18.8, 1000.4, 21.4, 998.4, 25.5, 963, 24] },
    // College Hall's beds, either side of its doors.
    { top: 'bark', p: [946.2, 45.3, 961, 46.2, 961, 48.4, 946.4, 47.6] },
    { top: 'bark', p: [963, 46.4, 971.8, 47, 971.8, 51.2, 962.6, 50.6] },
    { top: 'bark', p: [981.2, 47.5, 989.6, 48, 989.6, 52.3, 981.2, 51.8] },
    { top: 'bark', p: [992, 48.2, 1003.4, 48.9, 1003.6, 51.8, 991.8, 51] },
    // Wilson-Short Hall's.
    { top: 'bark', p: [1082, 50.2, 1093.8, 50.9, 1094, 55.9, 1081.8, 55] },
    { top: 'bark', p: [1095.4, 51, 1103.4, 51.5, 1103.4, 60, 1095, 59.4] },
    { top: 'bark', p: [1109, 51.8, 1119.6, 52.4, 1119.8, 61.2, 1109, 60.4] },
    { top: 'bark', p: [1121.4, 52.5, 1129, 52.9, 1129.6, 57.8, 1121.4, 58] },
    // Round the Compton Union Building's east end and the plaza's far side.
    { top: 'bark', p: [1138.4, 28.3, 1151.6, 29.2, 1151.5, 31.6, 1138.2, 30.7] },
    { top: 'bark', p: [1154.4, 24.8, 1160.4, 25.1, 1160.2, 30.2, 1154.2, 29.8] },
    { top: 'bark', p: [1171.4, 26, 1182, 26.4, 1182, 34.1, 1171.6, 33.6] },
    { top: 'bark', p: [1187.3, 28, 1207, 28, 1207, 32, 1191.4, 34.2, 1187.3, 34.2] },
  ],
};
