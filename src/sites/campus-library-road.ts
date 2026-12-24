import type { FlatPoints } from '../data';
import type { SiteFix } from '../siteFixes';

/** The mall's edges south of Terrell Mall, as z, x pairs going south. */
const WEST = [43.4, 919.4, 62, 918.7, 73.6, 917.9, 103.4, 915.9, 104.5, 912.8, 122.4, 912.1, 140, 910.9, 141, 914.9, 156, 914.7, 174, 913.8, 193, 912.7, 200.8, 912, 200.9, 904.6, 211.3, 904.5];
const EAST = [43.4, 925.4, 56, 924.7, 63, 927.7, 69.4, 931.9, 86, 931.1, 92.7, 931, 97, 932.7, 101.5, 936, 108, 936, 114.4, 935, 121, 935, 121.1, 930.7, 138, 930, 138.5, 927.2, 143.5, 926.8, 148, 930.6, 174, 930.5, 175, 929.4, 185, 928.6, 193.5, 929.7, 202.7, 931.3, 211.3, 932.5];
/** A pale band crosses the mall every nine metres or so: where each starts (z at the mall's middle), and how deep it is. */
const BANDS = [73.6, 82.6, 91.6, 101, 110.6, 119.7, 128.7, 137.8, 147.3, 156.4, 165.6, 174.6, 183.7, 192.8, 201.3];
const BAND = 2.5;
/** The bands run a little south of east: so many metres for each metre along. */
const LEAN = 0.057;

function xAt(edge: readonly number[], z: number): number {
  let i = 0;
  while (i + 4 < edge.length && edge[i + 2] < z) i += 2;
  return edge[i + 1] + ((edge[i + 3] - edge[i + 1]) * (z - edge[i])) / (edge[i + 2] - edge[i]);
}

/** The mall from one z to another, wall to wall. */
function across(from: number, to: number): FlatPoints {
  const side = (edge: readonly number[]) => [from, ...edge.filter((z, i) => i % 2 === 0 && z > from && z < to), to].map((z) => [xAt(edge, z), z]);
  return [...side(WEST), ...side(EAST).reverse()].flatMap(([x, z]) => [+x.toFixed(2), +(z + LEAN * (x - 917)).toFixed(2)]);
}

/** The grey pavers between one band and the next. */
const FIELDS = [43.4, ...BANDS.map((z) => z + BAND)].map((from, i) => across(from, BANDS[i] ?? 210.2));

/**
 * Library Road Mall north of Bryan Hall, up to the Chinook Student Center, and south from Terrell
 * Mall down to College Mall, with its long stepped stretch: flights of low steps beside a ramp, clipped
 * beds between them. Traced over the aerial photo; the grey pavers with their pale bands, the
 * steps, rails, beds and block wall are from the photo of it in WSU's 2025 design guidelines.
 */
export const site: SiteFix = {
  name: 'Library Road Mall',
  campus: {
    walks: [
      // South of Terrell Mall: pale bands, with grey pavers between.
      { m: 'concrete', turn: 3.3, p: across(43.4, 211.3) },
      ...FIELDS.map((p) => ({ m: 'cobble' as const, over: 1 as const, turn: 3.3, p })),
      // The crossing between the two long beds, and on to Abelson Hall's side door.
      { m: 'concrete', over: 2, turn: 3.3, p: [919.5, 180, 922.9, 180.2, 922.9, 182.6, 919.5, 182.4] },
      { m: 'concrete', turn: 3.3, p: [904.8, 179.2, 913.6, 179.6, 913.4, 182, 904.8, 181.6] },
      // The way up beside College Hall, and the corner where the walk to Todd Hall leaves.
      { m: 'concrete', turn: 100, p: [938, 45.2, 940, 45.2, 939.6, 53, 938.6, 62, 935, 71.4, 941, 75, 951.8, 75.9, 951.8, 78.5, 941, 78.2, 939.9, 79.7, 938, 81.6, 937.6, 85.8, 932.7, 88.9, 931, 86.9, 931.9, 70.3, 935.8, 59, 937.6, 53] },
      { m: 'concrete', turn: 4, p: [936, 103.4, 946.4, 104.5, 956, 104.2, 956, 107.4, 938, 107.2, 938, 108.8, 936, 108.8] },
      // Fulmer Hall's upper terrace, over the wall.
      { m: 'concrete', turn: 3.3, p: [930.8, 121.8, 934.8, 122, 934.8, 132.8, 946, 132.8, 950, 137, 957, 138.5, 957, 160.4, 943.9, 159.8, 943.9, 141, 934.9, 140.6, 934.2, 152, 933.4, 152, 933.6, 140, 930.2, 138.6] },
      // In front of Abelson Hall's north door.
      { m: 'cobble', turn: 3.3, p: [900.6, 117.3, 912.3, 118, 912, 124.4, 901.3, 124] },
      { m: 'concrete', turn: 3.3, p: [901.3, 124, 912, 124.4, 911.8, 126.9, 902, 126.5] },
      // The foot of the mall, along College Mall.
      { m: 'concrete', turn: 3.3, p: [893.7, 198.9, 896.7, 200.4, 904.6, 200.9, 904.6, 203.4, 896.7, 202.7] },
      { m: 'concrete', turn: 3.3, p: [895, 208, 904.5, 207.7, 904.5, 210.7, 899.8, 211, 895.2, 208.8] },
      { m: 'concrete', turn: 3.3, p: [932.4, 210, 939.5, 208.6, 943.3, 208.3, 954, 210.4, 954, 212.6, 941.8, 212.8, 932.5, 212.2] },

      // North of Bryan Hall: a broad concrete mall past Kimbrough and Chinook, with slanting panels of grey pavers.
      { m: 'concrete', turn: 57, p: [848.2, -187.9, 854.3, -188.7, 858.9, -183.3, 872.6, -163.5, 882.9, -151.7, 887.9, -154.3, 890.2, -154.3, 893.6, -150.5, 899.7, -139.1, 910.9, -119, 918, -109.4, 921.3, -110.8, 922.6, -106.5, 927.2, -102, 928.9, -99.7, 932.7, -94.3, 931.2, -89, 936.6, -79.8, 936.4, -75, 926.4, -75, 926.4, -66.5, 919, -66.5, 919, -73.4, 916, -78.3, 912.9, -80.6, 913.3, -86, 918.2, -87.8, 922, -83.8, 907.2, -102.7, 904.5, -100.4, 902.6, -102.4, 896.5, -107.9, 890.9, -114.8, 884.9, -121, 879.5, -127.2, 876.5, -135.2, 871.9, -140.6, 865.8, -139.8, 862.3, -130.3, 851, -130.8, 850.5, -141.5, 853, -168.8, 849.5, -174] },
      ...[
        [879.7, -127.2, 893.3, -136, 896.3, -131.8, 882.8, -123.4],
        [885.1, -121, 897.8, -128.9, 901.8, -123.2, 890.2, -116.4],
        [892, -114.5, 903, -121, 906.4, -114.8, 896.6, -108],
        [897.8, -106.5, 908, -113.6, 913.5, -109.4, 902.8, -102.6],
        [907.4, -102.7, 914.8, -107.3, 928.5, -87.5, 922.4, -83.8],
        [923.6, -81.4, 930.3, -85.2, 935.6, -77, 935.6, -75, 926.6, -75],
      ].map((p) => ({ m: 'cobble' as const, over: 1 as const, turn: 57, p })),
    ],
    flights: [
      // Beside the ramp, top to bottom.
      { p: [919.9, 76.1, 919.9, 70], w: 5, rails: 'middle', top: 'cobble' },
      { p: [919.8, 85.1, 919.9, 76.2], w: 5.2, rails: 'middle', top: 'cobble' },
      { p: [919.6, 94.1, 919.8, 85.2], w: 5.5, rails: 'middle', top: 'cobble' },
      // Here the steps are on the east side, below Fulmer Hall's terrace.
      { p: [926.4, 122.7, 926.4, 113.4], w: 7.9, rails: 'middle', top: 'cobble' },
      { p: [926.3, 131.7, 926.4, 122.8], w: 7.9, rails: 'middle', top: 'cobble' },
      // And the long run by Abelson Hall.
      { p: [917.5, 158.9, 917.6, 150], w: 5.5, rails: 'middle', top: 'cobble' },
      { p: [917.2, 168.1, 917.5, 159], w: 5.8, rails: 'middle', top: 'cobble' },
      { p: [916.7, 177.1, 917.2, 168.2], w: 5.7, rails: 'middle', top: 'cobble' },
      { p: [916.3, 186.2, 916.7, 177.2], w: 5.8, rails: 'middle', top: 'cobble' },
      { p: [916, 195.3, 916.3, 186.3], w: 6, rails: 'middle', top: 'cobble' },
    ],
    seatWalls: [
      // The block wall below Fulmer Hall, and the concrete one round its terrace.
      { m: 'block', h: 1, w: 0.5, p: [930.6, 173.8, 929.3, 177, 928.7, 185, 929.8, 193.5, 931.4, 202.7, 932.4, 208.6, 934.8, 208.9] },
      { h: 0.9, p: [944.4, 138.4, 934.9, 137.9, 930.7, 137.6, 931, 121.8] },
      { h: 0.4, p: [934.4, 146, 933.8, 163.8] },
      { h: 0.5, p: [927.4, 139, 927.2, 143.2] },
      // The stub walls where the steps meet the beds.
      ...[[919.3, 194.1], [919.5, 185.1], [919.9, 176], [920.4, 167], [920.5, 157.8]].map(([x, z]) => ({ h: 0.75, w: 0.4, p: [x, z - 1.2, x, z + 1.3] })),
      // By Avery Hall.
      { h: 0.45, p: [916.3, -80.3, 921.4, -84] },
    ],
    poles: [912.4, 204.4, 934.9, 206.6, 931.4, 119, 915.2, 103.2, 917.2, 72, 937.3, 86.6, 937.5, 132.4, 907.6, -102, 926, -75.4, 869.6, -143, 854.2, -132],
    benches: [{ x: 912.9, z: 197.4, turn: 93 }, { x: 912.8, z: 200, turn: 93 }],
    bins: [912.6, 187.2, 922.8, 111.4, 911.4, 141.6],
    shrubs: [
      // In the beds between the steps and the ramp, thickest at the top of each flight.
      920.9, 194, 921, 192, 921.2, 185, 921.4, 178.4, 921.4, 176.4, 921.9, 168, 921.8, 166, 921.6, 159.2, 921, 114, 921, 120.6, 921, 129.6, 921, 135.4, 923.7, 75.4, 923.7, 84, 923.7, 92.8,
      // The hedges down the west side.
      907, 184, 909, 184, 911, 184.2, 907, 193.8, 909, 194, 910.8, 194.2, 908, 176.4, 910, 176.5, 912, 176.6, 908.6, 167.2, 910.6, 167.3, 912.6, 167.4, 909, 158.4, 911, 158.5, 913, 158.6, 911.6, 152, 913.4, 152.2,
      // Over the block wall.
      931.4, 158, 932.4, 158.1, 931, 179.6, 931, 182.4, 931.4, 186.4, 931.6, 190, 933, 195.6, 934.4, 200, 936, 204.4, 939.4, 205,
    ],
    trees: { turn: 57, p: [858.9, -158, 865, -152, 873.9, -146.1, 857, -143] },
  },
  islands: [
    // The clipped beds between the steps and the ramp.
    { top: 'bark', p: [922.7, 73.8, 924.8, 74, 924.6, 94.4, 922.8, 94.3] },
    { top: 'bark', p: [919.9, 112.4, 922.1, 112.5, 922.2, 137, 919.8, 136.9] },
    { top: 'bark', p: [920.7, 157.8, 922.5, 157.9, 923.2, 167, 923.1, 177, 922.8, 179.8, 919.9, 179.6, 920, 176.6, 920.6, 167.5] },
    { top: 'bark', p: [919.6, 182.8, 922.9, 183, 922.5, 186.3, 922.2, 195.4, 919.5, 195.2] },
    // Down the west side.
    { top: 'bark', p: [913, 49, 919.3, 49.3, 918.1, 72.6, 912.4, 72.4] },
    { top: 'bark', p: [909.5, 74.5, 917.9, 75, 916.1, 101.8, 909, 101.4] },
    { top: 'bark', p: [905.4, 150.5, 914.9, 150.8, 914.7, 158, 913.8, 178.9, 905.2, 178.5] },
    { top: 'bark', p: [905.2, 182, 913.4, 182.2, 912.2, 200.4, 905, 200.2] },
    // Down the east side.
    { top: 'bark', p: [925.2, 45.8, 938, 46.4, 937.7, 53, 935.9, 59, 932.1, 69.4, 927.6, 62.8, 924.6, 56] },
    { top: 'bark', p: [932, 89.2, 938, 85.9, 947, 85, 950.8, 89.6, 950.8, 104.2, 945, 104.2, 936, 102.5, 932.5, 97.2, 930.8, 93] },
    { top: 'bark', p: [930.5, 149.6, 933.4, 152.6, 933.4, 172.6, 930.4, 173] },
    { top: 'bark', p: [930.2, 175.8, 936.5, 176.2, 937, 197, 938.5, 200, 946, 203, 946, 207.9, 934.6, 208.7, 932.6, 208.4, 929.9, 193.5, 928.8, 185, 929.4, 177.5] },
    // Along the mall's north half: by the bus stop, Avery Hall and Van Doren Hall.
    { top: 'bark', p: [851.3, -184.5, 854.3, -183.5, 874.3, -155, 872.5, -154.6, 861.2, -168] },
    { top: 'bark', p: [909, -97.5, 917.2, -88.6, 912.8, -86.8, 909, -88.5] },
    { top: 'bark', p: [932.2, -89, 933.8, -93.8, 938.4, -95.5, 938.4, -82.5, 936.9, -79.8] },
  ],
  // People keep to the ramps, clear of the beds.
  ways: {
    via: [
      { between: [920.3, 208.4, 922.5, 122.6], p: [925.6, 196, 926, 150, 922, 141.6, 916, 136] },
      { between: [922.5, 122.6, 924.4, 63.8], p: [916.4, 112, 922, 104, 927.8, 95, 928, 75] },
    ],
    points: [[922.5, 122.6, 916, 122.6]],
  },
};
