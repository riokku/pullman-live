import type { SiteFix } from '../siteFixes';

/** The Edison Center's ground: the lot between its two buildings with its hedge and gravel islands, the covered walk along the shops, and the walks round the corner building. Traced over an aerial photo. */
export const site: SiteFix = {
  name: 'Edison Center',
  bare: true,
  paved: [
    // The lot, its way in from Bishop Boulevard, and the part behind the corner building.
    { p: [10, 1765, 13, 1765.6, 77, 1776.9, 90, 1779, 89.5, 1784, 86, 1791.5, 82, 1795.3, 60, 1791.5, 57.4, 1792, 55.2, 1812, 49, 1813.5, 47.5, 1819.5, 38, 1817.5, 40.3, 1813.5, 41.5, 1804, 37, 1803.5, 36, 1809, 19.5, 1806, 21, 1795.5, 23, 1786, 21, 1785, 11, 1782.5, 9.5, 1778.5] },
    // The covered walk along the shops, with its two ways across the lot.
    { p: [13.5, 1761.8, 77.7, 1773.1, 79.5, 1763, 80.2, 1763.2, 78.4, 1774.2, 91, 1776.5, 90.5, 1779, 77, 1776.9, 63.5, 1774.5, 62.5, 1779.8, 60.4, 1779.5, 61.3, 1774.1, 26.5, 1768, 25.5, 1773, 22.5, 1772.5, 23.5, 1767.5, 12.9, 1765.6], m: 'c', yard: true },
    // Beside the eye clinic, down to the street.
    { p: [21.7, 1776.5, 23.1, 1776.7, 21, 1790, 17.6, 1812.7, 16, 1812.4, 19.4, 1790], m: 'c', yard: true },
    // Round the corner building, and its two ways to the street.
    { p: [56, 1812, 78.4, 1815.9, 82.1, 1795.8, 85.2, 1796.3, 81.6, 1819, 70.8, 1817.3, 70.2, 1822, 68.6, 1821.8, 69.2, 1817, 56.9, 1815, 55.9, 1821, 54.4, 1820.7], m: 'c', yard: true },
  ],
  aisles: [
    { p: [16, 1774, 56, 1781.2], w: 7 },
    { p: [64, 1782.3, 86, 1786.3], w: 7.5 },
    { p: [23.5, 1797.5, 39, 1800.2], w: 7 },
  ],
  islands: [
    { p: [22, 1784.8, 41.6, 1788.2, 41.3, 1790.3, 21.8, 1787], top: 'grass' },
    { p: [42.2, 1788.3, 45.2, 1784.6, 45.6, 1790, 44.4, 1797, 43.2, 1797.7, 41, 1797.3, 40.8, 1796.5, 42, 1790.5], top: 'bark' },
    { p: [53, 1786, 54, 1785.2, 62, 1787.3, 62, 1789, 53.6, 1787.5], top: 'bark' },
    { p: [37.3, 1804.5, 38, 1803.8, 40.5, 1804.2, 41, 1805, 39.8, 1813.3, 37.2, 1815.8, 36.4, 1815, 37, 1810], top: 'bark' },
    { p: [57.5, 1815.7, 68.4, 1817.5, 67.9, 1821.3, 57, 1820], top: 'bark' },
  ],
};
