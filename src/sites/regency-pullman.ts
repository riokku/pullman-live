import type { SiteFix } from '../siteFixes';

/** Regency Pullman on Center Street: the drive under its canopy, the lots in front, the walks, and the paths and patio in its garden court. */
export const site: SiteFix = {
  name: 'Regency Pullman',
  paved: [
    // The drive under the canopy, the lots in front and the lane down the west side.
    { p: [-1938.6, 1024.2, -1939.3, 1072.6, -1933.3, 1072.6, -1931.4, 1067.6, -1931.4, 1042.6, -1921.5, 1043.6, -1913.8, 1045.1, -1898.8, 1042.8, -1894.7, 1043.8, -1881.2, 1042.6, -1877.1, 1043.8, -1873.5, 1037.6, -1873.5, 1036.4, -1884.3, 1037.1, -1900.9, 1035, -1900.9, 1032.5, -1895.7, 1031.4, -1900.9, 1024.2, -1905, 1018, -1932.9, 1018] },
    // The garden court: the walk from the doors, the one across it, and the patio.
    { p: [-1907.8, 1079.1, -1908.1, 1088.2, -1918.7, 1087.8, -1918.7, 1089.8, -1908.6, 1090.1, -1912.9, 1094.4, -1915.1, 1099.3, -1913.7, 1104.8, -1901.3, 1105.2, -1899.5, 1099.9, -1901.1, 1094.8, -1905.2, 1090.3, -1896.2, 1090.6, -1896.1, 1088.6, -1905.7, 1088.2, -1905.4, 1079.1], m: 'c' },
  ],
  islands: [
    // The front walk, and the paving at the doors.
    { p: [-1930.1, 1047.1, -1930, 1044.2, -1915.1, 1044.7, -1912.8, 1043, -1908.5, 1041.9, -1899.5, 1042.2, -1894.6, 1043.6, -1892.6, 1045.5, -1879, 1045.9, -1879.1, 1048.8], top: 'concrete' },
    // The island the canopy's outer posts stand on.
    { p: [-1908, 1033.7, -1899.1, 1034, -1897.8, 1032.5, -1899.1, 1030.8, -1902.3, 1029.1, -1904.7, 1029, -1908, 1031.1], top: 'concrete' },
    // The planted island in the west lot.
    { p: [-1930.3, 1025.7, -1928.6, 1024.6, -1926.7, 1026.1, -1922.4, 1035, -1925.2, 1033.5, -1928.3, 1036.6, -1928.6, 1038.1, -1925.2, 1041.6, -1930.3, 1040.2] },
    // The strip between the rows.
    { p: [-1917.4, 1027.8, -1906, 1020.6, -1905, 1021.7, -1916.2, 1029.4, -1917.6, 1029], top: 'concrete' },
  ],
  // Two of these stand in a wall; the photos show leafy trees along the front, which the model has.
  notTrees: [[-1924, 1047], [-1888, 1046], [-1883, 1045]],
  aisles: [
    { p: [-1924.3, 1016.5, -1918.3, 1028.5], w: 6 },
    { p: [-1909.3, 1010, -1903.5, 1022], w: 6 },
  ],
};
