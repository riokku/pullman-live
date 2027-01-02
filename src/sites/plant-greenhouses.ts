import type { SiteFix } from '../siteFixes';

/** The paved strips between WSU's plant sciences greenhouses on Grimes Way, where carts and trailers stand. Traced over an aerial photo. */
export const site: SiteFix = {
  name: 'Plant sciences greenhouses',
  bare: true,
  paved: [
    { p: [1734.5, 95, 1747.5, 96, 1746.5, 122, 1733, 121], m: 'g', yard: true },
    { p: [1761, 97, 1770, 97.5, 1769, 125, 1759.5, 124.5], yard: true },
    { p: [1850, 104, 1865.5, 105, 1864, 131, 1848.5, 130], yard: true },
  ],
};
