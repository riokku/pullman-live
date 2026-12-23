import type { SiteFix } from '../siteFixes';

/** The long lot beside the building with solar panels on its roof: five small beds in a line down the middle. */
export const site: SiteFix = {
  name: 'Solar roof building lot',
  islands: [
    // The first bed from the north.
    { p: [-400.1, 1119.2, -397.6, 1117.9, -390.3, 1118.1, -389.7, 1120.6, -391.3, 1122.7, -398.6, 1122.9, -400.1, 1121.7], top: 'bark' },
    // The second bed from the north.
    { p: [-403.2, 1171.1, -400.7, 1170, -393.4, 1170.3, -392.8, 1173.2, -394.5, 1174.8, -401.8, 1174.8, -403, 1173.4], top: 'bark' },
    // The third bed from the north.
    { p: [-405.1, 1204.4, -403.8, 1203.2, -395.5, 1203.2, -394.5, 1205.7, -395.5, 1207.4, -403.8, 1207.6], top: 'bark' },
    // The fourth bed from the north.
    { p: [-406.3, 1228.6, -404.9, 1227.4, -397.6, 1227.4, -396.1, 1229.7, -397.2, 1231.8, -405.3, 1232], top: 'bark' },
    // The last bed.
    { p: [-407.2, 1247.8, -404.9, 1246.1, -397.6, 1246.8, -398, 1249.9, -402.8, 1251.2, -406.3, 1249.9], top: 'bark' },
  ],
};
