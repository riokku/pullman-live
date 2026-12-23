import type { SiteFix } from '../siteFixes';

/** Abelson Hall: the juniper beds between it and the mall's steps, and the walk through them to its south wing. */
export const site: SiteFix = {
  name: 'Abelson Hall',
  paved: [{ p: [902.6, 178.6, 911, 179.1, 910.8, 181.6, 902.5, 181.1], m: 'c' }],
  islands: [
    { p: [905.6, 132.8, 910.4, 133.1, 909.8, 143.2, 905, 142.9], top: 'bark' },
    { p: [905.4, 148.6, 910.8, 149, 909, 178, 903.6, 177.7], top: 'bark' },
    { p: [902.8, 182.6, 908.6, 183, 907.8, 195.9, 889.8, 194.7, 889.9, 193.4, 902.1, 194.1], top: 'bark' },
  ],
};
