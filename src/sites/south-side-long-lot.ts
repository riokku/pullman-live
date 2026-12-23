import type { SiteFix } from '../siteFixes';

/** The long lot south of town: a planted end either side of its way in. */
export const site: SiteFix = {
  name: 'Lot along the road at x 470, z 1624',
  islands: [
    // North of the way in.
    { p: [474.4, 1618.8, 475.8, 1616.6, 479.3, 1615.8, 481.9, 1615.8, 481.9, 1621.7, 481, 1622.2, 475.5, 1622, 474.4, 1621.3, 473.9, 1620.2], top: 'bark' },
    // South of the way in.
    { p: [473.1, 1631.2, 474, 1629.8, 476.6, 1629.4, 481, 1629.4, 481.3, 1632.9, 474.4, 1632.9, 473.3, 1632] },
  ],
};
