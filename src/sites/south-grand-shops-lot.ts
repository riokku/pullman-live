import type { SiteFix } from '../siteFixes';

/** The big shops' lot off South Grand Avenue: beds at the ends of the slanting rows, and raised concrete by the shop fronts. */
export const site: SiteFix = {
  name: 'South Grand shops lot',
  islands: [
    // The bed at the west end of the middle row.
    { p: [-341.1, 1862, -340.1, 1860, -338.1, 1859.7, -337, 1864.1, -336.5, 1869.5, -337.5, 1870.1, -339.1, 1869.9, -341, 1867.5, -341.5, 1864.8] },
    // The bed at the west end of the next row south.
    { p: [-333.3, 1878.7, -331.9, 1878.2, -328.5, 1879, -324.1, 1888.9, -324.4, 1889.4, -325.2, 1889.3, -333, 1880.4], top: 'bark' },
    // The bed at the west end of the south row.
    { p: [-317, 1899.4, -315.6, 1898.4, -314, 1899.6, -310.5, 1904, -307.8, 1908.8, -308.1, 1910.2, -309.3, 1910.2], top: 'bark' },
    // The bed at the east end of the middle row.
    { p: [-295.9, 1865, -294.9, 1864.1, -293.2, 1864.9, -293.3, 1868.1, -294, 1869.8, -294.9, 1868.1], top: 'bark' },
    // The strip beside the west way in.
    { p: [-360.8, 1847.6, -356.1, 1848.8, -353, 1851.8, -351.7, 1854.8, -352.2, 1854.7, -353.9, 1854.1, -354.2, 1853.2, -362.2, 1850.1] },
    // The raised concrete by the shop fronts, from the north.
    { p: [-272.4, 1759.8, -270.3, 1759.3, -268.8, 1765.6, -269.9, 1767.7, -272, 1767.7, -273.2, 1766], top: 'concrete' },
    { p: [-275.8, 1787.4, -270.7, 1785.5, -269.5, 1787, -269.6, 1791.2, -275.4, 1790.9, -276.1, 1789.1], top: 'concrete' },
    { p: [-278.7, 1822.7, -277.5, 1821.7, -276.6, 1824.5, -272.2, 1826, -272.4, 1830.2, -278.3, 1830.7, -279.3, 1829.4, -279.1, 1824.8], top: 'concrete' },
    // The raised concrete end of the west building.
    { p: [-379.8, 1907.8, -369.5, 1907.5, -365.6, 1907.9, -364.2, 1910.1, -365.3, 1912, -369.2, 1915.3, -372.5, 1915.7, -374, 1914.9, -378.7, 1909.2], top: 'concrete' },
    // The raised corner of the south building.
    { p: [-338.1, 1959.3, -337, 1956.9, -335, 1956.1, -333.3, 1957.3, -331.9, 1959.2, -330.2, 1963.4, -332, 1968.9, -336, 1963.8, -338.1, 1961], top: 'concrete' },
    // The bed at the south end.
    { p: [-319.4, 2008.4, -316.5, 2007.6, -312, 2008.6, -309.4, 2010.8, -308.5, 2012.4, -309.2, 2013.6, -313.8, 2014.2, -317.8, 2013.8, -319.6, 2013], top: 'bark' },
  ],
};
