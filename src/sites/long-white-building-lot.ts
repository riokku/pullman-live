import type { SiteFix } from '../siteFixes';

/** The lot south of the long white building on the north side: small beds at the ends of the double rows and a wedge where the rows meet the bend. */
export const site: SiteFix = {
  name: 'Long white building lot',
  islands: [
    // The bed at the bend by the walk.
    { p: [1117.7, -1932.5, 1119.8, -1936.9, 1122, -1936.4, 1125.2, -1935.2, 1125, -1931.3, 1122.6, -1929.3, 1119.6, -1929.7], top: 'bark' },
    // The west end of the upper double row.
    { p: [1124.2, -1920.5, 1125, -1921, 1130.3, -1920.9, 1131.2, -1919.7, 1131.3, -1915.2, 1136.5, -1915, 1136.3, -1909.7, 1134.9, -1909.7, 1131.5, -1911.5, 1126.8, -1916.9], top: 'bark' },
    // The long wedge at the west end of the lower double row.
    { p: [1150.1, -1898.9, 1151.9, -1901.3, 1155.5, -1901.6, 1155.7, -1895.7, 1177.6, -1895.4, 1177.5, -1889.4, 1175.9, -1889.1, 1168.6, -1890.2, 1160.3, -1893, 1153.7, -1895.4, 1151.3, -1896.6], top: 'bark' },
    // The upper bed west of the cross lane.
    { p: [1207.5, -1919.9, 1208.7, -1921.1, 1210.1, -1919.9, 1210.1, -1910.1, 1208.7, -1909.2, 1207.5, -1910.1], top: 'bark' },
    // The lower bed west of the cross lane.
    { p: [1207.5, -1900.1, 1208.7, -1901.2, 1210.1, -1900, 1210.1, -1890, 1208.7, -1888.8, 1207.5, -1890], top: 'bark' },
    // The upper bed east of the cross lane.
    { p: [1218.6, -1919.9, 1219.8, -1921.1, 1221.2, -1919.9, 1221.2, -1909.8, 1219.8, -1909.2, 1218.6, -1909.8], top: 'bark' },
    // The lower bed east of the cross lane.
    { p: [1218.6, -1900.1, 1219.8, -1901.2, 1221.2, -1900, 1221.2, -1890, 1219.8, -1888.8, 1218.6, -1890], top: 'bark' },
    // The bed in the outer row, by the cross lane.
    { p: [1207.7, -1878.6, 1208.7, -1879.7, 1220.1, -1879.7, 1221.3, -1878.5, 1221.3, -1873.6, 1207.7, -1873.7], top: 'bark' },
    // The small bed in the outer row, at the bend.
    { p: [1145.2, -1886.4, 1146.5, -1888.2, 1148.1, -1888.8, 1148.5, -1887.6, 1147.1, -1884.7, 1146.1, -1885.2], top: 'bark' },
    // The east end of the upper double row.
    { p: [1262.2, -1920.4, 1263.6, -1920.6, 1269, -1917.5, 1270.2, -1915.1, 1270.3, -1910.1, 1268.9, -1909.7, 1267.7, -1909.7, 1267.7, -1914.3, 1262.2, -1914.4], top: 'bark' },
    // The east end of the lower double row.
    { p: [1267.6, -1899.5, 1269, -1900.7, 1270.4, -1899.5, 1270.6, -1889.4, 1269, -1889.2, 1267.7, -1889.3], top: 'bark' },
  ],
};
