import type { SiteFix } from '../siteFixes';

/** Planet Fitness on South Grand Avenue: the concrete under its two porches and the rounded corner by the street end, the asphalt lane round the back with its loading ramp, and the curb along the planted strip (the walk along the front, with its yellow curb, is part of the building's model). */
export const site: SiteFix = {
  name: 'Planet Fitness',
  paved: [
    { p: [-300.9, 1933.2, -296.8, 1937.7, -283.2, 1927.8, -298.2, 1939.2, -300.5, 1936.2, -320.8, 1952, -328.7, 1958.2, -331.6, 1956.9, -329.2, 1956.4] },
    { p: [-300.5, 1936.2, -283.2, 1927.8, -280.7, 1931.5, -295.3, 1942.9, -298.4, 1938.9], m: 'c' },
    { p: [-320.8, 1952, -328.7, 1958.2, -331.6, 1956.9, -335.4, 1956.6, -338.4, 1958.8, -338, 1962.4, -335.2, 1964.8, -326.1, 1966.4, -315.8, 1958.4, -318.7, 1954.7], m: 'c' },
    { p: [-298.8, 2000.9, -302.6, 2004.6, -300, 2010, -282.5, 2007, -265, 1994, -249.8, 1983.7, -236.3, 1973.2, -232.5, 1969.4, -228, 1923.4, -242.5, 1921, -260.5, 1919, -262, 1938, -263, 1954, -266.1, 1975.4] },
  ],
  // The survey took the sign over its door for a tree.
  notTrees: [[-302, 1939]],
  curbs: [[-335.2, 1964.8, -302.6, 2004.6], [-249.8, 1983.7, -236.3, 1973.2, -232.5, 1969.4, -228, 1923.4]],
};
