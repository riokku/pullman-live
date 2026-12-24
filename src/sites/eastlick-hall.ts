import type { SiteFix } from '../siteFixes';

/** Eastlick Hall: the brick terrace on its west side, the plaza at its north door and the service court on its east side. */
export const site: SiteFix = {
  name: 'Eastlick Hall',
  bare: true,
  paved: [
    { p: [801.2, 102.4, 806.8, 102.8, 806.2, 115.8, 819, 116.4, 817.6, 141.2, 800.4, 140.6], m: 'c' },
    { p: [803.5, 96.6, 822, 95.4, 836.5, 91.4, 840.5, 93, 848.6, 105, 821, 104, 803.3, 102], m: 'c' },
    { p: [849.4, 109.8, 857.6, 110.4, 856, 148.6, 847.4, 148.2], m: 'c' },
  ],
};
