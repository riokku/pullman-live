import type { SiteFix } from '../siteFixes';

/** The small three-sided campus lot: planted beds round the spaces in its middle. */
export const site: SiteFix = {
  name: 'Three-sided campus lot',
  islands: [
    // The west bed.
    { p: [1231.1, 151.8, 1231.7, 150.1, 1233.3, 149.1, 1236.4, 149, 1237.8, 149.8, 1232.9, 152.7, 1232.6, 153.9, 1231.9, 153.4], top: 'bark' },
    // The small bed between the rows.
    { p: [1240.6, 149.4, 1243.7, 149.8, 1244.1, 152.9, 1243.4, 154.6, 1242, 153.6, 1240.7, 151.5], top: 'bark' },
    // The long bed on the south side.
    { p: [1242.4, 166.1, 1243.4, 165, 1245.4, 162.3, 1244.7, 158.4, 1246.1, 155.7, 1248.9, 155, 1253.8, 155.7, 1258, 152.9, 1260, 152.9, 1260.2, 153.6, 1254.5, 159.1, 1247.1, 166.3, 1245.4, 167.8, 1243.9, 167.9, 1243.1, 166.8], top: 'bark' },
  ],
};
