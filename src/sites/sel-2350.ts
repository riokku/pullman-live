import type { SiteFix } from '../siteFixes';

/** SEL's plant at 2350 Northeast Hopkins Court: the walks to its doors, the fenced yard behind the south block, the drive to it, the generator's pad and the planted strips, traced by eye over the aerial photos. */
export const site: SiteFix = {
  name: 'SEL 2350',
  bare: true,
  concreteDrives: [[733.7, -2174.1, 755.2, -2173.7, 760.8, -2170.2, 767, -2170.2, 767, -2079.2, 789.7, -2079, 789.6, -2077, 790.5, -2065.6, 731.5, -2066.2, 731.1, -2129.3, 734.3, -2129.9]],
  paved: [
    // The walk from the street to the north door.
    { p: [786.3, -2181.5, 787.8, -2181.5, 787.8, -2169.4, 786.3, -2169.4], m: 'c', yard: true },
    // The walk from the street to the west entrance.
    { p: [761, -2181.5, 762.4, -2181.5, 762.4, -2166, 765.7, -2166, 765.7, -2157.5, 760.6, -2157.5, 760.8, -2170.2, 761, -2170.2], m: 'c', yard: true },
    // The step out between the blocks.
    { p: [755.6, -2128.8, 762.8, -2128.8, 762.8, -2120.9, 755.6, -2120.9], m: 'c', yard: true },
    // Where trucks stop by the south block.
    { p: [747.4, -2106.4, 747.4, -2107.9, 762.3, -2107.9, 762.3, -2105, 766.8, -2105, 766.8, -2080.7, 765.1, -2080.7, 765.2, -2094.4, 761.1, -2094.4, 760.3, -2106], m: 'c', yard: true },
    // The walk along the east side, and across to the next lot.
    { p: [796.8, -2163, 798.4, -2163, 798.4, -2138.3, 807.9, -2138.9, 807.9, -2137.4, 799.4, -2136.8, 799.4, -2133.5, 798.3, -2133, 798.3, -2105, 796.7, -2105], m: 'c', yard: true },
    // The generator's pad.
    { p: [796.8, -2171.5, 801.5, -2171.5, 801.5, -2163, 798.4, -2163, 796.8, -2163], m: 'c', yard: true },
    // The yard, and the drive to its gate.
    { p: [792.2, -2105, 796.7, -2105, 796.4, -2097.6, 799.6, -2091.6, 801, -2086.5, 801.3, -2080.6, 801.3, -2071.2, 799, -2068, 798.7, -2060.5, 790.6, -2060.5, 790.5, -2065.6, 789.7, -2079, 791.6, -2079.2, 792.2, -2080.6], m: 'c', yard: true },
  ],
  islands: [
    // The strip under the south windows.
    { p: [768.5, -2080.5, 791.4, -2080.4, 790.9, -2079.2, 768.5, -2079.3], top: 'bark' },
    // The bed with the row of firs.
    { p: [735, -2071.3, 765.4, -2070.6, 765.4, -2066.4, 735, -2066.6], top: 'bark' },
    // The one with the tree by the way in.
    { p: [784.6, -2072.8, 788.7, -2072.8, 789.6, -2066.2, 786.2, -2066.2], top: 'bark' },
  ],
  // The rows of spruces, still green in the winter aerial photo.
  spruces: [[741, -2065], [748, -2064], [753, -2065], [760, -2065], [765, -2066], [790, -2068], [731, -2071], [722, -2066], [731, -2084], [723, -2081], [732, -2108], [731, -2120], [734, -2144], [729, -2146], [732, -2165], [731, -2176], [746, -2172], [720, -2169], [806, -2165], [806, -2168]],
};
