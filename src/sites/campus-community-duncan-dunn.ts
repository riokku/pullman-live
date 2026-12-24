import type { SiteFix } from '../siteFixes';

/**
 * Community and Duncan Dunn halls: the walks to both front doors and to the arched way in on the west,
 * with its two curving arms, the bed of shrubs along the west wall and the beds either side of Duncan
 * Dunn's steps. Traced over the aerial photo; the lamps and shrubs are from two photos by WSU Housing.
 */
export const site: SiteFix = {
  name: 'Community and Duncan Dunn halls',
  campus: {
    walks: [
      // Duncan Dunn's door, from the street to the foot of its steps.
      { m: 'concrete', turn: -2, p: [738.8, -224.8, 741.3, -224.8, 741.4, -218.6, 743.9, -214, 736.9, -213.8, 738.7, -218.6] },
      // Community Hall's, from the foot of the garden steps to the street.
      { m: 'concrete', turn: -2, p: [735.5, -150.4, 739.2, -150.2, 738.8, -146.4, 737.4, -141.6, 733.4, -140.6, 734.6, -146.2] },
      // The west walk and the way in from it, with an arm curving off each side.
      { m: 'concrete', turn: 88, p: [696.4, -193, 698.6, -192.6, 698.3, -185.4, 706.6, -185.4, 708.2, -190.2, 710, -189.4, 709.2, -185.2, 714.8, -184.9, 714.8, -181.9, 709.2, -182.3, 708.6, -180.2, 709.4, -177, 712.4, -172.6, 710.6, -171.2, 708.2, -174, 706.7, -177.8, 706.2, -182.6, 698.2, -182.8, 698, -165, 696.8, -154.6, 695, -155.4, 695.9, -165] },
      // The court's slab in front of the deck, and out to the link's archway.
      { m: 'concrete', turn: -2, p: [726.6, -188, 729.6, -187.8, 743.6, -187.4, 743.4, -181.6, 726.8, -182.2] },
      // The pad by the drive at the south-east corner.
      { m: 'concrete', turn: -2, p: [752.4, -154, 758.7, -153.8, 758.4, -147.6, 752, -147.9] },
    ],
    lamps: [736.2, -218.4, 744, -218.4, 704.8, -187, 704.6, -180.6],
    shrubs: [715.2, -171.5, 715.1, -168.6, 714.9, -165.8, 714.8, -163, 714.6, -160.2, 714.5, -157.4],
  },
  islands: [
    { top: 'bark', p: [713.6, -173, 716.7, -173, 716.1, -155.6, 713, -155.6] },
    { top: 'bark', p: [729.6, -210.8, 735.9, -210.6, 735.9, -213.2, 729.6, -213.4] },
    { top: 'bark', p: [744.6, -210.2, 749.6, -210, 749.6, -212.6, 744.6, -212.8] },
  ],
};
