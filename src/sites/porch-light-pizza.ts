import type { SiteFix } from '../siteFixes';

/** Porchlight Pizza at Northeast Kamiaken and Olsen: concrete from its terraces out to the curb, as in the photos, and the riverside trail's bridge stops at the river bank instead of running on past the front. */
export const site: SiteFix = {
  name: 'Porchlight Pizza',
  paved: [{ p: [-189.9, 74.9, -194.3, 72.2, -202.4, 85.4, -199.1, 89.8, -196.6, 89.6, -188.7, 76.8], m: 'c' }],
  // The second keeps people off its terrace.
  ways: { points: [[-202.5, 84.5, -194.9, 72.9], [-199, 87.3, -200.4, 86.4]] },
};
