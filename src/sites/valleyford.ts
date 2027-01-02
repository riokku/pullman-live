import type { SiteFix } from '../siteFixes';

/** The Valleyford Apartments: the lot below the building's white wall, traced from the aerial view. The mapped walk along the wall runs on the lowest walkway instead, as the photos show only grass behind the wall. */
export const site: SiteFix = {
  name: 'The Valleyford Apartments',
  paved: [
    { p: [902, -907.5, 903.3, -898, 903.2, -884, 872.9, -871.5, 866, -867, 860, -868, 859.5, -878, 862, -887, 868, -890, 877, -889.5, 890, -896.5, 893.8, -899.5, 893.6, -904] },
    { p: [889.4, -878.1, 890.7, -878.6, 892.3, -874.8, 891, -874.3], m: 'c', yard: true },
  ],
  bare: true,
  aisles: [
    { p: [868, -878.4, 897.5, -890.5], w: 6.5 },
  ],
  ways: {
    points: [[903, -883.9, 903.4, -884.6], [889.6, -878.4, 891.3, -875.4], [873.1, -871.6, 877.5, -869.7], [890.1, -874.6, 891.7, -874.5]],
  },
};
