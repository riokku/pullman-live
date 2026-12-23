import type { SiteFix } from '../siteFixes';

/** The curved lot between the street and the railway: a hooked grassy bed and a small one at the south end. */
export const site: SiteFix = {
  name: 'Lot by the railway',
  islands: [
    // The hooked bed.
    { p: [373.5, 129.3, 375.8, 125.8, 380.9, 123.8, 383.5, 125.2, 383.2, 126.7, 379, 128.4, 380.9, 131.5, 385.8, 140.2, 381.8, 143.3, 377.9, 137.4, 374.1, 132.1] },
    // The small bed at the south end.
    { p: [413.2, 165.9, 417.2, 165.7, 417.9, 169.8, 414.7, 170, 413.4, 168.5], top: 'bark' },
  ],
};
