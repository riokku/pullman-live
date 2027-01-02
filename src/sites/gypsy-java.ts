import type { SiteFix } from '../siteFixes';

/** Gypsy Java's lot on Bishop Boulevard: a lane down each side of the stand, and the parking at the back, from the aerial photo. */
export const site: SiteFix = {
  name: 'Gypsy Java',
  paved: [
    { p: [888.9, 1737.5, 878, 1737.4, 872, 1739.8, 864.5, 1743.2, 856.3, 1747.3, 860.5, 1758, 867, 1771, 884, 1761.8, 890.8, 1752, 893.8, 1744.5], yard: true },
    { p: [856.3, 1747.3, 846.5, 1751.6, 849.5, 1759.5, 854.8, 1774.5, 867, 1771, 860.5, 1758] },
  ],
  aisles: [{ p: [857, 1754, 862.5, 1769.5], w: 5.5 }],
  islands: [
    // The pad the stand and its tables are on.
    { p: [869.9, 1756.4, 882.5, 1750.8, 883.6, 1749.1, 882.1, 1744.6, 880.9, 1744.3, 872.1, 1748.2, 871, 1746.7, 866.5, 1748.7], top: 'concrete' },
    // The planted strip beside the lane in.
    { p: [882.5, 1727, 879.8, 1732.6, 873.8, 1736.6, 867.8, 1738.9, 863.3, 1742.2, 864, 1743, 871.8, 1739.4, 877.8, 1737, 884.5, 1736.6, 886.3, 1735] },
  ],
  bare: true,
};
