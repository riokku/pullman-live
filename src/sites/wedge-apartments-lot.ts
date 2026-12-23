import type { SiteFix } from '../siteFixes';

/** The apartments lot with a wedge of grass between two rows that meet at an angle. */
export const site: SiteFix = {
  name: 'Apartments lot with a green wedge',
  islands: [
    // The north end of the wedge.
    { p: [2188.1, -1332.3, 2190.4, -1334.2, 2193.5, -1334.1, 2195.8, -1331.8, 2196.3, -1329.4, 2192.5, -1328.7, 2190.4, -1328.5, 2189.4, -1329.7], top: 'bark' },
    // The green wedge.
    { p: [2188.3, -1326.1, 2192.5, -1326.6, 2192.4, -1308.7, 2180.8, -1308.4, 2177.9, -1308.9, 2177.7, -1310.4, 2178.9, -1313.6] },
    // The south-west corner of the wedge.
    { p: [2172.1, -1310.2, 2173.7, -1310.8, 2175.8, -1309.9, 2177.6, -1307.8, 2177.9, -1305.7, 2177.7, -1303.9, 2176, -1303.2, 2174.2, -1304.2, 2172.7, -1307.3], top: 'bark' },
    // The south-east corner of the wedge.
    { p: [2192.6, -1308.6, 2195.4, -1308.8, 2196.4, -1307.5, 2195.6, -1305.2, 2193.3, -1303.8, 2191.6, -1304.2, 2191.2, -1306.3], top: 'bark' },
  ],
};
