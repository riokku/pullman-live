import type { SiteFix } from '../siteFixes';

/** 2255 Northeast Hopkins Court: its lot with the drive from the street, the concrete apron and the paving along its walls, the bed with the round tree and the purple shrub. Traced by eye over an aerial photo and checked against the Port of Whitman's photos. */
export const site: SiteFix = {
  name: '2255 Hopkins Court',
  bare: true,
  paved: [
    // The lot, from the street round the west side to its far end. No spaces are painted on it.
    { p: [586.4, -2092, 583, -2101, 592.6, -2121.2, 604, -2141.2, 612.2, -2158.6, 614.8, -2162, 630.4, -2151.4, 618.6, -2126.4, 615.2, -2121, 613.6, -2118.2, 608.8, -2121, 602.2, -2109.5, 596.4, -2097.4, 596.6, -2095.8, 598.2, -2089.6, 599.8, -2086.2, 589.5, -2081.2], yard: true },
    // The concrete apron at the south-west corner, and the paving on to the door.
    { p: [602.2, -2109.6, 602.4, -2109.8, 610.8, -2104.8, 608.5, -2101, 604.4, -2103, 604.4, -2099.4, 602, -2095, 596.4, -2097.4], m: 'c', yard: true },
    // The pad in the corner on the north side.
    { p: [611.3, -2123.1, 615.1, -2120.8, 613.4, -2117.9, 609.5, -2120.2], m: 'c', yard: true },
  ],
  islands: [
    // The bed under the round tree.
    { p: [605.1, -2102.2, 608.6, -2100.7, 610.7, -2104.2, 612.7, -2103.1, 613.6, -2101, 611.4, -2098.4, 607.4, -2097.6, 605, -2099.4], top: 'bark' },
    // The little bed at the corner of the drive.
    { p: [597.2, -2095.4, 601.6, -2093.6, 601.4, -2090.4, 599.4, -2089.4, 598.2, -2091.4], top: 'bark' },
  ],
  // The blue spruce at the back, and those by the way in.
  spruces: [[626, -2114], [581, -2088], [585, -2086], [578, -2082]],
  campus: {
    // The round tree by the porch, and the leafy one beside the blue spruce.
    trees: { p: [610.1, -2100.7, 630.4, -2122.4], turn: 31 },
    // The purple shrub beside it, and those in the little bed.
    shrubs: [608.6, -2098.8, 612, -2100.4, 599.6, -2093.2, 600.4, -2091.4],
  },
};
