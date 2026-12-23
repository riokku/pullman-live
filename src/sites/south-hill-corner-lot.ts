import type { SiteFix } from '../siteFixes';

/** The small lot in the corner of the south hill: beds at the ends of its rows. */
export const site: SiteFix = {
  name: 'South hill corner lot',
  islands: [
    // The bed by the door.
    { p: [875.3, 1820.8, 878.1, 1819.5, 880, 1823.9, 879.7, 1825.2, 877.9, 1826, 875.8, 1824.2] },
    // The bed at the walk's corner.
    { p: [870.1, 1827.1, 870.4, 1828.9, 869.6, 1830.4, 867, 1831.6, 865.7, 1830.9, 865.2, 1829.7, 868, 1827.6] },
    // The bed on the west side.
    { p: [851.4, 1831.5, 856, 1833, 857.6, 1835.6, 856.8, 1836.7, 854.2, 1837.8] },
    // The bed on the south side.
    { p: [884.5, 1834.8, 886.1, 1834.1, 888, 1834.2, 889.8, 1836.7, 885.6, 1838.6] },
    // The bed beside the entrance canopy of the lot north of it.
    { p: [840.6, 1664.8, 841.8, 1668.6, 842.2, 1673, 842, 1677.3, 839.6, 1679.4, 836.7, 1679.4, 835, 1678, 835.2, 1672.3, 840.4, 1672.2], top: 'bark' },
  ],
};
