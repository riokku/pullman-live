import type { SiteFix } from '../siteFixes';

/** The small lot off Grand Avenue: a long bark strip between its rows with a wide south end. */
export const site: SiteFix = {
  name: 'Grand Avenue lot',
  islands: [
    // The long strip.
    { p: [-410.5, 262.2, -407.7, 263.8, -410.1, 266.5, -416.6, 275, -423.1, 284.7, -429.6, 294.5, -434.1, 302.2, -436.1, 301.8, -432, 293.6, -423.1, 281.9, -418.2, 272.6, -414.2, 267.7], top: 'bark' },
    // The south end of the strip.
    { p: [-442.9, 302.4, -442.5, 301.8, -436.2, 302.7, -433.6, 302.6, -431.2, 303.5, -431.6, 305.2, -436.1, 304.8, -443, 303.5], top: 'bark' },
  ],
};
