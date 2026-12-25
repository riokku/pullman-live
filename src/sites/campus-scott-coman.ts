import type { SiteFix } from '../siteFixes';

/**
 * Scott-Coman Hall: the walk up between its two blocks to the glass link, the planted strip and the bed
 * beside it, the terrace under Coman's big window, and the bank of rocks below it. Traced over the aerial
 * photo; the rocks and shrubs are from photos by WSU Housing and on Wikipedia (2019), and each one's exact
 * spot is a guess. The sloping walk to Coman's door is part of its model.
 */
export const site: SiteFix = {
  name: 'Scott-Coman Hall',
  campus: {
    walks: [
      { m: 'concrete', turn: 88, p: [989.8, -417.6, 997.2, -418, 998, -404, 998.4, -385.6, 994.6, -385.6, 994.2, -406.2, 989.8, -406.5] },
      { m: 'concrete', turn: -5, p: [1012, -395.4, 1026.2, -397.4, 1026.8, -393.8, 1022.5, -391.6, 1013.2, -389.8] },
      // From the pavement round the turning circle to the foot of the steps.
      { m: 'concrete', turn: -11, p: [1013.6, -384.8, 1016.9, -385.2, 1014.8, -377, 1011.4, -377.2] },
    ],
    // The steps up from the turning circle to the terrace, between their handrails (right of the big tree in the 2019 photo; the exact spot is a guess).
    flights: [{ p: [1015.2, -385, 1015.9, -390.2], w: 3, rails: true }],
    boulders: [
      { x: 1005.2, z: -393.6, size: 1.2, turn: 30 }, { x: 1006.6, z: -391.2, size: 1.5, turn: 80 }, { x: 1005.4, z: -388.8, size: 1.1, turn: 140 },
      { x: 1008.2, z: -393, size: 1, turn: 10 }, { x: 1008.4, z: -388.4, size: 1.3, turn: 60 }, { x: 1010.6, z: -386.8, size: 0.9, turn: 110 },
    ],
    shrubs: [1006.8, -394.8, 1009.4, -390.8, 1006.9, -387, 1010.6, -392.6, 1012.2, -387.6],
  },
  islands: [
    { top: 'bark', p: [998.9, -396, 1000.6, -396, 1001, -387, 999.3, -387] },
    { top: 'bark', p: [991.3, -413.2, 993.2, -413.2, 993.2, -408.8, 991.3, -408.8] },
  ],
};
