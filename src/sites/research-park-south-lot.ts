import type { SiteFix } from '../siteFixes';

/** The research park lot south of the roundabout: bark strips with a grassy bed at each end, and a crossing through three of them. */
export const site: SiteFix = {
  name: 'Research park, south lot',
  islands: [
    // The bed in the north-west corner.
    { p: [642.4, -1866.5, 646.2, -1867.8, 648.4, -1863, 646.8, -1862, 644.4, -1862], top: 'bark' },
    // The north end of the short west strip.
    { p: [648.4, -1848.8, 648.7, -1852.1, 651.5, -1855.2, 659.3, -1858.5, 660.6, -1857.6, 660.5, -1855.9, 654, -1853.3, 654.3, -1850.2, 649.8, -1848.1] },
    // The short west strip.
    { p: [654.5, -1849.6, 656.8, -1852.1, 663.8, -1832.5, 660.2, -1832.4], top: 'bark' },
    // The south end of the short west strip.
    { p: [654.8, -1831.9, 657.2, -1833, 659.5, -1832, 664.1, -1832, 669, -1833.4, 670.4, -1832.3, 669.5, -1830.7, 661.3, -1828.2, 657.2, -1829.2] },
    // The north end of the short east strip.
    { p: [667, -1861, 667.9, -1862, 679.4, -1865.9, 681.1, -1865.2, 680.7, -1863.5, 669, -1859.1, 667.3, -1859.6] },
    // The short east strip.
    { p: [673.4, -1860.2, 676.4, -1861.3, 684.1, -1839.8, 681.2, -1838.7], top: 'bark' },
    // The south end of the short east strip.
    { p: [676.5, -1835.3, 677.3, -1836.6, 689.1, -1841, 690.8, -1840.5, 690.5, -1838.8, 678.7, -1834.4, 676.9, -1834.4] },
    // The north end of the long west strip.
    { p: [659.9, -1818.5, 660.6, -1820.2, 672, -1824.3, 673.9, -1823.2, 673.2, -1821.4, 661.8, -1817.1, 660.2, -1817.6] },
    // The long west strip, north of the crossing.
    { p: [666.2, -1818.1, 668.8, -1819.1, 680.5, -1787.4, 678, -1786.5], top: 'bark' },
    // The crossing through the long west strip.
    { p: [678.3, -1786.1, 680.7, -1787, 681.6, -1784.5, 679.3, -1783.6], top: 'concrete' },
    // The long west strip, south of the crossing.
    { p: [679.4, -1783.2, 681.8, -1784, 688.9, -1765.4, 686.5, -1764.3], top: 'bark' },
    // The south end of the long west strip.
    { p: [681.9, -1760.4, 683.2, -1761.7, 694.8, -1766.5, 696.6, -1765.5, 696.1, -1763.9, 684.6, -1759.4, 682.5, -1759.4] },
    // The north end of the long middle strip.
    { p: [680.1, -1826.3, 681.2, -1827.5, 692.6, -1832.1, 694.4, -1831.2, 693.9, -1829.5, 682.6, -1824.9, 680.7, -1825.2] },
    // The long middle strip, north of the crossing.
    { p: [686.6, -1825.9, 689.4, -1827, 701.5, -1795.2, 698.9, -1794.2], top: 'bark' },
    // The crossing through the long middle strip.
    { p: [699, -1793.8, 701.7, -1794.7, 702.8, -1792, 700, -1790.8], top: 'concrete' },
    // The long middle strip, south of the crossing.
    { p: [700.1, -1790.4, 702.9, -1791.5, 709.9, -1772.6, 707.4, -1771.5], top: 'bark' },
    // The south end of the long middle strip.
    { p: [702.5, -1768.1, 703.5, -1769.2, 714.9, -1774, 716.7, -1773.1, 716.1, -1771.4, 705, -1766.9, 702.9, -1767.1] },
    // The north end of the strip by the building.
    { p: [701, -1834.4, 706.9, -1836, 707.6, -1835, 708.2, -1831.8, 702.3, -1829.8, 701.2, -1832.2] },
    // The strip by the building, north of the crossing.
    { p: [708.6, -1831.3, 708.2, -1834.4, 710.5, -1833.8, 722.8, -1802.1, 720, -1801.1], top: 'bark' },
    // The crossing through the strip by the building.
    { p: [720.1, -1800.7, 722.9, -1801.7, 723.8, -1799.6, 721, -1798.6], top: 'concrete' },
    // The strip by the building, south of the crossing.
    { p: [721.1, -1798.2, 723.9, -1799.2, 729.6, -1782.8, 727.9, -1780.1, 727.1, -1780.4], top: 'bark' },
    // The south end of the strip by the building.
    { p: [723.2, -1776.3, 723.9, -1778.1, 728.2, -1779.6, 729.7, -1782.1, 730.6, -1779.9, 729.9, -1777.6, 726, -1775.3, 723.6, -1775.1] },
  ],
};
