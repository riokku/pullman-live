import type { SiteFix } from '../siteFixes';

/** Dana Hall: the paved forecourts between the pavement and its two street doors, and the asphalt yard along its back. */
export const site: SiteFix = {
  name: 'Dana Hall',
  paved: [
    // The yard behind it, wider than the lane OpenStreetMap maps.
    { p: [592.3, 101.4, 605.4, 102.2, 604.6, 117.4, 602.6, 117.3, 599.4, 167, 592.4, 166.4, 591.9, 140] },
  ],
  islands: [
    // The north doors' forecourt.
    { p: [627.6, 82, 629.6, 80.4, 632.2, 79.4, 631, 95, 629, 92.6, 626.9, 91], top: 'concrete' },
    // The south doors' forecourt.
    { p: [623.6, 141, 626, 140.6, 628.4, 138.8, 627.7, 150.8, 625.4, 149.2, 623, 149], top: 'concrete' },
  ],
  curbs: [
    // The lawn's edge across the yard.
    [591.9, 104, 591.9, 140, 592.4, 166],
  ],
};
