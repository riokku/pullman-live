import type { SiteFix } from '../siteFixes';

/**
 * Pullman Building Supply on Fairmount Drive: the asphalt the map leaves out behind the store, down its
 * west side and in its garden yard, and the concrete walk along its front, round the yard and at the
 * loading docks. Its lot's islands are left to the lot's own file.
 */
export const site: SiteFix = {
  name: 'Pullman Building Supply',
  bare: true,
  paved: [
    // Behind the store, then down its west side to the lot.
    { p: [-203, 1946, -45, 1951, -44, 1977, -66, 1979, -160, 1975.5, -188, 1973.5, -203, 1970] },
    { p: [-187.6, 1973.5, -156, 1975.5, -156, 2072, -158.5, 2072, -158.5, 2084, -170.4, 2083.4, -176, 2070, -183, 2058, -193, 2043, -179.5, 2036.6, -192.4, 1993.2] },
    // The drive between the front walk and the lot, and the garden yard.
    { p: [-158.5, 2075.8, -117, 2077.4, -112.5, 2081.2, -69.5, 2083.4, -69.5, 2086, -158.5, 2084] },
    { p: [-67.8, 2076, -65, 2052, -54, 2052, -54, 2036, -44.2, 2034, -44.8, 2118, -68.9, 2117.4] },
    // The walk along the front, wider before the entrance, the yard's own walk, and the docks' ramp.
    { p: [-158.5, 2072, -66, 2076, -67.8, 2083.4, -69.5, 2083.4, -112.5, 2081.2, -117, 2077.4, -158.5, 2075.8], m: 'c' },
    { p: [-69.5, 2083.4, -67.8, 2083.4, -68.9, 2117.4, -44.8, 2118, -44.8, 2119.6, -70.6, 2119], m: 'c' },
    { p: [-65, 1977, -44, 1977, -43, 2008.5, -64, 2008.5], m: 'c' },
  ],
};
