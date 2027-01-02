import type { SiteFix } from '../siteFixes';

/** The Pullman Condominiums on NW State Street: the drives with the carports on both sides, the walks across the garden, and the ground round the pool. */
export const site: SiteFix = {
  name: 'Pullman Condominiums',
  paved: [
    // The uphill drive and the carport beside it.
    { p: [-87, -1003, -72, -1003, -63.5, -1000.5, -63.5, -994.5, -67.5, -994, -67, -898.5, -79, -898, -84, -906, -85.5, -960] },
    // The lower drive, its carport and the way out to Ritchie Street.
    { p: [-11.8, -966, -3, -966.5, 8, -968, 10, -984, 16, -966, 15, -957, 4, -958, 1, -950, -1.5, -944, -1, -909, -11.8, -909] },
    // The walks: under the covered ways, across the garden, and along the north-west building.
    { p: [-15.6, -958.4, -11.8, -958.4, -11.8, -955.6, -15.6, -955.6], m: 'c' },
    { p: [-15.6, -938.4, -11.8, -938.4, -11.8, -935.6, -15.6, -935.6], m: 'c' },
    { p: [-15.6, -921.9, -11.8, -921.9, -11.8, -919.1, -15.6, -919.1], m: 'c' },
    { p: [-51, -970.6, -31, -970.1, -31, -968.6, -51, -969.1], m: 'c' },
    { p: [-50, -969.2, -48.6, -969.2, -48.6, -947, -50, -947], m: 'c' },
    // The ground round the pool.
    { p: [-30.5, -975.5, -24, -980.5, -17, -982.5, -14, -981, -14, -967.5, -30.5, -967.5], m: 'c' },
  ],
};
