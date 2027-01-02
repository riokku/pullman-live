import type { SiteFix } from '../siteFixes';

/** Washington Trust, the row of shops beside it and Jiffy Lube on Bishop Boulevard: their lots, rows of spaces and planted corners, from the aerial photo. */
export const site: SiteFix = {
  name: 'Bishop Boulevard bank, shops and oil change',
  paved: [
    // The bank: the lane all round it, then its two rows of spaces.
    { p: [181.6, 1850, 204.4, 1785, 243.4, 1785, 237.6, 1817.4, 232.8, 1833.8, 227, 1847.6, 222, 1861.4, 215.5, 1860, 214.3, 1854.5, 190, 1848.3, 187, 1851.6], yard: true },
    { p: [193, 1835.7, 217.7, 1842.2, 216, 1853.2, 189.8, 1847.6] },
    { p: [203, 1785, 243.4, 1785, 240, 1801, 199.5, 1791.5] },
    // The shops' lot.
    { p: [237.6, 1817.4, 280.8, 1827.6, 277.5, 1848.4, 272.6, 1866.3, 249.9, 1864.6, 242.6, 1861.4, 224.7, 1857.3, 227, 1847.6, 232.8, 1833.8] },
    // Jiffy Lube: round the building, then the row behind it.
    { p: [280.8, 1827.6, 284.8, 1812.6, 293.8, 1814.3, 308, 1818.3, 308, 1856.5, 305.1, 1859, 299.4, 1884.5, 292.1, 1882.5, 292.1, 1868.7, 272.6, 1866.3, 277.5, 1848.4], yard: true },
    { p: [284.8, 1812.6, 293.8, 1814.3, 308, 1818.3, 308, 1829, 283, 1823] },
  ],
  aisles: [
    { p: [191.4, 1844.3, 216.6, 1850.8], w: 6 }, { p: [203, 1793.5, 238, 1802.5], w: 6.5 },
    { p: [236.9, 1831.3, 277.5, 1841.4], w: 6.5 }, { p: [230.4, 1849.2, 271, 1859.8], w: 6.5 },
    { p: [288, 1822.5, 307, 1827.3], w: 6 },
  ],
  islands: [
    // The bank's: the walk along the front, the beds down each side and by the street.
    { p: [197.9, 1833.8, 214.9, 1838.6, 214.5, 1841, 193.8, 1835.7], top: 'concrete' },
    { p: [201.1, 1811.5, 204, 1811.8, 198.6, 1830.2, 197.9, 1833.8, 192.2, 1838.6, 192.7, 1834.6, 195.4, 1831.3] },
    { p: [221.2, 1816.4, 224.7, 1817.5, 225.5, 1821.6, 219.8, 1841, 217.7, 1842.2, 215.6, 1838.6, 215.9, 1833.8] },
    { p: [190.6, 1848.4, 188.1, 1850, 189.8, 1852.4, 212.5, 1858.9, 214.5, 1856.5, 213.3, 1854.9] },
    // The shops': the walk in front, and the bed by the street.
    { p: [237.6, 1817.6, 278.5, 1828.5, 277.8, 1831, 236.9, 1820.1], top: 'concrete' },
    { p: [224.9, 1857.6, 242.4, 1861.6, 241.4, 1866, 224, 1863.6] },
    // The strip between the bank's way out and the shops' spaces.
    { p: [237, 1821, 238.2, 1821.4, 234.6, 1834.6, 233.2, 1834.2] },
    // Jiffy Lube's walk at its office door.
    { p: [290.41, 1857, 289.89, 1859.04, 296.48, 1860.72, 297, 1858.68], top: 'concrete' },
  ],
  bare: true,
};
