import type { SiteFix } from '../siteFixes';

/** The Engineering Laboratory: the asphalt yard behind it and along its lower side, and the walk to its street door. */
export const site: SiteFix = {
  name: 'Engineering Laboratory',
  paved: [
    // The yard: across the back, between the two wings, and down the lower side to the lane.
    { p: [478.6, 97.6, 512, 98.8, 512, 110.6, 511.6, 119, 502.6, 118.8, 503, 110, 492.8, 109.4, 490.6, 148.9, 487, 149.4, 486.8, 153, 485.6, 160, 485, 176, 483.6, 176, 485.6, 115] },
    // The walk from College Avenue's pavement to the door between the wings.
    { p: [501.6, 174.6, 504.4, 174.7, 505, 178, 508.4, 183, 505, 182.8, 502.2, 178.4], m: 'c' },
  ],
};
