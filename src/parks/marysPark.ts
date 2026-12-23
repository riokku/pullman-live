import type { FlatPoints } from '../data';
import { disc, rounded } from '../parkShapes';
import { railingsAlong } from '../parkStructures';
import type { Park } from '../parks';

/** The edge of the rubber playground, from its entrance's north side round to the picnic shelter. */
const EDGE: FlatPoints = [1120.2, 1859.2, 1131.5, 1856.5, 1149, 1856.1, 1152.6, 1870.5, 1158.5, 1879, 1158, 1884.9, 1147.2, 1886.2, 1138.5, 1884.6];

/**
 * Mary's Park: the playground for children of all abilities on its tan, blue and green rubber, with
 * the forest and train play sets, the swings under yellow sails, its stone wall and black railings;
 * the ring of chimes; the restroom, paved lot and name board. The board leaves out the logos on the
 * real one. Traced from aerial photos; everything but the restroom is after photos taken there.
 */
export const park: Park = {
  name: "Mary's Park",
  without: { buildings: [[1120, 1903.6]], walks: [[1118.4, 1888.2]], playgrounds: [[1140, 1868], [1168.6, 1876]] },
  paved: [[1097, 1870]],
  under: [
    { p: [1115.6, 1881.8, 1116.9, 1881.2, 1126.2, 1907.2, 1119.4, 1909.8, 1117.2, 1904.6, 1122.6, 1902.8], s: 'concrete' },
    { p: [1115.4, 1872.4, 1121.6, 1870.6, 1123.8, 1875.8, 1125, 1878.8, 1119.4, 1880.2, 1118.6, 1877.4, 1115.6, 1877.8], s: 'concrete' },
    { p: disc(1169.4, 1876.4, 4.2), s: 'sand' }, { p: disc(1169.4, 1876.6, 3), s: 'gravel' },
    { p: rounded([1120.4, 1883.8, 1123, 1883.6, 1125.4, 1890, 1122.8, 1890.6], 1), s: 'chips' },
  ],
  over: [
    { p: [...EDGE, 1135.2, 1876.8, 1125, 1878, 1123.8, 1875.6], s: 'rubberTan' },
    { p: rounded([1122.3, 1866, 1126, 1863.5, 1132, 1862, 1135, 1858.5, 1143, 1858, 1149.2, 1859.5, 1150.6, 1866, 1144, 1867.5, 1138, 1866.8, 1131, 1868.8, 1123.5, 1870]), s: 'rubberBlue' },
    { p: rounded([1134.4, 1875.5, 1140, 1873.5, 1146, 1872, 1152, 1871.8, 1155.5, 1876, 1150, 1880, 1143, 1881.5, 1138, 1880]), s: 'rubberGreen' },
  ],
  walls: [{ p: [1119.6, 1859.4, 1123.3, 1870.6], h: 0.65, w: 0.4, c: '#bdbab2' }],
  things: [
    ...railingsAlong(EDGE),
    { kind: 'forestFort', x: 1137.2, z: 1860.4, heading: 0.05 },
    { kind: 'trainFort', x: 1148.6, z: 1875.6, heading: 1.45 },
    { kind: 'sailSwings', x: 1126.5, z: 1866.2, heading: -1.34, len: 11 },
    { kind: 'chimes', x: 1169.2, z: 1876.4, heading: -0.9 },
    ...[[1166.2, 1879.6], [1171.8, 1880], [1173, 1878.2], [1167, 1872.8], [1171, 1872.6]].map(([x, z], i) => ({ kind: 'boulder' as const, x, z, heading: i, len: 0.8 + (i % 3) * 0.25, c: '#a88a6e' })),
    { kind: 'gableShed', x: 1121.2, z: 1905.4, heading: 0.34, len: 6, wide: 3.6, h: 2.6, rise: 0.8, c: '#2f6f70', c2: '#cfc6b4' },
    { kind: 'parkSign', x: 1122.8, z: 1887, heading: -1.2, len: 1.9, text: ["Mary's Park"], c: '#efe9d6', c2: '#1f6b46' },
    { kind: 'bench', x: 1120.2, z: 1867.4, heading: -1.25 },
  ],
};
