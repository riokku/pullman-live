import type { SiteFix } from '../siteFixes';

/** The lot beside the playing field: a grassy wedge with a spruce between its rows, and small planted beds at the corners. */
export const site: SiteFix = {
  name: 'Lot beside the playing field',
  islands: [
    // The grassy wedge.
    { p: [1411.5, -1079, 1413.3, -1079, 1413.6, -1068.1, 1413.2, -1055.1, 1410.6, -1053.9, 1408.6, -1050.2, 1404.2, -1051.1, 1399.7, -1053.9, 1400.1, -1057.1, 1403.4, -1060.4, 1406.2, -1064.8, 1407.8, -1068.9, 1404.6, -1072.1, 1406.7, -1075.4] },
    // The bed at the north end of the wedge.
    { p: [1413.7, -1079.4, 1415.5, -1080.2, 1417.9, -1080.4, 1419.2, -1079, 1418.8, -1077.3, 1416.3, -1077.2, 1413.7, -1077.8], top: 'bark' },
    // The bed at the south end of the wedge.
    { p: [1408.9, -1044.2, 1410.6, -1045.8, 1413.9, -1045.8, 1417.9, -1045, 1417.9, -1042.5, 1415.5, -1041.7, 1410.8, -1042.7], top: 'bark' },
    // The bed at the west end of the inner row.
    { p: [1392.4, -1055.1, 1393.6, -1056.7, 1396.1, -1055.9, 1397.7, -1052.7, 1397.3, -1049.8, 1394.4, -1048.2, 1392.2, -1049.4, 1391.4, -1051.1], top: 'bark' },
  ],
};
