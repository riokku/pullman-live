import type { SiteFix } from '../siteFixes';

/** The lot on the east edge of the research park: two bark strips with wide ends, and a walk that crosses through a bed in the middle of each. */
export const site: SiteFix = {
  name: 'Research park, east lot',
  islands: [
    // The north end of the west strip.
    { p: [933.1, -1786.4, 933.3, -1786.8, 943.5, -1791.1, 944.7, -1791.1, 944.6, -1789.7, 933.6, -1785, 933.4, -1785.6], top: 'bark' },
    // The north half of the west strip.
    { p: [937.9, -1786.3, 939.9, -1787.3, 954.1, -1751.2, 952.1, -1750.4], top: 'bark' },
    // The middle bed of the west strip, north of the walk.
    { p: [947.5, -1746.9, 947.9, -1747.7, 959, -1752.1, 960.4, -1751.7, 961, -1749.3, 948.4, -1744.5], top: 'bark' },
    // The walk through the west strip.
    { p: [948.5, -1744.1, 961.1, -1748.9, 961.8, -1747.2, 949.2, -1742.4], top: 'concrete' },
    // The middle bed of the west strip, south of the walk.
    { p: [949.3, -1742, 961.9, -1746.8, 962.2, -1746.2, 961.5, -1745.1, 950.5, -1740.1, 949.8, -1740.8], top: 'bark' },
    // The south half of the west strip.
    { p: [955.4, -1741.7, 957.5, -1742.5, 970.5, -1707.4, 968.5, -1706.6], top: 'bark' },
    // The south end of the west strip.
    { p: [963.6, -1703.5, 964.7, -1704.5, 975.2, -1708.6, 976.5, -1708.1, 976.5, -1707, 965.6, -1702.6, 964, -1702.7], top: 'bark' },
    // The north end of the east strip.
    { p: [952, -1793.9, 952.6, -1794.6, 963.3, -1798.1, 964.5, -1798.4, 964.2, -1797.2, 953.1, -1792.5, 952.4, -1792.9], top: 'bark' },
    // The north half of the east strip.
    { p: [957.5, -1793.9, 959.4, -1794.7, 973.4, -1758.5, 971.5, -1757.7], top: 'bark' },
    // The middle bed of the east strip, north of the walk.
    { p: [967.1, -1754.8, 967.3, -1755.5, 978.5, -1759.8, 979.7, -1759.3, 980.3, -1757.5, 967.9, -1752.6], top: 'bark' },
    // The walk through the east strip.
    { p: [968.1, -1752.2, 980.4, -1757.1, 981.1, -1755.2, 968.8, -1750.4], top: 'concrete' },
    // The middle bed of the east strip, south of the walk.
    { p: [968.9, -1750, 981.2, -1754.8, 981.6, -1753.8, 981, -1752.7, 969.9, -1747.7, 969.5, -1748.5], top: 'bark' },
    // The south half of the east strip.
    { p: [975.1, -1749.4, 977, -1750.4, 990.4, -1714.9, 988.4, -1714.1], top: 'bark' },
    // The south end of the east strip.
    { p: [984, -1711.1, 984.5, -1711.9, 994.9, -1716.1, 996.3, -1715.6, 996.3, -1714.5, 985.4, -1710.1, 984.3, -1710.4], top: 'bark' },
    // The bed by the building, north of the walk.
    { p: [935.2, -1742.5, 939.1, -1744.5, 940.5, -1743.9, 941.2, -1742.1, 936.1, -1739.9], top: 'bark' },
    // The walk from the building.
    { p: [936.2, -1739.5, 941.3, -1741.7, 942, -1739.9, 937, -1737.8], top: 'concrete' },
    // The bed by the building, south of the walk.
    { p: [937.1, -1737.4, 942.1, -1739.5, 942.6, -1738.3, 941.7, -1737.1, 938, -1735.7], top: 'bark' },
  ],
};
