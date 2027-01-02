import type { SiteFix } from '../siteFixes';

/** The little drive-through by the Armory: asphalt all round it, and the curbs that lead its lane past the order board to the window, where the map had grass. */
export const site: SiteFix = {
  name: 'The drive-through on East Main',
  paved: [
    { p: [47.5, 121, 67.5, 121, 67.5, 130, 69.5, 142, 74, 156, 68, 157, 46, 157], yard: true },
    { p: [49, 155.5, 74, 156.5, 74, 160, 49, 162], m: 'c', yard: true },
  ],
  bare: true, // the survey took the cover over the order board for a bush
  curbs: [
    [48.5, 130.6, 53, 129.8, 58.5, 129.7, 62, 131, 64.6, 134.5, 65.9, 139, 65.9, 145.5],
  ],
};
