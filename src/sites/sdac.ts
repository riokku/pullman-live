import type { SiteFix } from '../siteFixes';

/** SEL's SDAC building on Northeast Hopkins Court: the walk and terrace along its front and west side, the patio with the stone benches, the strip under its north wall, and the loading yard and walk at its east end, traced by eye over the aerial photos. The raised aprons on the north side are in `north-hill-lots.ts`. */
export const site: SiteFix = {
  name: 'SDAC',
  bare: true,
  paved: [
    // The front walk and the terrace with the tables.
    { p: [1165, -1936.6, 1182, -1936.6, 1182, -1969.6, 1192, -1969.6, 1192, -1936, 1282.6, -1936, 1282.6, -1927.8, 1165, -1930.2], m: 'c', yard: true },
    // The patio with the stone benches.
    { p: [1182.5, -2004, 1187, -2004.2, 1192, -2001, 1192, -1991, 1187, -1989.4, 1179, -1986.6, 1176.5, -1987.9, 1181, -1992.3, 1180, -1999.5], m: 'c', yard: true },
    // The strip between the north wall and the spaces.
    { p: [1187, -2004.2, 1301, -2002.9, 1301, -2001, 1190, -2001], m: 'c', yard: true },
    // The loading yard.
    { p: [1282.6, -1936, 1301.2, -1936, 1301.2, -1907.2, 1291.9, -1907.2, 1291.9, -1913.8, 1282.7, -1913.8], m: 'c', yard: true },
    // Where the trucks turn.
    { p: [1282.7, -1913.8, 1291.9, -1913.8, 1291.9, -1907.2, 1301.2, -1907.2, 1301.2, -1890, 1282.8, -1887.4], yard: true },
    // The walk past the sheds at the east end.
    { p: [1301.2, -1988, 1304.4, -1988, 1304.6, -1968, 1307, -1963.5, 1308.7, -1958, 1308.7, -1898.3, 1301.2, -1898.3], m: 'c', yard: true },
  ],
};
