import type { SiteFix } from '../siteFixes';

/** The apartments lot on the north side of campus whose rows sit in frames of grass. */
export const site: SiteFix = {
  name: 'Apartments lot with grass frames',
  islands: [
    // The frame round the north row.
    { p: [1931.3, -1309.2, 1932, -1310.5, 1985.3, -1310.1, 1986.7, -1308.7, 1986.5, -1300, 1985.3, -1299.6, 1983.3, -1299.7, 1983.6, -1305.5, 1934.7, -1305.8, 1934.7, -1300.5, 1932, -1300.6, 1931.4, -1300.6] },
    // The strip and ends of the middle double row.
    { p: [1931.3, -1292.8, 1932.4, -1294, 1934.3, -1294, 1934.7, -1287, 1954, -1287.2, 1983.3, -1286.5, 1983.3, -1293.3, 1985.3, -1293.5, 1986.5, -1292.3, 1986.5, -1279.1, 1985.3, -1278.4, 1983.3, -1278.4, 1983.3, -1284.2, 1954, -1284.7, 1934.7, -1284.7, 1934.4, -1278.7, 1932.4, -1278.7, 1931, -1279.1] },
    // The west end of the south row.
    { p: [1931.3, -1271.9, 1932.6, -1272.6, 1934.7, -1272.5, 1934.7, -1266.4, 1931.2, -1266.5] },
  ],
};
