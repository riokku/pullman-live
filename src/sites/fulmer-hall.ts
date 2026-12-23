import type { SiteFix } from '../siteFixes';

/** The Fulmer Hall complex: the plaza over its underground laboratory, the beds along its north front and the courts on College Avenue. */
export const site: SiteFix = {
  name: 'Fulmer Hall',
  bare: true,
  paved: [
    { p: [944, 142, 988.6, 144.4, 990.6, 158, 987, 168, 983.7, 167.8, 983.8, 161.4, 944, 159.6], m: 'c' },
    { p: [997, 202, 1045.8, 203.4, 1045.6, 213, 997, 211], m: 'c' },
    { p: [1045.8, 212, 1069.2, 213.2, 1069, 216.8, 1045.6, 215.6], m: 'c' },
  ],
  islands: [
    { p: [944, 161.4, 965.7, 162.3, 965.5, 171.6, 943.6, 170.4], top: 'bark' },
    { p: [969.2, 162.5, 982.6, 163.1, 982.2, 172.6, 969, 172], top: 'bark' },
  ],
};
