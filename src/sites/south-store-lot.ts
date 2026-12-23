import type { SiteFix } from '../siteFixes';

/** The big store lot on the south side of town: a grassy bed at the north end of each double row and a bark bed partway down. */
export const site: SiteFix = {
  name: 'Big store lot, south side',
  islands: [
    // The north end of the first double row, from the west.
    { p: [40.7, 1932.7, 41, 1931.1, 48.4, 1925.5, 50.4, 1925.1, 52, 1925.6, 53, 1927.1, 53.2, 1928.7, 52.9, 1934.5, 40.7, 1934.2] },
    // The north end of the second double row, from the west.
    { p: [61.5, 1920.2, 61.6, 1917.4, 61.7, 1916.5, 68.6, 1911.8, 70.6, 1911.5, 72.5, 1912.3, 73.4, 1913.9, 73, 1921.5, 61.5, 1920.6] },
    // The north end of the third double row, from the west.
    { p: [81.4, 1911.5, 81.6, 1904.4, 82, 1903.1, 88.9, 1898.3, 90.6, 1897.6, 92.5, 1898.3, 93.6, 1899.9, 93.7, 1901.5, 93.3, 1905.8, 87.4, 1905, 87.2, 1911.8] },
    // The north end of the fourth double row, from the west.
    { p: [101.8, 1901.1, 101.9, 1896.7, 102, 1894.8, 103.9, 1894, 107.6, 1894.1, 111.7, 1895.8, 113.3, 1897.7, 113.6, 1899.9, 113.1, 1901.6] },
    // The north end of the fifth double row, from the west.
    { p: [119.1, 1905.2, 119.3, 1901.9, 120.2, 1899.9, 122.6, 1899.2, 129.1, 1900.9, 131.1, 1902.6, 131.7, 1904.8, 131.3, 1906.1, 119.4, 1905.6] },
    // The north end of the sixth double row, from the west.
    { p: [138.3, 1910.2, 138.4, 1907.6, 138.5, 1905.6, 140.5, 1904.8, 146.9, 1906.6, 149, 1908, 149.6, 1910, 149.3, 1911.3, 138.3, 1910.5] },
    // The north end of the seventh double row, from the west.
    { p: [157.6, 1916.8, 157.7, 1913.3, 157.9, 1911.5, 159.9, 1910.6, 166.8, 1912.5, 168.8, 1914.2, 169.4, 1916.1, 168.9, 1917.6] },
    // The north end of the eighth double row, from the west.
    { p: [176.8, 1923.5, 176.9, 1919.8, 177.5, 1917.6, 179.4, 1916.6, 186.3, 1918.5, 188.3, 1920.2, 188.9, 1922.2, 188.5, 1924.2] },
    // The north end of the ninth double row, from the west.
    { p: [194.8, 1927.8, 195, 1924.4, 195.6, 1922.6, 197.8, 1922, 204.2, 1923.7, 206.3, 1925.3, 207, 1927.2, 206.5, 1928.4] },
    // The north end of the tenth double row, from the west.
    { p: [212.7, 1931.8, 212.9, 1929.2, 214, 1927.8, 215.6, 1927.4, 222.9, 1929.4, 224.6, 1930.8, 225.2, 1933.3, 224.5, 1935.7, 219.2, 1935.9, 219.1, 1932.3] },
    // The north end of the eleventh double row, from the west.
    { p: [232.9, 1939.1, 233, 1936.5, 233, 1934.5, 234.6, 1933.5, 241.9, 1935.1, 243.7, 1936.5, 244.5, 1938.3, 244, 1939.4] },
    // The north end of the twelfth double row, from the west.
    { p: [252.5, 1946.7, 252.7, 1942.6, 252.7, 1940.4, 254.5, 1939.4, 261.8, 1941, 263.6, 1942.6, 264.2, 1944.6, 263.4, 1947.2] },
    // The bed partway down the second double row.
    { p: [59.9, 1958.9, 64.5, 1956.1, 71.8, 1951.5, 72, 1957.9, 70.6, 1959.6, 59.7, 1964.5], top: 'bark' },
    // The bed partway down the third double row.
    { p: [79.6, 1959.7, 91.5, 1952.4, 91.6, 1958.5, 90.6, 1959.9, 79.4, 1966.4], top: 'bark' },
    // The bed partway down the fourth double row.
    { p: [99.9, 1959.1, 111.4, 1952, 111.6, 1958, 110.2, 1959.6, 99.6, 1966], top: 'bark' },
    // The bed partway down the fifth double row.
    { p: [117.5, 1952.6, 129.7, 1959.5, 129.7, 1965.6, 128.9, 1966.9, 118, 1960.1, 117.3, 1958.7], top: 'bark' },
    // The bed partway down the sixth double row.
    { p: [136.3, 1958.2, 147.8, 1951.1, 148.2, 1957.1, 146.9, 1958.8, 136.1, 1965], top: 'bark' },
    // The bed partway down the seventh double row.
    { p: [155.6, 1971.8, 155.7, 1970.4, 167, 1964.8, 167.5, 1970, 166.4, 1971.6, 155.9, 1977, 155.4, 1976.9], top: 'bark' },
    // The bed partway down the eighth double row.
    { p: [175, 1980.1, 186.4, 1974.5, 186.6, 1980.8, 184.6, 1982.8, 174.8, 1988.1], top: 'bark' },
    // The bed partway down the ninth double row.
    { p: [193, 1974.8, 205.1, 1981.9, 204.8, 1987.6, 204, 1988.4, 193.1, 1982.3, 192.7, 1981.3], top: 'bark' },
    // The bed partway down the tenth double row.
    { p: [210.8, 1983.7, 223.1, 1976, 223.5, 1981.5, 222.6, 1982.7, 210.6, 1988.8], top: 'bark' },
    // The bed partway down the eleventh double row.
    { p: [231.4, 1983.7, 242.8, 1976.9, 243.1, 1982.7, 242.1, 1983.9, 231.2, 1990.5], top: 'bark' },
    // The bed partway down the twelfth double row.
    { p: [251.3, 1984.4, 262.2, 1977.9, 262.7, 1983.5, 261.8, 1985, 251.1, 1990.6], top: 'bark' },
    // The south end of the first double row.
    { p: [37.9, 2025.2, 37.9, 2023.6, 38.7, 2023.1, 49.2, 2023.1, 49.7, 2024.8, 49, 2026.8, 47.2, 2028.1, 39.1, 2028, 37.8, 2026.8] },
    // The south end of the eleventh double row.
    { p: [229.9, 2030.5, 240.6, 2030.3, 240.8, 2031.6, 239.4, 2033.7, 229.8, 2034.7, 229.8, 2033.3, 229.9, 2031.7], top: 'concrete' },
    // The south end of the twelfth double row.
    { p: [249.9, 2028.2, 260.5, 2027.8, 260.1, 2030, 258.9, 2031.1, 250.4, 2032.1, 249.8, 2030.9], top: 'concrete' },
  ],
};
