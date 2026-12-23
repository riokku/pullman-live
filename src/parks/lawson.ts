import type { FlatPoints } from '../data';
import { arc, beside, curvedBand, disc, placed } from '../parkShapes';
import type { Park } from '../parks';

/** The reflecting pool's middle, and the way its long side runs. */
const POOL: [number, number, number, number] = [103.2, 1030.4, 0.917, -0.399];
const byPool = (p: FlatPoints) => placed(p, ...POOL);
/** A shape with straight sides and round ends, as the bricks round the pool: how far its straight part reaches either way, and its ends' radius. */
const oval = (straight: number, r: number): FlatPoints => [...arc(straight, 0, r, -0.25, 0.25, 14), ...arc(-straight, 0, r, 0.25, 0.75, 14)];

const ROSES: [number, number] = [49.85, 1015.4];
/** Where the walks cut through the rose beds, in turns from east towards south. */
const GAPS = [0.09, 0.43, 0.605, 0.75];
/** Rose beds in rings, open where the walks come through. */
const roseBeds = ([[6, 8.5], [10, 13]] as const).flatMap(([inner, outer]) => GAPS.map((from, k) => {
  const to = GAPS[k + 1] ?? GAPS[0] + 1, half = 1.4 / outer / (Math.PI * 2);
  return { p: curvedBand(...ROSES, inner, outer, from + half, to - half), plants: ['rose' as const], round: ROSES };
}));

/** The two walks down either side of the lawn, from the car park towards the pool. */
const WEST = [67.9, 987.3, 84.6, 1016.8] as const, EAST = [91.6, 976, 103.7, 1008.4] as const;
/** The line `off` metres to a walk's right. */
const line = (walk: readonly [number, number, number, number], off: number): FlatPoints => beside(...walk, off, off).slice(0, 4);

/** The terrace's curved wall over the lawn. */
const TERRACE_WALL: FlatPoints = [70.8, 989.2, 76.5, 988.6, 81.8, 986.7, 86.5, 983.5, 89.2, 980.4];
/** The half-moon beds at either end of the pool. */
const moon = (side: 1 | -1, r: number): FlatPoints => byPool(arc(side * 6, 0, r, side > 0 ? -0.25 : 0.25, side > 0 ? 0.25 : 0.75, 14));

/**
 * Lawson Gardens: the reflecting pool in its brick oval and the gazebo past it, the round rose
 * garden, the terrace over the lawn, and the perennial beds along the switchback walk. The beds'
 * shapes are from aerial photos, their flowers and colours from visitors' photos.
 */
export const park: Park = {
  name: 'Lawson Gardens',
  // The pool is a formal basin, not a pond; the gazebo is open, not a hut; the restrooms are one low storey.
  without: { buildings: [[112.6, 1049.4], [31, 915]], areas: [{ k: 'water', at: [103.2, 1030.4] }] },
  resurfaced: [
    { at: [26, 1004.5], s: 'a', w: 2.6 }, { at: [127.3, 964.2], s: 'a', w: 1.7 },
    { at: [97.65, 992.2], s: 'a' }, { at: [76.25, 1002], s: 'a' },
    { at: [50.7, 1003], s: 'a' }, { at: [55, 1015.4], s: 'a' }, { at: [39.1, 1021.1], s: 'a' }, { at: [59.7, 1022], s: 'a' },
  ],
  under: [
    // Bark under the trees beside the car park, and the dry bank of grasses west of it.
    { p: [35.6, 966, 52.7, 954.6, 104, 932.7, 111.6, 935.6, 123, 922.3, 121.1, 918.5, 104, 926.1, 69.8, 939.4, 48.9, 952.7, 36.6, 961.2], s: 'bark' },
    { p: [-1.5, 985, 14, 971, 33.7, 952.7, 39.4, 956.5, 28, 971.7, 26, 990.6, 16.6, 988.8, 4, 1000, -4.3, 1007.8, -5.2, 996.4], s: 'chips' },
    { p: disc(...ROSES, 14.4, 40), s: 'bark' },
    { p: disc(...ROSES, 6, 28), s: 'gravel' },
  ],
  over: [
    { p: byPool(oval(5.6, 8.4)), s: 'brick', turn: -0.41 },
    { p: [90.7, 1011.4, 96.6, 1008.9, 100.2, 1021.6, 95.2, 1023.4], s: 'brick', turn: -0.41 },
    { p: [64, 986.8, 78, 980.5, 92.4, 974.4, 93.8, 977.5, 89.2, 980.6, 86.5, 983.6, 81.8, 986.8, 76.5, 988.7, 70.8, 989.3, 66, 990], s: 'concrete', turn: -0.42 },
  ],
  beds: [
    ...roseBeds,
    { p: moon(1, 5.2), plants: ['whiteRed'], round: [108.7, 1028], over: true },
    { p: moon(-1, 5.2), plants: ['whiteRed'], round: [97.7, 1032.8], over: true },
    // Red petunias between the car park and the small lawn.
    { p: [61.5, 977.5, 87, 965, 90, 972, 88.5, 973.4, 86, 970.6, 80, 971.6, 72, 975, 66, 979.6, 63.6, 983], plants: ['annual'], share: 0.8 },
    // The perennial garden either side of the switchback walk.
    { p: [101.7, 972.5, 123.8, 962.2, 128.2, 956.3, 143, 987.9, 113.7, 1001.8], plants: ['susan', 'coneflower', 'sage', 'sedum'], share: 0.5 },
    // Stepped beds between the side walks and the lawn.
    { p: beside(...WEST, -1.2, -2.7), plants: ['sage', 'sedum', 'susan'] },
    { p: beside(...EAST, 1.2, 2.7), plants: ['sedum', 'coneflower', 'sage'] },
    { p: [-1.5, 985, 33.7, 952.7, 28, 971.7, 26, 990.6, 16.6, 988.8, -4.3, 1007.8], plants: ['sage', 'susan', 'sedum'], share: 0.07, soil: false },
  ],
  basins: [{ p: byPool([-4.9, -2.3, -4, -2.3, -4, -3.2, 4, -3.2, 4, -2.3, 4.9, -2.3, 4.9, 2.3, 4, 2.3, 4, 3.2, -4, 3.2, -4, 2.3, -4.9, 2.3]), h: 0.5 }],
  walls: [
    { p: TERRACE_WALL, h: 0.95, w: 0.4, level: true },
    { p: line(WEST, -2.8), h: 0.32, w: 0.3 }, { p: line(EAST, 2.8), h: 0.32, w: 0.3 },
  ],
  hedges: [
    { p: line(WEST, 2), w: 0.9, h: 0.95 }, { p: line(EAST, -2), w: 0.9, h: 0.95 },
    // Low box round the half-moon beds, and a strip each side of the walk to the gazebo.
    { p: moon(1, 5.5), w: 0.5, h: 0.45 }, { p: moon(-1, 5.5), w: 0.5, h: 0.45 },
    { p: line([106.6, 1039.6, 110, 1046.2], -2.2), w: 0.7, h: 0.7 }, { p: line([106.6, 1039.6, 110, 1046.2], 2.2), w: 0.7, h: 0.7 },
  ],
  grasses: Array.from({ length: 26 }, (_, k) => ({ x: 2 + ((k * 37) % 26) * 1.05, z: 986 - ((k * 37) % 26) * 1.12 + ((k * 7) % 5) * 1.5, height: 0.7 + (k % 4) * 0.12, radius: 0.35 }))
    .concat(Array.from({ length: 9 }, (_, k) => ({ x: 65 + k * 2.6, z: 979.4 - k * 1.05, height: 0.85, radius: 0.35 }))),
  things: [
    { kind: 'gazebo', x: 112.6, z: 1049.4, heading: -2.66 },
    { kind: 'lodge', x: 31, z: 915.6, ring: [25.5, 908.8, 36.1, 908.4, 36.6, 922.2, 26, 922.6], h: 2.8, rise: 1.6, c: '#3f7560', c2: '#2f5a45' },
    { kind: 'pavilion', x: 129, z: 939.5, heading: 0.35, len: 5, c: '#3f6f9e' },
    { kind: 'wallSign', x: 116.4, z: 944, heading: -2.67, text: ['LAWSON GARDENS'], len: 4.6 },
    { kind: 'bench', x: 73, z: 983.6, heading: 0.42 }, { kind: 'bench', x: 81.2, z: 980, heading: 0.42 },
    { kind: 'bench', x: 46.2, z: 996.3, heading: 0.2 }, { kind: 'bench', x: 107.6, z: 965.8, heading: 0.42 },
    { kind: 'bench', x: 100.3, z: 1023.2, heading: 0.41 }, { kind: 'bench', x: 101, z: 1040.4, heading: 2.7 },
  ],
};
