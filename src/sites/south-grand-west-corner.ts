import type { SiteFix } from '../siteFixes';

/** The two small lots on the west side of South Grand Avenue just south of downtown: by the shop on the corner, and by the little red house. */
export const site: SiteFix = {
  name: 'South Grand lots at the west corner',
  paved: [
    // The corner shop's lot, open to the sidewalk.
    { p: [-490.9, 286.8, -484.1, 289.1, -478.9, 294.3, -484.5, 302.3, -491.4, 311.8, -493.8, 308.2, -500.9, 300.2] },
    // The lot south of the red house.
    { p: [-521, 329.5, -510.2, 335.5, -518, 347, -533, 338] },
  ],
  bare: true,
};
