import type { SiteFix } from '../siteFixes';

/** The rough lot beside the sheds at x 960, z 1250: the grass bank between it and the street. */
export const site: SiteFix = {
  name: 'Lot beside the long sheds',
  islands: [
    // North of the way in.
    { p: [967, 1219, 980, 1219, 981, 1241.3, 975.9, 1245.5, 975.1, 1261.4, 976, 1263, 973.4, 1262, 972.2, 1251, 969.8, 1239.8, 968, 1227] },
    // South of the way in.
    { p: [971.8, 1277, 983.2, 1276.8, 982.6, 1279.4, 981.2, 1285.5, 979.2, 1293.4, 977, 1301.2, 975, 1306.8, 974.8, 1293.4, 973.4, 1287.2, 972.2, 1280.4], top: 'bark' },
  ],
};
