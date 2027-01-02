import type { SiteFix } from '../siteFixes';

/** The Pullman Armory: asphalt down both sides and behind, and concrete from the front steps to the sidewalk, where the map had grass. */
export const site: SiteFix = {
  name: 'Pullman Armory',
  paved: [
    { p: [74.6, 157, 67, 157.5, 67.5, 130, 71.5, 117.5, 104, 113, 112, 116, 113.5, 127, 108.5, 131, 112, 149.5, 105.5, 151, 98.6, 126.3, 71.2, 131.6], yard: true },
    { p: [74.2, 153, 103.8, 147.8, 105.5, 152.2, 74.8, 158.8], m: 'c', yard: true },
  ],
  // The blue spruce by the front steps: the survey has it a little too near the wall, so it's part of the building's model.
  notTrees: [[94, 151]],
};
