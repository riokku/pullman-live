import type { FlatPoints } from '../data';
import { disc, rounded, strip } from '../parkShapes';
import type { Park } from '../parks';

/** The big lower pond, which the map leaves out: wide at the north round a brushy island, then long and narrow. */
const POND: FlatPoints = [-1163.6, 266.1, -1150.6, 270.8, -1146.2, 278.6, -1147.2, 289, -1153.2, 295.5, -1161, 298.1, -1162.3, 307.2, -1160.5, 317.6, -1161.5, 328, -1159.7, 341, -1161, 354, -1164.9, 360.5, -1172.7, 362.3, -1180.5, 359.2, -1184.4, 352.7, -1185.7, 341, -1192.2, 330.6, -1191.4, 320.2, -1186.5, 311.1, -1185.7, 299.4, -1186.2, 283.8, -1183.1, 274.7, -1175.3, 268.2];
const ISLAND = { x: -1167, z: 280.7 };

/**
 * Sunnyside Park: the lower pond with its island, the stony brook from the upper pond, the picnic
 * shelter with its zigzag roof, the play sets, and the all-dirt ball infield. The shelter and play
 * sets are after photos taken there; the pond, brook and infield are traced from aerial photos.
 */
export const park: Park = {
  name: 'Sunnyside Park',
  // The shelter and the restrooms are built here; the ball field has no grass diamond; one mapped path isn't there.
  without: { buildings: [[-1223.5, 288], [-1183, 218]], areas: [{ k: 'pitch', at: [-1235, 190] }], walks: [[-1255, 235.7]] },
  resurfaced: [{ at: [-1136.2, 293.7], s: 'a' }],
  ponds: [rounded(POND, 1)],
  levelled: [[-1175, 320]],
  playgrounds: [{ at: [-1240, 260], pieces: [{ kind: 'rider', x: -1262, z: 252.6, heading: 0.5 }, { kind: 'rider', x: -1236.5, z: 253, heading: 2 }] }],
  fences: [{ k: 'chain', p: [-1229, 163.6, -1223.6, 163.4, -1217, 169.5, -1214.6, 181], h: 3 }],
  under: [
    { p: rounded([-1248.6, 178.5, -1244.2, 172, -1224.7, 165.8, -1217.7, 172, -1215.6, 191.5, -1226, 200.1, -1236.4, 200.1, -1245.5, 192.8]), s: 'clay' },
    { p: rounded([-1163.8, 234, -1156.4, 233.8, -1157, 245, -1158.4, 255.4, -1165.4, 255.8, -1164.8, 245], 1), s: 'stones' },
    { p: [-1194.8, 208.4, -1186.6, 208.4, -1186.2, 221.5, -1188.3, 227.9], s: 'bark' },
    { p: [-1187, 226.6, -1186.2, 214, -1179.2, 213.8, -1178.6, 221, -1176.6, 224.4, -1181, 226], s: 'concrete' },
    { p: [-1211.7, 268, -1217, 280.6, -1212.4, 281, -1212.4, 296, -1205, 292.6], s: 'bark' },
    { p: disc(-1289.7, 275, 2.6), s: 'chips' },
  ],
  over: [
    { p: [-1227.6, 281.4, -1213, 280.6, -1212.6, 296.8, -1227.6, 295], s: 'concrete' },
    { p: strip(-1146.9, 240.6, -1124.4, 263.4, 2.4), s: 'concrete', turn: 0.79 },
    { p: disc(-1289.7, 275, 0.9, 16), s: 'brick' },
  ],
  walls: [{ p: disc(-1289.7, 275, 2.6), h: 0.14, w: 0.24, c: '#a56e60', closed: true }],
  shrubs: Array.from({ length: 11 }, (_, k) => {
    const a = k * 2.4, out = 0.95 * Math.sqrt(k), size = 1.1 + (k % 3) * 0.3;
    return { x: ISLAND.x + Math.cos(a) * out * 1.3, z: ISLAND.z + Math.sin(a) * out, r: size, h: size * 1.8, c: ['#7d8a48', '#8f8a50', '#6a7d40'][k % 3] };
  }),
  grasses: Array.from({ length: 40 }, (_, k) => {
    // Reeds here and there along the pond's edge.
    const i = ((k * 7) % (POND.length / 2)) * 2, j = (i + 2) % POND.length, t = ((k * 13) % 10) / 10;
    return { x: POND[i] + (POND[j] - POND[i]) * t, z: POND[i + 1] + (POND[j + 1] - POND[i + 1]) * t, height: 0.7 + (k % 4) * 0.15, radius: 0.4 };
  }),
  things: [
    { kind: 'zigzagShelter', x: -1223.6, z: 288, heading: Math.PI / 2, len: 13 },
    ...(['#a83a30', '#d9b23a', '#7a5a3c', '#a83a30'] as const).map((c, k) => ({ kind: 'pipeTable' as const, x: -1222.4 + (k % 2) * 3, z: 283.4 + k * 3, heading: 0.1, c })),
    { kind: 'lodge', x: -1183, z: 218, ring: [-1186.4, 215.3, -1180.6, 214.9, -1179.8, 221, -1185.6, 221.5], h: 2.6, rise: 1.3, c: '#66706a', c2: '#2f5a45' },
    { kind: 'fort', x: -1227.8, z: 265.2, heading: 2.6, c: '#2f5a45', c2: '#8d8f86', c3: '#6d4a9c' },
    { kind: 'archClimber', x: -1251.4, z: 259, heading: 0.5, c: '#e08a2e', c2: '#e3bd3c' },
    { kind: 'discBasket', x: -1289.7, z: 275 },
    { kind: 'islet', ...ISLAND, len: 10 },
    // The little falls where the brook comes into the pond.
    ...[[-1166.8, 264.4], [-1165, 263.6], [-1163.2, 264.6], [-1165.8, 262.6], [-1163.9, 262.4], [-1162, 263.4]].map(([x, z], k) => ({ kind: 'boulder' as const, x, z, len: 1 + (k % 3) * 0.35, heading: k })),
    ...[[-1163.9, 238], [-1156.9, 241.4], [-1164.6, 248.6], [-1157.6, 251.6], [-1160.6, 254]].map(([x, z], k) => ({ kind: 'boulder' as const, x, z, len: 0.7 + (k % 3) * 0.2, heading: k })),
    { kind: 'table', x: -1146.7, z: 302, heading: 1.3 },
    { kind: 'bench', x: -1154.6, z: 322, heading: -Math.PI / 2 }, { kind: 'bench', x: -1196.2, z: 322, heading: Math.PI / 2 }, { kind: 'bench', x: -1188.4, z: 360.5, heading: 2.2 },
  ],
};
