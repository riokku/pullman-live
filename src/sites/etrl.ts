import type { SiteFix } from '../siteFixes';

/** The Engineering Teaching Research Laboratory: the paved court at its east door, the sunken court behind it, and its walks. */
export const site: SiteFix = {
  name: 'Engineering Teaching Research Laboratory',
  paved: [
    // The court between the two wings, where the walk widens at the main door.
    { p: [558.6, 142.2, 570.6, 142.6, 575.4, 141, 584.8, 157, 584.4, 162, 557.6, 160.8], m: 'c' },
    // The service court between the north wing and its retaining wall.
    { p: [531.6, 108.6, 540.2, 109, 537.6, 159.6, 531.6, 159.4], m: 'c' },
  ],
  islands: [
    // The bed along the north wing, between the wall and the walk.
    { p: [561.4, 111.5, 562.9, 111.8, 568.8, 127.4, 566.2, 129, 561, 127.6], top: 'bark' },
    // The terrace at the south-west corner.
    { p: [521.4, 163.6, 525.6, 163.8, 526, 173.6, 528.8, 174, 528.8, 180.4, 525.4, 180.4, 520.6, 174.6], top: 'concrete' },
    // The landing at the glazed stair's foot and the walk down to College Avenue's pavement.
    { p: [529.4, 179.9, 543.2, 180.6, 543.1, 182.4, 535.2, 182, 535, 184.7, 532.2, 184.5, 532.4, 181.9, 529.3, 181.7], top: 'concrete' },
  ],
};
