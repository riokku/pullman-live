import type { BedPlant } from '../lotBeds';
import type { Park, Spot } from '../parks';

/** Where the tan reeds run down the wet middle of the park: two winding lines, a clump every few steps on alternate sides. */
const DRAWS: { line: Spot[]; wide: number }[] = [
  { line: [[-1547, 1052], [-1552, 1070], [-1561, 1096], [-1566, 1118], [-1571, 1140], [-1569, 1158]], wide: 4.5 },
  { line: [[-1534, 1082], [-1537, 1100], [-1540, 1124]], wide: 2 },
];

function reeds({ line, wide }: (typeof DRAWS)[number]): BedPlant[] {
  return line.slice(1).flatMap(([x1, z1], i) => {
    const [x0, z0] = line[i], length = Math.hypot(x1 - x0, z1 - z0), n = Math.round(length * wide * 1.5);
    return Array.from({ length: n }, (_, k) => {
      const t = (k + 0.5) / n, off = (((k * 0.618) % 1) * 2 - 1) * wide;
      return { x: x0 + (x1 - x0) * t - ((z1 - z0) / length) * off, z: z0 + (z1 - z0) * t + ((x1 - x0) / length) * off, height: 1 + ((k * 7) % 5) * 0.12, radius: 0.5 + ((k * 3) % 4) * 0.08 };
    });
  });
}

/** Itani Park: the open pavilion with white posts and a green roof, its table, grill and wood-chip walk, and the reeds down its marshy middle. Traced from aerial photos; the pavilion is after the city's parks plan. */
export const park: Park = {
  name: 'Itani Park',
  without: { buildings: [[-1542, 1180.5]] },
  bushless: [[-1541, 1050, -1552, 1048, -1569, 1096, -1577, 1140, -1575, 1160, -1564, 1160, -1562, 1138, -1556, 1112, -1547, 1072]],
  under: [{ p: [-1545.2, 1177.4, -1539, 1176.6, -1538, 1183, -1544.4, 1184], s: 'gravel' }],
  grasses: DRAWS.flatMap(reeds),
  things: [
    { kind: 'postShelter', x: -1542.2, z: 1180.5, heading: 0.16, len: 5, wide: 4.6 },
    { kind: 'bench', x: -1547.4, z: 1177.4, heading: -0.6 },
  ],
};
