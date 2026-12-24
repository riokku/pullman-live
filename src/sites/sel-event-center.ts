import type { SiteFix } from '../siteFixes';

/** SEL's Event Center on Northeast Schweitzer Drive: the walks along its front and north side, the terrace with its tables, and the beds beside them, traced by eye over the aerial photos. */
export const site: SiteFix = {
  name: 'SEL Event Center',
  bare: true,
  paved: [
    // The walk along the front, out to the drive, and the one to the south.
    { p: [721.4, -1828.9, 727.1, -1831, 730, -1830.4, 730, -1826.8, 732.9, -1817.2, 739.6, -1799.5, 741.9, -1800.3, 746.3, -1788.6, 761.8, -1794.5, 760, -1799.2, 772.2, -1803.8, 773.6, -1804.6, 775.7, -1800.4, 776, -1797.2, 744.6, -1786.4, 750.9, -1766.5, 748.3, -1766, 743.3, -1782.2, 739.4, -1781, 739.4, -1791.3, 735.6, -1801.8, 728, -1821.2, 725, -1825], m: 'c', yard: true },
    // The walk past the north side to the crossing.
    { p: [731.8, -1847.5, 734.3, -1848.4, 737.9, -1842.3, 740, -1835.5, 740.6, -1833.7, 728.3, -1831.3, 727.1, -1832.2, 737.3, -1835.8, 736.1, -1840.6], m: 'c', yard: true },
    // The drive, out to its curb by the front doors.
    { p: [720.8, -1827.8, 724.8, -1825, 728, -1821.2, 735.6, -1801.8, 739.4, -1791.3, 739.4, -1781, 737.9, -1776.6, 735.5, -1777, 723.5, -1808.5, 715.8, -1829.2], yard: true },
  ],
  islands: [
    // The bed under the south wing.
    { p: [741.7, -1798.8, 742.4, -1799.4, 745.6, -1789.5, 743.8, -1788, 742.3, -1791.3], top: 'bark' },
    // The planted corner of the terrace.
    { p: [774, -1803.9, 779.4, -1805.6, 780.7, -1803.9, 780, -1800.3, 777.9, -1797.4, 776.1, -1797.9, 776.1, -1800.6], top: 'bark' },
    // The walk by the accessible spaces.
    { p: [738.2, -1842.3, 751.1, -1847.7, 752.8, -1847.5, 753.8, -1845.1, 753.1, -1843.9, 746.3, -1842.7, 741.5, -1841.2], top: 'concrete' },
  ],
};
