import type { SiteFix } from '../siteFixes';

/**
 * The Stephenson Complex: the paved loading yard between the north tower and the middle building, the pad
 * under the glass walkway, the red brick round the two stair towers, the parking along the street, and the
 * paving by the south tower's corner. All traced over the aerial photo.
 */
export const site: SiteFix = {
  name: 'Stephenson Complex',
  paved: [
    { yard: true, p: [807.5, 497, 814.5, 497, 817, 505, 821, 510, 826, 512.5, 830, 512.8, 833.6, 513, 836.5, 512.6, 838.2, 511, 838.2, 503.6, 842.6, 503.6, 842.8, 526.4, 811, 526.4, 811, 512, 808.5, 505] },
    // The spaces beside the street, nose in to the path.
    { p: [856.8, 488.5, 862.2, 488.5, 862.2, 517, 856.8, 517] },
  ],
  aisles: [{ p: [865, 488.5, 865, 517], w: 6.4 }],
  // The first is the east tower's own wall, which the survey took for a very tall tree.
  notTrees: [[869, 590], [816.4, 511], [812, 510.4], [808, 513]],
  campus: {
    walks: [
      { m: 'concrete', turn: 90, p: [833.4, 502, 838, 502, 838, 510.8, 836.4, 512.4, 833.4, 512.8] },
      { m: 'concrete', turn: 58, p: [821, 501.8, 822.8, 500.9, 824.7, 504.4, 822.9, 505.5] },
      { m: 'brick', turn: 0, p: [825.6, 518.4, 839.6, 518.2, 841.8, 520.6, 841.6, 524.8, 840, 526.6, 825.6, 526.6] },
      { m: 'brick', turn: 0, p: [834, 551.6, 846.2, 552.4, 844, 557, 841, 560.4, 838.6, 565, 835.4, 565.2, 834.2, 564] },
      { m: 'concrete', turn: -35, p: [850, 604.6, 856.4, 606, 860.2, 607.4, 853.4, 616, 848.8, 611] },
    ],
  },
  curbs: [[814.5, 497, 817, 505, 821, 510, 826, 512.5, 830, 512.8, 833.4, 513]],
};
