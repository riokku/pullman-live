import type { Park } from '../parks';

/** The Grimes Way steam plant's low retaining walls. The small building and the round tank behind it are part of the plant's own model, so the map's plain ones go. */
export const park: Park = {
  name: 'Grimes Way steam plant yard',
  without: { buildings: [[1963, 297], [1982, 309]] },
  walls: [
    { p: [1909.3, 222.4, 1909.1, 276.2, 1911.2, 277, 1911.2, 292.4, 1931.2, 292.4, 1938.6, 297, 1954.2, 305.6], h: 0.9, w: 0.3 },
    { p: [1974.2, 300.6, 1995.2, 300.8, 1995.2, 318.8], h: 0.9, w: 0.3 },
  ],
};
