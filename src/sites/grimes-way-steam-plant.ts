import type { SiteFix } from '../siteFixes';

/** The Grimes Way steam plant's yard, asphalt all round from the retaining wall on the west to the fence on the east, traced over an aerial photo. */
export const site: SiteFix = {
  name: 'Grimes Way steam plant',
  bare: true,
  paved: [
    { p: [1900.2, 212.8, 1904.6, 218.8, 1909.6, 222.4, 1909.4, 230.8, 1909.2, 274.8, 1911.2, 277.2, 1911.2, 292.2, 1931.2, 292.2, 1938.6, 296.8, 1954.2, 305.2, 1956.4, 303.8, 1956.6, 292.4, 1974, 292.4, 1974, 300.4, 1995, 300.6, 1995.2, 270.8, 1996.6, 262.8, 1996.6, 215.8, 1993.6, 205.8, 1985.6, 209.4, 1980.6, 211, 1953.6, 210.4, 1946.6, 215.2, 1911.6, 215.2, 1910.6, 204.8, 1902.2, 200.8], yard: true },
    { p: [1956.4, 303.8, 1974, 303.8, 1974, 300.4, 1995, 300.6, 1995, 318.8, 1957, 313.8], m: 'g', yard: true },
  ],
  // The survey took the tall chute on the south wall for a tree.
  notTrees: [[1949, 276]],
  curbs: [
    [1974, 242.8, 1974.2, 266.8, 1973, 268.4, 1967, 268.6],
    [1900.2, 212.8, 1904.6, 218.8, 1909.6, 222.4],
  ],
};
