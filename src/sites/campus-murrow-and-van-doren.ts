import type { SiteFix } from '../siteFixes';

/**
 * The walks round Murrow Hall, and in front of Van Doren Hall. Traced over the aerial photo: the broad
 * concrete walk down Murrow's east side, the beds along it and the walks that meet at its south end.
 */
export const site: SiteFix = {
  name: 'Murrow Hall and Van Doren Hall',
  campus: {
    walks: [
      // Down Murrow Hall's east side, to where the walks meet below it.
      { m: 'concrete', turn: 93, p: [875.8, 14, 880.4, 14, 879.7, 24.9, 883.6, 28.6, 882.4, 40.7, 881.5, 51.4, 878.2, 52.4, 877.4, 64.4, 874.4, 66.5, 874, 69.8, 872.3, 82, 870.8, 82, 870.6, 79, 869.4, 75.9, 865.8, 76.4, 860.3, 82, 852.6, 82, 858.4, 74.3, 857.2, 71.7, 862.6, 71.7, 869.4, 68.2, 872.3, 64.4, 873.1, 51.4, 873.6, 48.4, 874.6, 27, 875.4, 23.2] },
      // To the foot of the steps up to Library Road Mall, and Murrow's two east doors.
      { m: 'concrete', turn: 3, p: [879.7, 24.9, 884.7, 25.2, 884.7, 28.6, 883.6, 28.6] },
      { m: 'concrete', turn: 3, p: [864.8, 24.1, 875.4, 24.6, 874.6, 26.9, 864.8, 26.4] },
      { m: 'concrete', turn: 3, p: [866.9, 41.4, 868.8, 41.4, 870.6, 49.4, 873.5, 49.5, 873.1, 51, 868.4, 50.8, 866.9, 44.8] },
      // Round its south-west corner.
      { m: 'concrete', turn: 93, p: [838.9, 54.5, 841.2, 56.8, 840.3, 69, 841.6, 71.3, 846.2, 82, 843.9, 82, 838.9, 77.8, 829, 77.8, 821.3, 77.4, 816, 73.2, 816, 70.9, 822.1, 74.3, 829, 74.3, 833.9, 71.3, 838, 68.7] },
      // In front of Van Doren Hall, from Library Road Mall, and up to its door.
      { m: 'concrete', turn: 2, p: [936.4, -71.8, 953.1, -71.3, 953.3, -75.6, 956.7, -75.6, 956.5, -73.2, 962, -73, 961.8, -67.2, 936.6, -68] },
    ],
    poles: [858.8, 80],
    shrubs: [882, 18.4, 884, 18.8, 886, 19.4, 881.6, 21.4, 883.6, 21.6, 885.8, 21.8, 938.4, -77.6, 941, -77.5, 943.6, -77.4, 946.2, -77.3, 948.8, -77.2],
  },
  islands: [
    // Along Murrow Hall's east side.
    { top: 'bark', p: [872.6, 9, 875.8, 9, 875.4, 23.8, 868.8, 23.4, 871.2, 20, 872.2, 15] },
    { top: 'bark', p: [865.1, 27, 874.6, 27.4, 873.6, 48.4, 871, 48.3, 869.2, 41, 864.6, 40.9] },
    { top: 'bark', p: [869, 51.8, 873.1, 52, 872.3, 64.2, 866.9, 66.6, 865.2, 62, 868.8, 57] },
    // Across the walk from it.
    { top: 'bark', p: [880.7, 8.8, 890.4, 16.6, 888, 24.4, 879.8, 24.2] },
    { top: 'bark', p: [883.7, 29.6, 892.4, 30.2, 890.6, 50, 881.7, 50.4, 882.5, 40.7] },
    // Between the walks at its south-west corner.
    { top: 'bark', p: [832.4, 73.4, 838.1, 72.6, 841, 76.4, 831.3, 75.7] },
    // Either side of Van Doren Hall's door.
    { top: 'bark', p: [937, -79, 952.6, -78.6, 952.8, -71.6, 936.8, -72.1] },
    { top: 'bark', p: [957, -78.4, 962, -78.3, 962, -73.3, 957, -73.5] },
  ],
};
