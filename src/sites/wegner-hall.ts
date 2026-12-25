import type { SiteFix } from '../siteFixes';

/** Wegner Hall: the walk along its front and the ones that lead to it from the car park and the garden court, and the concrete court and yard behind it. The brick-walled bed, the steps and the court's wall are part of the model. */
export const site: SiteFix = {
  name: 'Wegner Hall',
  bare: true,
  paved: [
    // The court along the south side, and the yard by the low wings.
    { p: [1171.6, 331.4, 1214.6, 334.4, 1219.6, 333.4, 1219.6, 318.6, 1230.6, 319.2, 1229.4, 344.2, 1227.6, 344.5, 1171.6, 341.8], m: 'c' },
  ],
  campus: {
    walks: [
      { m: 'concrete', turn: 3.5, p: [1160.8, 283.8, 1219.4, 287.4, 1219.2, 290.3, 1201.2, 289.2, 1201.2, 291.6, 1174, 290, 1174.2, 287.4, 1160.6, 286.7, 1157.6, 304.4, 1155.4, 303.6] },
      // From the car park.
      { m: 'concrete', turn: 3.5, p: [1203.2, 252, 1205.4, 252, 1205.8, 266.6, 1229.8, 267.6, 1229.7, 269.6, 1206, 268.7, 1206.6, 286.7, 1204, 286.5] },
      // The loop round the little garden court.
      { m: 'concrete', turn: 0, p: [1182.4, 266.6, 1184.4, 266.4, 1184.6, 271.8, 1187, 275, 1191.4, 276.4, 1195, 275.2, 1196.6, 271.4, 1198.6, 271.8, 1196.8, 276.6, 1192, 278.6, 1186.4, 277.4, 1186, 285.5, 1183.8, 285.4, 1184, 275.6, 1182.6, 272.6] },
    ],
    lamps: [1180.6, 281.8, 1207.8, 285.4],
  },
};
