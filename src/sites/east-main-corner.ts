import type { SiteFix } from '../siteFixes';

/** The small building at East Main and Spring Street: its drive and the lot behind, and the paved corner in front, where the map had grass. */
export const site: SiteFix = {
  name: 'East Main and Spring Street',
  paved: [
    { p: [105.5, 113, 113, 111, 117, 121, 113.5, 127.5, 109, 131, 113.5, 138, 113.5, 145, 106.5, 147.5], yard: true },
    { p: [117, 140.5, 121.5, 141, 125, 137, 129.5, 138.5, 126, 147, 113, 150.5, 113.5, 141], m: 'c', yard: true },
  ],
};
