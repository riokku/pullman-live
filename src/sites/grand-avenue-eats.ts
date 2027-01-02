import type { SiteFix } from '../siteFixes';

/** Pizza Hut, the church beside it, Golden Teriyaki and Starbucks on Grand Avenue: their lots and lanes, from the aerial photo. */
export const site: SiteFix = {
  name: 'Grand Avenue places to eat',
  paved: [
    // Between Pizza Hut and the church, up past Golden Teriyaki to the street.
    { p: [306, -1080, 324.4, -1097, 343.6, -1115.6, 352.6, -1124.5, 372, -1128, 384, -1122.5, 379.5, -1112.8, 373.6, -1109.8, 357.4, -1118, 349.6, -1102.4, 341.2, -1092.2, 332, -1070, 349.5, -1061, 341.4, -1044.6, 320.5, -1053.2, 311.33, -1052.83, 321.33, -1057, 311.33, -1075.33] },
    // Starbucks: the lot behind, and the lane round it past both windows.
    { p: [498.3, -933.6, 525.3, -921.8, 524.4, -913.9, 526.4, -912.8, 527.3, -893.6, 524.7, -892.5, 520.8, -888, 514, -889.7, 489.3, -900.4, 483.1, -904.9, 481.4, -911.6, 484.2, -920.6, 489.8, -927.4, 496, -930.2], yard: true },
  ],
  aisles: [
    { p: [318, -1066.9, 344, -1054.4], w: 6.5 },
    { p: [318, -1076, 347, -1109], w: 7 },
  ],
  islands: [
    // Pizza Hut: the walk to its door and along the lot, and its planted corner.
    { p: [320.57, -1052.81, 340.28, -1043.03, 341.3, -1045.09, 321.59, -1054.87], top: 'concrete' },
    // Golden Teriyaki: the walk along its front.
    { p: [348.65, -1100.36, 364.34, -1091.95, 365.42, -1093.98, 351.24, -1101.59, 358.32, -1114.81, 356.83, -1115.61], top: 'concrete' },
    // Starbucks: the patio, the walk by its door, and the bed between the lane and the way in.
    { p: [511.34, -895.95, 514.84, -894.22, 519.11, -902.82, 515.61, -904.55], top: 'concrete' },
    { p: [495.77, -914.29, 515.57, -904.46, 516.37, -906.07, 496.57, -915.9], top: 'concrete' },
    { p: [489.93, -908.82, 491.28, -906.58, 496.04, -916.17, 492.94, -919.38, 490.27, -915.35] },
  ],
  bare: true,
};
