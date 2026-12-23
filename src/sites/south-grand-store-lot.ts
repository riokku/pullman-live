import type { SiteFix } from '../siteFixes';

/** The store lot with the fenced garden yard: a walk and planted strip down the middle, beds at the ends of the rows and a grassy strip to the east. */
export const site: SiteFix = {
  name: 'South side store lot, by the garden yard',
  islands: [
    // The north end of the first double row.
    { p: [-162.5, 2090, -161.1, 2088.6, -152.7, 2088.4, -149.3, 2089.6, -148.6, 2091.1, -148.8, 2095.1, -150, 2095.8, -153.8, 2093.4, -156.1, 2094.7, -161.5, 2091.1], top: 'bark' },
    // The north end of the middle double row, west of the walk.
    { p: [-121.1, 2093.1, -117.5, 2090.2, -115, 2090.2, -115, 2094.2, -119.6, 2094.7, -121.1, 2094.2], top: 'bark' },
    // The walk from the store.
    { p: [-114.6, 2090.4, -108.1, 2090.4, -108.1, 2090.6, -112.1, 2092.3, -112.5, 2104, -114.8, 2104.2], top: 'concrete' },
    // The north end of the middle double row, east of the walk.
    { p: [-111.9, 2092.7, -107.8, 2090.9, -105.6, 2092.8, -106.2, 2093.9, -111.2, 2095.8, -112, 2095.5], top: 'bark' },
    // The planted strip down the middle double row.
    { p: [-115.2, 2104.6, -112.8, 2104.4, -113.5, 2129.6, -114.2, 2149.6, -116.2, 2148.4, -116.6, 2137.7], top: 'bark' },
    // The south end of the middle double row.
    { p: [-122.8, 2150.1, -120.2, 2148.5, -116.6, 2148.8, -114, 2150.1, -109.4, 2152.8, -108.1, 2154.2, -108.6, 2156.2, -110.1, 2157, -112.4, 2156.3, -122.3, 2151.5], top: 'bark' },
    // The north end of the fourth double row.
    { p: [-98.2, 2093.4, -97.3, 2091.1, -93.2, 2090.6, -89.2, 2093.1, -85.5, 2093.8, -85.6, 2095.1, -89.2, 2094.8, -90.5, 2095.5, -92.1, 2097.4, -95.2, 2095.8], top: 'concrete' },
    // The north end of the grassy strip.
    { p: [-77.9, 2135, -76.7, 2133.6, -65.5, 2133.5, -59.4, 2134.2, -59, 2135.1, -59.7, 2135.8, -65.4, 2135.5, -71.1, 2135.8, -71.9, 2136.6, -76.3, 2136.3], top: 'bark' },
    // The grassy strip.
    { p: [-71.6, 2137, -65.4, 2136.1, -66.6, 2173.6, -72.1, 2170.9] },
    // The south end of the grassy strip.
    { p: [-78.8, 2173.6, -72.9, 2170.6, -72.4, 2171.2, -67, 2174.2, -78.4, 2174.3], top: 'bark' },
    // The walk along the east edge.
    { p: [-45.5, 2124.7, -44, 2124.7, -44, 2180.9, -47.7, 2180.9], top: 'concrete' },
    // The walk at the corner of the garden yard.
    { p: [-70.8, 2118.6, -67.8, 2118.6, -67.5, 2123.5, -68.9, 2124.4, -70.8, 2123.9], top: 'concrete' },
  ],
};
