import type { SiteFix } from '../siteFixes';

/** The Hampton Inn on Bishop Boulevard: its garden and lawn, the bar's terrace, the paving at its doors and the beds along its walls. */
export const site: SiteFix = {
  name: 'Hampton Inn Pullman',
  islands: [
    // The lawn between the two wings.
    { p: [774, 1670.6, 772, 1677.6, 771, 1687.5, 769.7, 1697.2, 769.1, 1703.3, 788.7, 1694.5, 787.9, 1693.2, 789.1, 1680.5, 790.8, 1678.9, 791.4, 1671.8], top: 'grass' },
    // The garden's patio, outside the breakfast room.
    { p: [793.6, 1672, 810, 1673.6, 809.4, 1681.3, 791.3, 1689.3, 791.2, 1681.4, 792.9, 1679.7], top: 'concrete' },
    // The planting between the patio and the walk.
    { p: [791.2, 1690.2, 809.8, 1682, 810.8, 1674.6, 818.3, 1675.3, 817.7, 1681.4, 791.2, 1693.3], top: 'bark' },
    // The bed beside the walk to the front door.
    { p: [820.5, 1675.4, 825.1, 1675.9, 824.8, 1678.2, 819.9, 1680.4], top: 'bark' },
    // The bar's terrace.
    { p: [811, 1647.6, 832.4, 1650, 831.4, 1659.2, 830, 1659.1, 830.3, 1655.7, 810.3, 1653.5], top: 'concrete' },
    // The paving at the front door.
    { p: [829.2, 1665.7, 831, 1665.9, 829.9, 1676.3, 828.1, 1676.1], top: 'concrete' },
    // The bed beside the drive-through canopy, with the flagpole.
    { p: [841.6, 1658.5, 843.4, 1661, 844.9, 1668, 845.5, 1674, 845, 1679, 842.5, 1681.3, 839.5, 1680.3, 838.3, 1677, 838.4, 1673.2, 841.3, 1672.4], top: 'bark' },
    // The west wing's south door.
    { p: [744.3, 1702.2, 767.9, 1704.8, 767.6, 1707.6, 744, 1705], top: 'concrete' },
    // The bed along the west side.
    { p: [749.3, 1646.6, 752, 1646.9, 750, 1667, 746.1, 1702.2, 742.6, 1701.8, 746.4, 1667.7], top: 'bark' },
    // The bed along the north side.
    { p: [752.6, 1645, 809.6, 1651.4, 809.6, 1653.6, 752.4, 1647.3], top: 'bark' },
  ],
};
