import type { SiteFix } from '../siteFixes';

/** The Coffee House Apartments on SE Latah Street: the lot up behind, the strip before the garages, and the bed with the sign. */
export const site: SiteFix = {
  name: 'Coffee House Apartments',
  paved: [
    { p: [656, 577, 664, 571, 672, 566, 703, 566, 714, 578, 737, 607, 727, 617.5, 716, 632, 712, 628.5, 724, 619.8, 690, 576, 680, 579, 672, 585, 668, 579, 661, 580] },
    { p: [671, 588, 673.5, 585.5, 709, 631, 705.5, 634, 690, 614, 678, 598] },
  ],
  aisles: [{ p: [704, 577, 728, 608.5], w: 6.4 }],
  // The roof's own edges, and two thin trees against the back wall that would stick out of it.
  notTrees: [[695, 589], [702, 592], [711, 604], [701, 597], [711, 610], [715, 625]],
  islands: [{ p: [659, 582, 664, 578.6, 670.5, 579, 671, 585, 668, 589, 664.5, 588], top: 'bark' }],
};
