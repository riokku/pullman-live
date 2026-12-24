import type { SiteFix } from '../siteFixes';

/**
 * Community and Duncan Dunn halls: the walks to both front doors, the way in on the west with a ramp curving
 * up either side of its steps, the paved court, and the beds of shrubs along the west walls and by Duncan
 * Dunn's steps. Traced over the aerial photo; the lamps, trees and shrubs are from photos by WSU Housing and
 * the builder, BNBuilders. The steps and the ramps' walls are part of the model.
 */
export const site: SiteFix = {
  name: 'Community and Duncan Dunn halls',
  campus: {
    walks: [
      // Duncan Dunn's door, from the street to the foot of its steps.
      { m: 'concrete', turn: -2, p: [738.8, -224.8, 741.3, -224.8, 741.4, -218.6, 743.9, -214, 736.9, -213.8, 738.7, -218.6] },
      // Community Hall's, from the foot of the garden steps to the street.
      { m: 'concrete', turn: -2, p: [735.5, -150.4, 739.2, -150.2, 738.8, -146.4, 737.4, -141.6, 733.4, -140.6, 734.6, -146.2] },
      // The west walk, and from it to the foot of the steps.
      { m: 'concrete', turn: 88, p: [696.4, -193, 698.6, -192.6, 698.4, -182.9, 702.3, -182.9, 702.3, -179.7, 698.3, -179.7, 698, -165, 696.8, -154.6, 695, -155.4, 695.9, -165] },
      // Under the steps, so that no grass grows through them.
      { m: 'concrete', turn: 88, p: [702.3, -183.3, 709.8, -183.3, 709.8, -179.2, 702.3, -179.2] },
      // The top of the steps, with a ramp curving away on each side behind its low wall.
      { m: 'concrete', turn: 88, p: [709.8, -183, 711.2, -189, 712.8, -191.9, 714.8, -191, 713.4, -187, 713.2, -184.4, 716.4, -184.4, 716.4, -178, 713.2, -178, 713.2, -174, 714.8, -170.6, 713.2, -170, 711.2, -173.4, 710, -179.5] },
      // The court between the halls: grey pavers with pale bands across.
      { m: 'cobble', turn: -2, p: [726.8, -187, 750.2, -187.4, 750, -166.4, 727.4, -166.6] },
      ...[733, 737, 741, 745].map((x) => ({ m: 'concrete' as const, over: 1 as const, turn: -2, p: [x, -187.1, x + 0.6, -187.1, x + 0.6, -166.5, x, -166.5] })),
      // The pad by the drive at the south-east corner.
      { m: 'concrete', turn: -2, p: [752.4, -154, 758.7, -153.8, 758.4, -147.6, 752, -147.9] },
    ],
    lamps: [736.2, -218.4, 744, -218.4, 715.6, -190, 715.6, -172.4, 699.6, -187.4],
    trees: { turn: 88, p: [702.6, -194.6, 702.6, -169.4] },
    shrubs: [717, -194.6, 717.2, -198, 717.4, -201.4, 717.5, -204.8, 717.7, -208.2, 717.8, -211.6, 715.1, -168.6, 714.9, -165.8, 714.8, -163, 714.6, -160.2, 714.5, -157.4],
  },
  islands: [
    { top: 'bark', p: [713.6, -169.6, 716.7, -169.6, 716.1, -155.6, 713, -155.6] },
    { top: 'bark', p: [715.4, -192.8, 718.3, -192.8, 719.2, -213.6, 716.4, -213.6] },
    { top: 'bark', p: [729.6, -210.8, 735.9, -210.6, 735.9, -213.2, 729.6, -213.4] },
    { top: 'bark', p: [744.6, -210.2, 749.6, -210, 749.6, -212.6, 744.6, -212.8] },
  ],
};
