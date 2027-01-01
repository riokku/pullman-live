import type { SiteFix } from '../siteFixes';

/** Bishop Place Senior Living: the drop-off drive and its two small lots on the north-east, and the row of spaces along the south. */
export const site: SiteFix = {
  name: 'Bishop Place Senior Living',
  paved: [
    // The drive in from SE Klemgard Street, under the big canopy, with the lots at either end.
    { p: [459, 1690, 481, 1690, 481, 1680, 489, 1680, 489.5, 1698, 496, 1702, 502, 1711, 506, 1715, 514, 1718, 525, 1719, 529, 1723, 527.5, 1739, 508, 1739.5, 501, 1738.5, 494, 1729.5, 486, 1721.5, 481, 1718, 477, 1712, 475, 1711, 459, 1711] },
    // The walks: from the drop-off to the door, and along the east wing's lawn.
    { p: [487.3, 1719.4, 493.5, 1725.7, 485.9, 1733.2, 479.7, 1727], m: 'c' },
    { p: [486.5, 1727, 488.5, 1725.5, 494, 1729.5, 502, 1738.5, 507, 1739.5, 507, 1741, 501, 1740.3, 493, 1731.5], m: 'c' },
    // The spaces and the walk in front of the west building.
    { p: [367, 1803.4, 385, 1803.6, 423, 1813.6, 422.5, 1823.2, 367, 1807.6] },
    { p: [371, 1801.8, 388, 1802, 424, 1811.9, 423.6, 1813.7, 385, 1803.7, 371, 1803.5], m: 'c' },
    { p: [397, 1798.6, 407, 1798.6, 407, 1803, 403.2, 1803, 403.2, 1808, 400.4, 1807, 400.4, 1803, 397, 1803], m: 'c' },
  ],
  aisles: [
    { p: [460, 1701.2, 476, 1701.2], w: 7 },
    { p: [508, 1729.4, 526, 1729.4], w: 6.4 },
  ],
  islands: [
    { p: [494, 1707, 498, 1707.5, 500, 1711, 498.8, 1714, 496.8, 1712, 493, 1708.5], top: 'bark' },
    { p: [475.4, 1705.5, 478, 1705.8, 481, 1712, 484, 1717.6, 481, 1717.4, 477, 1711.6], top: 'grass' },
  ],
  // The map's outline leaves out the west building's bays and the entrance canopies, whose roofs the survey took for trees.
  newRoofs: [
    [367, 1745, 384, 1745, 384, 1720, 399, 1720, 399, 1798, 367, 1798],
    [481, 1707, 500, 1707, 500, 1719, 484, 1735, 472, 1726, 472, 1712],
  ],
};
