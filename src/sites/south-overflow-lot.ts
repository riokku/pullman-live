import type { SiteFix } from '../siteFixes';

/** The two big lots above the turning circle on the south side, nearly all paint: just two small beds by the street. */
export const site: SiteFix = {
  name: 'South side overflow lots',
  islands: [
    // The bed at the end of the north lot.
    { p: [682, 2040.6, 683.3, 2039.1, 685.4, 2039.6, 685.8, 2041.4, 684.1, 2041.4, 682.3, 2041.4], top: 'bark' },
    // The bed by the street in the south lot.
    { p: [663.1, 2096.6, 664.6, 2092.2, 666.9, 2089, 669.8, 2088.3, 672.6, 2090, 671.3, 2093, 669, 2095.2, 671.6, 2097.8, 669.8, 2098.8, 665.6, 2098], top: 'bark' },
  ],
};
