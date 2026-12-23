import type { FlatPoints } from '../data';
import { disc, rounded } from '../parkShapes';
import { ballField, racketCourt } from '../parkSports';
import type { Park, Spot } from '../parks';

/** Each pair of tennis courts: the pale slab with its fence, the way the courts run, and their middles. */
const PAIRS: { slab: FlatPoints; way: [number, number]; courts: Spot[] }[] = [
  { slab: [-537.1, -1818.1, -504, -1813.4, -507.1, -1780.4, -540.5, -1785], way: [-0.127, 0.992], courts: [[-530, -1799.7], [-515.7, -1797.6]] },
  { slab: [-516.4, -1778.2, -481.7, -1773.6, -485.5, -1742.7, -520.4, -1747], way: [-0.127, 0.992], courts: [[-496.6, -1758.2], [-511.1, -1760.2]] },
  { slab: [-436.4, -1698.8, -431.4, -1701.8, -404.5, -1694.8, -411.3, -1662.8, -441, -1669], way: [-0.24, 0.971], courts: [[-429.7, -1683.5], [-415.5, -1679.9]] },
];

/**
 * Military Hill Park: Quann Field, with its grass infield, and the all-dirt upper field, their
 * dugouts, backstops and bleachers; the three pairs of blue tennis courts; the play area with its
 * cone of ropes and little train; and the brown shelter. Traced from aerial photos; the ropes and
 * train are after the city's photos. The dugouts, shelter and other play pieces are guessed from above.
 */
export const park: Park = {
  name: 'Military Hill Park',
  without: { buildings: [[-407, -1612]], areas: PAIRS.flatMap((p) => p.courts).map((at) => ({ k: 'pitch' as const, at })) },
  regrassed: [[-520, -1660], [-400, -1740]],
  playgrounds: [{ at: [-340, -1622], pieces: [{ kind: 'rider', x: -341.6, z: -1616, heading: 0.4 }] }],
  fences: [
    ...PAIRS.map(({ slab }) => ({ k: 'chain' as const, p: [...slab, slab[0], slab[1]], h: 3 })),
    // Quann Field: all round, and tall behind home.
    { k: 'chain', p: [-479.6, -1608, -457.5, -1694.3, -461.7, -1699.9, -484.6, -1712.1, -493.6, -1712.9, -501.8, -1710.5, -568.1, -1678.4, -588.6, -1633.7, -500, -1599], h: 2 },
    { k: 'chain', p: [-500, -1599, -487.9, -1594.3, -482.1, -1598, -479.6, -1608], h: 5.5 },
    { k: 'chain', p: [-434.6, -1755.5, -443.6, -1738.5], h: 2.4 }, { k: 'chain', p: [-443.6, -1738.5, -445.6, -1733.4, -442.4, -1727.6, -437.6, -1724.6], h: 4.6 }, { k: 'chain', p: [-437.6, -1724.6, -430, -1719.9, -411.6, -1713.6], h: 2.4 },
  ],
  under: [
    ...PAIRS.map(({ slab }) => ({ p: slab, s: 'courtGrey' as const })),
    { p: [-448.8, -1743.6, -444.8, -1742, -447.4, -1730.6, -452, -1731], s: 'gravel' },
    { p: [-499.6, -1598.2, -491, -1594.8, -492, -1590.4, -499, -1592.4], s: 'concrete' }, { p: [-479, -1606.4, -472, -1603.4, -474, -1597, -481, -1598], s: 'concrete' },
    // The apron along the back of Quann Field's dugout.
    { p: [-520, -1602.6, -499, -1595.4, -499.8, -1591.2, -521, -1599], s: 'chips' },
  ],
  over: [
    // Round the grass infield, in two halves that meet behind second base and at home.
    ...ballField({ home: [-489, -1604.6], second: [-508.1, -1638.3], foul: 100, dirt: [
      [-527, -1616, -526.5, -1623, -524, -1631, -520, -1638, -514, -1643.5, -507, -1647.2, -503.5, -1636.2, -508.5, -1634, -513, -1617, -511, -1612, -492, -1606, -489, -1605, -490, -1600.5, -493.5, -1602, -497, -1605, -511, -1610, -520, -1614],
      [-507, -1647.2, -499, -1649, -491, -1648.5, -484, -1646, -479.5, -1642.5, -478, -1640, -479.5, -1634, -480, -1629, -482.5, -1623.5, -486, -1612, -484.5, -1606, -486, -1601, -490, -1600.5, -489, -1605, -492, -1606, -488, -1608, -483.2, -1627, -486, -1630.5, -503.5, -1636.2],
      disc(-497.8, -1620, 2.7),
    ] }),
    ...ballField({ home: [-438.6, -1732.6], second: [-403.9, -1742.2], foul: 75, dirt: [rounded([-444.1, -1734.3, -440, -1742, -434.5, -1752.5, -428.2, -1757, -420.5, -1758.8, -413.6, -1757.5, -406.4, -1752.9, -401.4, -1745.6, -399.3, -1738.4, -399.5, -1732, -401.8, -1725.6, -406.4, -1719.7, -411.8, -1716.1, -415.5, -1714.9, -421, -1716.5, -430, -1719.3, -437.3, -1724.7, -442.7, -1730.4], 1)] }),
    ...PAIRS.flatMap(({ way, courts }) => courts.flatMap(([x, z]) => racketCourt('tennis', x, z, ...way, 'courtSlate'))),
  ],
  things: [
    { kind: 'dugout', x: -513.3, z: -1602.5, heading: 2.8, len: 10.4, c: '#e6e6e2' }, { kind: 'dugout', x: -474.6, z: -1618.8, heading: -1.83, len: 9.6, c: '#e6e6e2' },
    { kind: 'dugout', x: -441.8, z: -1744.8, heading: 1.1, len: 6.4, c: '#eceae4' }, { kind: 'dugout', x: -434.4, z: -1721.2, heading: 2.7, len: 6.4, c: '#eceae4' },
    { kind: 'bleachers', x: -495.4, z: -1595.6, heading: 2.8, len: 7, h: 5 }, { kind: 'bleachers', x: -479, z: -1601.8, heading: -1.83, len: 7, h: 5 },
    { kind: 'bleachers', x: -446.4, z: -1738.8, heading: 1.1, len: 5.4 }, { kind: 'bleachers', x: -448.8, z: -1732.4, heading: 1.3, len: 4.4 },
    // The little building with the blue roof behind third base.
    { kind: 'gableShed', x: -530.2, z: -1610, heading: -0.3, len: 6.6, wide: 4.2, h: 2.8, rise: 0.7, c: '#3f63b0' },
    ...PAIRS.flatMap(({ way, courts }) => courts.map(([x, z]) => ({ kind: 'courtNet' as const, x, z, len: 12.4, heading: Math.atan2(way[0], way[1]) }))),
    { kind: 'hoop', x: -397.8, z: -1668.4, heading: -2.96 },
    { kind: 'canopy', x: -407, z: -1612.4, heading: 0.42, len: 16, c: '#5f4d40', h: 2.9 },
    ...[[-410, -1614.6], [-404.4, -1610.2], [-405, -1615.6], [-409.4, -1609.6]].map(([x, z]) => ({ kind: 'table' as const, x, z, heading: 0.42 })),
    { kind: 'ropeCone', x: -355.1, z: -1617.1 },
    { kind: 'fort', x: -348.2, z: -1623.2, heading: 0.9, c: '#2f5fa8', c2: '#d9bc3c', c3: '#e8dcae' },
    { kind: 'playTrain', x: -326.8, z: -1615.2, heading: -0.7 },
    { kind: 'spinner', x: -329.6, z: -1632.6, c: '#e0b32e' },
    { kind: 'pipeSwings', x: -326.2, z: -1624.6, heading: -1.12, len: 8, c: '#d9bc3c' },
    { kind: 'bench', x: -336.6, z: -1634.2, heading: 0.5 },
  ],
};
