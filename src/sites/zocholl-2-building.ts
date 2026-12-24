import type { SiteFix } from '../siteFixes';

/** SEL's Zocholl 2 Building on Northeast Schweitzer Drive: the walks round it, the raised terraces and the plaza at its front doors, the patio and yard at its south end, and the upper entrance's crossing on the east side, traced by eye over the aerial photos. The beds by the tables are in `north-hill-lots.ts`. */
export const site: SiteFix = {
  name: 'Zocholl 2 Building',
  bare: true,
  paved: [
    // The front walk, and the patio and yard at the south end.
    { p: [856.2, -1755.2, 885.3, -1678, 917.6, -1690, 925, -1673.6, 914.8, -1669.7, 909.9, -1682.3, 884.9, -1672.6, 869.1, -1714, 853.8, -1754.2], m: 'c', yard: true },
    // Where cars turn by the patio.
    { p: [884.9, -1672.6, 909.9, -1682.3, 914.8, -1669.7, 887.9, -1660, 887.9, -1664.7], yard: true },
    // The strip between the north wall and the spaces.
    { p: [852.9, -1757, 888.3, -1769.7, 895.5, -1772.5, 896.4, -1770.2, 856.2, -1755.2, 853.8, -1754.2], yard: true },
    // The walk down from the street to the front.
    { p: [844.5, -1770.3, 849.9, -1756.7, 852.7, -1756.4, 852.5, -1754.8, 848.7, -1755.3, 843.1, -1769.7], m: 'c', yard: true },
    // The curving walk down to the upper entrance.
    { p: [896.7, -1787.8, 902.2, -1769, 908.2, -1753.3, 911.5, -1745.3, 911.5, -1741, 912.2, -1736, 910.4, -1735.8, 909.7, -1740.8, 909.7, -1744.9, 906.6, -1752.7, 900.4, -1768.4, 894.9, -1787.2], m: 'c', yard: true },
    // The one on from it to the street below.
    { p: [915.3, -1727.7, 922.4, -1718.4, 928.9, -1701.9, 936, -1685.2, 939.5, -1677.6, 937.9, -1668.3, 936.1, -1668.7, 937.7, -1677.4, 934.4, -1684.4, 927.3, -1701.3, 920.8, -1717.6, 913.9, -1726.7], m: 'c', yard: true },
    // The crossing to the upper entrance.
    { p: [914.1, -1739.1, 925.2, -1742.6, 930.9, -1728.7, 919.9, -1725.1], m: 'c', yard: true },
    // The east drive, north of the crossing.
    { p: [906.2, -1789, 914.9, -1771.6, 925.2, -1742.6, 914.1, -1739.1, 913.4, -1747, 904.5, -1771.6, 896.7, -1789.9], yard: true },
    // The east drive, south of it.
    { p: [930.9, -1728.7, 947.8, -1687.7, 940.7, -1681.4, 935.9, -1690.9, 924.1, -1720.1, 919.9, -1725.1], yard: true },
  ],
  islands: [
    // The raised terrace north of the front doors.
    { p: [856.4, -1728.9, 862.2, -1731, 868, -1716.5, 861.3, -1714.3], top: 'concrete' },
    // The raised terrace south of them.
    { p: [865.2, -1706.2, 872, -1708.5, 877, -1695.2, 870.4, -1692.8], top: 'concrete' },
    // The plaza with the tables, at the footbridge's end.
    { p: [850, -1710.4, 855, -1712, 857.1, -1706, 852, -1704.7], top: 'concrete' },
    // The bed north of the upper entrance.
    { p: [905, -1748.5, 909, -1746, 909.6, -1741, 908.9, -1738.5], top: 'bark' },
    // The bed south of it.
    { p: [917.2, -1717.2, 920.4, -1717.4, 923.4, -1709.5, 920.2, -1709.2], top: 'bark' },
    // The bed beside the yard.
    { p: [919.3, -1689.5, 925.3, -1691.8, 927, -1684, 922, -1682], top: 'bark' },
    // The bed by the way in from the street below.
    { p: [888.5, -1658, 898, -1661.5, 897, -1655.5, 890, -1653.5], top: 'bark' },
  ],
};
