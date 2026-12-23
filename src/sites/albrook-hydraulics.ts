import type { SiteFix } from '../siteFixes';

/** The Albrook Hydraulics Laboratory: its yard, the two drives with grass between them, and the parking spaces by the uphill hall. */
export const site: SiteFix = {
  name: 'Albrook Hydraulics Laboratory',
  paved: [
    { p: [463.2, 9.8, 476.8, 8.2, 477.4, 12, 493, 10, 492, 1.4, 505.2, 0.2, 508.8, 1.6, 500.2, 9.6, 492.4, 18.2, 482, 34.4, 468.4, 33] },
  ],
  aisles: [{ p: [494.6, 12, 506, 10.6], w: 5.4 }],
  islands: [
    { p: [467.8, 12.6, 470.6, 12.4, 475.4, 31, 473.4, 33, 471, 31.4] },
    { p: [477.6, 14.2, 480.4, 13.9, 482.8, 22, 481.4, 24.6, 479, 23.4] },
  ],
};
