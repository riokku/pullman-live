import type { SiteFix } from '../siteFixes';

/** Safeway on Bishop Boulevard: the concrete loading ramp down its west side, the drive to it, and the paved cafe corner by the east end (the walk along the front is part of the building's model). */
export const site: SiteFix = {
  name: 'Safeway',
  bare: true,
  paved: [
    { p: [-111.6, 1636.5, -100, 1636.8, -100, 1674.5, -111.8, 1674.5], m: 'c' },
    { p: [-111.8, 1674.5, -100, 1674.5, -98.6, 1679.5, -98.3, 1684, -101.6, 1683.8, -106.8, 1689.6, -112, 1695.4, -122, 1693, -122, 1681.5, -114, 1680.5] },
    { p: [-31.2, 1680.8, -12.8, 1681.6, -12.4, 1690.4, -16, 1688, -22, 1686.4, -31.2, 1686.1], m: 'c' },
  ],
};
