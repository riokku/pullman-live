import type { SiteFix } from '../siteFixes';

/**
 * Pullman Building Supply on Fairmount Drive: the asphalt the map leaves out behind the store, down its
 * west side and in its garden yard, and the concrete walk along its front, round the yard and at the
 * loading docks. The islands among its spaces are left to the lot's own file.
 */
export const site: SiteFix = {
  name: 'Pullman Building Supply',
  bare: true,
  paved: [
    // Behind the store, then down its west side to the lot.
    { p: [-203, 1946, -45, 1951, -44, 1976.9, -61, 1976.9, -64, 1979, -160, 1975.5, -188, 1973.5, -203, 1970] },
    { p: [-187.6, 1973.5, -156, 1975.5, -156, 2072, -158.5, 2072, -158.5, 2083.6, -170.1, 2083.6, -176, 2070, -183, 2058, -193, 2043, -179.5, 2036.6, -192.4, 1993.2] },
    // The drive between the front walk and the lot, and the garden yard.
    { p: [-158.5, 2075.8, -117, 2077.4, -112.5, 2081.2, -67.8, 2083.4, -67.7, 2086.1, -80.4, 2085.8, -100.7, 2085.3, -123.6, 2084.4, -143.7, 2084, -158.5, 2083.6] },
    { p: [-67.8, 2076, -65, 2052, -54, 2052, -54, 2036, -44.2, 2034, -44.6, 2117.6, -69.1, 2117] },
    // The walk along the front, wider before the entrance, the yard's own walk, and the docks' ramp.
    { p: [-158.5, 2072, -66, 2076, -67.8, 2083.4, -112.5, 2081.2, -117, 2077.4, -158.5, 2075.8], m: 'c' },
    { p: [-69.1, 2117, -44.6, 2117.6, -44, 2124.7, -48.7, 2124.6, -48.7, 2118.4, -69.1, 2118.2], m: 'c' },
    { p: [-61, 1976.9, -44, 1976.9, -43, 2008.5, -64, 2008.5, -64, 1979], m: 'c' },
  ],
  // The raised walk along the yard's fence, just inside the mapped lot.
  islands: [{ p: [-69.2, 2086.4, -67.7, 2086.2, -69.1, 2118.2, -70.7, 2118.2], top: 'concrete' }],
};
