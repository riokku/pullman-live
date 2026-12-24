import type { SiteFix } from '../siteFixes';

/** Johnson Tower: the asphalt between the tower's south foot and the hall's yard, and the last few steps to the hall's east door. The bed and walks at the tower's foot are in campus-todd-and-johnson.ts, the rest of the walk east in campus-troy-mall.ts. */
export const site: SiteFix = {
  name: 'Johnson Tower',
  bare: true,
  paved: [
    { p: [1079.4, 152.6, 1084.6, 152.8, 1086.6, 159.4, 1087.4, 159.6, 1086.6, 170.4, 1076.6, 170.2, 1075.4, 166, 1078.9, 158.2] },
    { p: [1112.4, 132, 1117, 132.1, 1117, 135, 1112.2, 134.9], m: 'c' },
  ],
};
