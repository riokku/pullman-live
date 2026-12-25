import type { SiteFix } from '../siteFixes';

/**
 * McEachern halls: the pale plaza at the commons' door with the darker court beside it, and the end of the
 * drive that comes up to it from the street. Traced over the aerial photo.
 */
export const site: SiteFix = {
  name: 'McEachern halls',
  paved: [{ yard: true, p: [1094, 485.6, 1100.6, 485, 1104.8, 488.6, 1106.6, 492, 1106.6, 501, 1102.6, 501, 1101.6, 495.6, 1096.4, 490.6] }],
  campus: {
    walks: [
      { m: 'concrete', turn: 60, p: [1102, 467.6, 1106.6, 467.6, 1108.5, 474, 1108.2, 489.6, 1104.8, 488.6, 1100.6, 485, 1092, 485, 1092, 483, 1100, 482.7, 1100.2, 474.6, 1102, 470] },
      { m: 'cobble', turn: 38, p: [1090.8, 466, 1097, 461, 1101, 462, 1102, 470, 1097, 473.5] },
    ],
  },
};
