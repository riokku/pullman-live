import type { SiteFix } from '../siteFixes';

/** Meter Group's building on Northeast Hopkins Court: the plaza at its front doors, the walks and beds along its south side, the patio on the north side, and the drive round its east end, traced by eye over the aerial photos. The beds in its big lot are in `north-bend-lot.ts`. */
export const site: SiteFix = {
  name: 'Meter Group',
  bare: true,
  paved: [
    // The plaza at the front doors.
    { p: [780.5, -2224.4, 783, -2226.7, 784.8, -2226.7, 784.8, -2229, 790.9, -2229, 791, -2226.6, 800.5, -2226.5, 796.8, -2224, 798.5, -2220.9, 778.2, -2221.1], m: 'c', yard: true },
    // The way in from the street.
    { p: [786, -2199.2, 793.3, -2199.2, 793.3, -2191.5, 786, -2191.5], yard: true },
    // The walks to the doors on the south side.
    { p: [822.5, -2226.3, 827.3, -2226.3, 827.3, -2224.8, 822.5, -2224.8], m: 'c', yard: true },
    // The paving at the corner of the taller block.
    { p: [838, -2226.2, 845.7, -2226.2, 845.6, -2216.4, 844.5, -2216.5, 844.3, -2224.6, 838, -2224.7], m: 'c', yard: true },
    // The patio on the north side.
    { p: [808.5, -2263.3, 816.8, -2264, 817.1, -2258.7, 817, -2254.1, 808.4, -2254.2], m: 'c', yard: true },
    // The strip between the north wall and the spaces.
    { p: [817.1, -2258.7, 844.5, -2257.8, 844.5, -2264.3, 847.2, -2264.2, 847.1, -2253.8, 817, -2254.1], yard: true },
    // The drive round the east end.
    { p: [844.5, -2216.5, 845.6, -2216.4, 874.9, -2216.1, 875.4, -2263.2, 876.2, -2263.9, 883.4, -2269.3, 884.5, -2264, 882.3, -2254.4, 880.1, -2230.5, 882.9, -2218.5, 884.4, -2212, 882.5, -2207.5, 875, -2204.5, 876.7, -2208.2, 873.7, -2210, 860, -2208.2, 851.4, -2206.8], yard: true },
    // The way in to it from the street.
    { p: [842.3, -2204.3, 851.4, -2206.8, 850.3, -2196.5, 842.8, -2194.8], yard: true },
  ],
  islands: [
    // The corner bed by the front windows.
    { p: [776.4, -2226.6, 782.3, -2226.6, 780.1, -2224.5], top: 'bark' },
    // The bed with the blue spruce at the corner.
    { p: [774.3, -2226.4, 779.5, -2224.6, 777.6, -2221.3, 774.3, -2221.3], top: 'bark' },
    // The bed that juts into the front lot.
    { p: [793.2, -2212.6, 793.2, -2218, 794.6, -2219.6, 798.8, -2219.6, 798.8, -2210.4, 795.2, -2210.4], top: 'bark' },
    // The three-cornered bed in the plaza.
    { p: [789.7, -2221.9, 792.5, -2224.4, 795.4, -2221.9] },
    // The strip along the middle block.
    { p: [808.8, -2226.1, 822.3, -2226, 822.3, -2224.9, 808.8, -2225], top: 'bark' },
    // The one past its porch.
    { p: [827.5, -2226, 837.8, -2225.9, 837.8, -2224.8, 827.5, -2224.9], top: 'bark' },
  ],
  aisles: [
    // The lot in front of the plaza.
    { p: [788.1, -2199.5, 788.1, -2220.5], w: 11 },
    // The lot in front of the middle block.
    { p: [808, -2214.2, 844, -2214.2], w: 10 },
  ],
  // The survey took the radio mast behind for a tree. It's in the building's model, as are the slim evergreens by the porch.
  notTrees: [[726, -2281], [805, -2222]],
  // The blue spruces at the front corner and by the way in to the drive.
  evergreens: [[778, -2222], [833, -2198]],
  // The juniper hedge west of the front lot, and the junipers over the bank between the lots.
  campus: { shrubs: [775.9, -2219.2, 774.2, -2218.6, 776.1, -2217.8, 774.5, -2217.2, 775.9, -2216.5, 774.2, -2215.9, 776.1, -2215.1, 774.5, -2214.5, 775.9, -2213.8, 774.2, -2213.2, 776.1, -2212.4, 774.5, -2211.8, 775.9, -2211.1, 774.2, -2210.5, 776.1, -2209.8, 774.5, -2209.2, 775.9, -2208.4, 774.2, -2207.8, 776.1, -2207.0, 774.5, -2206.4, 775.9, -2205.7, 774.2, -2205.1, 776.1, -2204.3, 774.5, -2203.8, 775.9, -2203.0, 774.2, -2202.4, 776.1, -2201.6, 774.5, -2201.0, 803, -2218.5, 805, -2216, 802.5, -2214.5, 804.6, -2212, 802, -2210, 804.8, -2208, 802.3, -2205.8, 805.2, -2204.6, 801.6, -2202, 804, -2200.6, 807, -2201.2, 810, -2200.2, 813, -2200.9, 816, -2199.8, 819, -2200.8, 822, -2199.6, 825, -2200.5, 828, -2199.8, 802.8, -2197.6, 806, -2197.4, 809.2, -2196.8, 812.4, -2197.3, 815.6, -2196.6, 818.8, -2197.2, 825.2, -2196.9] },
};
