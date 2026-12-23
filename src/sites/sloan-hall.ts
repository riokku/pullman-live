import type { SiteFix } from '../siteFixes';

/** Sloan Hall: the paving under the street canopy, the beds either side of it, the courtyard's floor and the terrace at the back door. */
export const site: SiteFix = {
  name: 'Sloan Hall',
  islands: [
    // The paving from the pavement to the doors, under the canopy.
    { p: [630.6, 11.8, 637.7, 12.3, 637.2, 20.8, 629.7, 20.2], top: 'concrete' },
    // The bed along the brick wall, north of the canopy, with the name board.
    { p: [632, -1.3, 638.4, -0.7, 637.7, 11.9, 630.9, 11.4], top: 'bark' },
    // The planted strip along the brick end, south of the canopy.
    { p: [629.8, 20.8, 632.3, 21, 630.2, 46.9, 627.7, 46.7], top: 'bark' },
    // The courtyard's paved side.
    { p: [589, 2.8, 616.6, 5, 616.1, 11.1, 607.1, 10.3, 605.7, 9, 588.6, 7.6], top: 'concrete' },
    // The terrace by the lane, at the north-west corner.
    { p: [556, -13.6, 559.9, -13.4, 560.6, -5.4, 566.2, -4.9, 565.9, 0.2, 560.4, -0.2, 555.4, 1.4], top: 'concrete' },
  ],
};
