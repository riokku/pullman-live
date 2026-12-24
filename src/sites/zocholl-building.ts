import type { SiteFix } from '../siteFixes';

/** SEL's Zocholl Building on Northeast Schweitzer Drive: the walks round it, the crossing to its front doors, the drives beside it and the yard at its north end, and the footbridge from its top floor over the drive to the Zocholl 2 Building's lot, traced by eye over the aerial photos. */
export const site: SiteFix = {
  name: 'Zocholl Building',
  bare: true,
  paved: [
    // The walk along the front, with the planted squares in it.
    { p: [767.9, -1721.5, 797, -1647.1, 798.9, -1643, 797.5, -1638.8, 795.4, -1639, 791.6, -1644.4, 781.3, -1673, 775.2, -1686.9, 765.2, -1710, 757, -1734.8, 754.5, -1740, 758, -1741.5, 761, -1733], m: 'c', yard: true },
    // The front drive.
    { p: [753.4, -1722.5, 751, -1733, 757, -1734.8, 765.2, -1710, 775.2, -1686.9, 781.3, -1673, 791.6, -1644.4, 795.4, -1639, 791.5, -1631.8, 786.5, -1633.7, 755, -1716.8], yard: true },
    // The walks under the south and east walls.
    { p: [797, -1647.1, 833.8, -1661.3, 804.7, -1735.7, 806.5, -1737.3, 815.6, -1713.4, 821.5, -1699, 825, -1695, 825.2, -1690, 829.9, -1677.6, 836, -1661.5, 838.5, -1655, 837.5, -1653.4, 836.2, -1656.9, 798.9, -1643], m: 'c', yard: true },
    // The back drive.
    { p: [806.5, -1737.3, 811.2, -1740.8, 842.9, -1658.7, 843.4, -1651.4, 842.7, -1639.7, 837.5, -1653.4, 838.5, -1655, 836, -1661.5, 829.9, -1677.6, 825.2, -1690, 825, -1695, 821.5, -1699, 815.6, -1713.4], yard: true },
    // The concrete yard at the north end.
    { p: [765.7, -1733.5, 767.1, -1737, 781.7, -1743, 782, -1726.9, 769, -1721.9], m: 'c', yard: true },
    // Where trucks come in to it.
    { p: [781.7, -1743, 792.5, -1747.3, 792, -1754, 801, -1757.5, 803, -1752, 811.2, -1740.8, 806.5, -1737.3, 804.7, -1735.7, 782, -1726.9], yard: true },
  ],
  islands: [
    // The planted corner by the yard.
    { p: [760.5, -1741, 766, -1743, 767.1, -1737, 765.7, -1733.5, 764.5, -1730.5, 761, -1733], top: 'bark' },
    // The planted squares along the front walk.
    { p: [767.7, -1712.6, 769.1, -1708.9, 767.7, -1708.4, 766.3, -1712.1], top: 'bark' },
    // Another.
    { p: [770.9, -1703.9, 772.3, -1700.2, 770.9, -1699.7, 769.5, -1703.4], top: 'bark' },
    // Another.
    { p: [774.3, -1695.5, 775.7, -1691.8, 774.3, -1691.3, 772.9, -1695], top: 'bark' },
    // Another.
    { p: [784.5, -1671.9, 785.9, -1668.2, 784.5, -1667.7, 783.1, -1671.4], top: 'bark' },
    // Another.
    { p: [787.4, -1664, 788.8, -1660.3, 787.4, -1659.8, 786, -1663.5], top: 'bark' },
    // Another.
    { p: [790.6, -1656.2, 792, -1652.5, 790.6, -1652, 789.2, -1655.7], top: 'bark' },
  ],
  // The survey took the footbridge's lattice towers for trees.
  notTrees: [[836, -1703], [837, -1700], [838, -1698], [847, -1706]],
  // The crossing to the front doors is concrete right over the drive, so it's laid on top of it.
  campus: { walks: [{ m: 'concrete', turn: 69, p: [768.3, -1681.6, 772.7, -1670.1, 781.1, -1673.3, 776.3, -1684.7] }] },
  // The footbridge leaves the building level with its top floor and meets the hill at the far end.
  bridgeRises: [[820.1, -1696.3, 8.7]],
};
