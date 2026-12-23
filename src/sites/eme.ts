import type { SiteFix } from '../siteFixes';

/** The Electrical and Mechanical Engineering building: the paving at its street doors, under the footbridge, and the apron at the head of its yard. */
export const site: SiteFix = {
  name: 'Electrical and Mechanical Engineering Building',
  islands: [
    // From the pavement to the street doors.
    { p: [626.2, 51.2, 634.6, 51.9, 634, 61, 625.8, 60.4], top: 'concrete' },
    // The concrete apron at the head of the yard.
    { p: [585.9, 59.6, 604.8, 60.9, 604.5, 63.9, 585.7, 62.6], top: 'concrete' },
  ],
};
