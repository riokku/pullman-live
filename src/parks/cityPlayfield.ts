import type { FlatPoints } from '../data';
import { rounded } from '../parkShapes';
import { ballField } from '../parkSports';
import type { Park } from '../parks';

/** Which way a thing's front (+z) faces, to look from one spot towards another. */
const facing = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

/** The north field, the middle one and Wiley Field at the south: the middle of each one's infield. */
const NORTH = [336, 374] as const, MIDDLE = [352, 411] as const, WILEY = [426, 472] as const;
/** The outfield fences, which have yellow caps. */
const NORTH_ARC: FlatPoints = [298.4, 310.1, 303, 306.7, 310.7, 304.8, 329.9, 303.2, 345, 304.4, 359, 308.1, 374.9, 315.8, 386.1, 324.2, 396.2, 334.5, 404.1, 345.7, 409.7, 357.3];
const MIDDLE_ARC: FlatPoints = [413, 362.6, 419.5, 378.8, 423.2, 393.1, 423.4, 411.6, 420.9, 428.3, 414, 446.5, 405, 458.7, 394.3, 469.7, 382.4, 476.6];
const WILEY_ARC: FlatPoints = [403.7, 513.5, 407.8, 517.6, 413, 519.6, 420.6, 520.6, 432, 521, 443, 520.2, 450.4, 517.6, 454, 514.6, 455.7, 511.8];

/**
 * City Playfield: three ball fields with all-dirt infields, their dugouts with mauve roofs,
 * bleachers, backstops and floodlights, the long storage shed and the blue-roofed shelter by Wiley
 * Field. Traced from aerial photos; the dirt, bleachers and Wiley Field's sign are after the city's
 * photos. How the dugouts and shelter look from the side is a guess from their roofs.
 */
export const park: Park = {
  name: 'City Playfield',
  // The storage shed, the shed by the path and the restrooms are built here.
  without: { buildings: [[322, 282], [355.7, 298.3], [425.5, 438.7]] },
  regrassed: [[350, 330], [395, 400], [430, 500]],
  fences: [
    { k: 'chain', p: NORTH_ARC, h: 1.8, cap: true }, { k: 'chain', p: MIDDLE_ARC, h: 1.8, cap: true }, { k: 'chain', p: WILEY_ARC, h: 1.8, cap: true },
    // The sides, and the tall backstops at the corners behind home.
    { k: 'chain', p: [298.4, 310.1, 304.8, 340, 313.8, 368.5], h: 2.4 }, { k: 'chain', p: [317.2, 379.8, 322.3, 393.2, 328.3, 396, 337.4, 392.2], h: 4.6 }, { k: 'chain', p: [345, 388.3, 352, 384.8, 380, 372.7, 409.7, 357.3], h: 2.4 },
    { k: 'chain', p: [413, 362.6, 380, 377.2, 360, 386.8, 348.2, 392.6], h: 2.4 }, { k: 'chain', p: [341, 396.4, 333, 400.8, 330, 405, 335.6, 415.6], h: 4.6 }, { k: 'chain', p: [340.8, 424.4, 347.3, 432, 363, 452.4, 382.4, 476.6], h: 2.4 },
    { k: 'chain', p: [382.4, 476.6, 402, 463, 414, 458.6], h: 2.4 }, { k: 'chain', p: [420.6, 456, 429.9, 452.5, 433.2, 452.3, 436.4, 453.7, 440, 462.4], h: 4.6 }, { k: 'chain', p: [443.6, 470.8, 447.4, 482, 453.2, 499.5, 455.7, 511.8], h: 2.4 },
    { k: 'chain', p: [382.4, 476.6, 392, 494, 403.7, 513.5], h: 1.8 },
  ],
  under: [
    // Concrete by the bleachers and round the shelter, and gravel between the two north fields.
    { p: [311.2, 383.2, 317, 381, 321.4, 393, 314.6, 391.6], s: 'concrete' },
    { p: [329.6, 397.6, 338.4, 393.4, 342, 396, 333.2, 400.4], s: 'concrete' },
    { p: [347, 389, 361.4, 382.2, 363, 384.6, 348.6, 391.6], s: 'gravel' },
    { p: [419.4, 451.6, 425.6, 449.4, 425.4, 445.6, 433.6, 441.2, 438.6, 454.6, 436.6, 453.4, 433.4, 452, 429.8, 452.2, 420.6, 455.6], s: 'concrete' },
  ],
  over: [
    ...ballField({ home: [329.6, 389.4], second: [340.4, 365.6], foul: 80, dirt: [rounded([328.5, 394.6, 323, 392, 318.6, 382.5, 315.4, 371.5, 317.8, 364.5, 324.4, 357.6, 333.4, 354.9, 342.4, 356.8, 349.7, 362.1, 354.2, 369.5, 354.6, 376, 352.6, 383.4, 344, 387.5, 338.3, 390.3], 1)] }),
    ...ballField({ home: [336, 406.4], second: [361.4, 412.2], foul: 78, dirt: [rounded([331, 404.5, 336.1, 399.4, 346.7, 393.4, 353.3, 391.6, 359.8, 394, 365.5, 399.8, 369.2, 406.4, 369.2, 414.6, 366.4, 421.2, 360.6, 426.9, 354.1, 430.2, 344.3, 429.4, 337.7, 422.6, 332.8, 414], 1)] }),
    ...ballField({ home: [432.2, 457.4], second: [420.8, 480.6], foul: 56, dirt: [rounded([433.2, 453, 422.5, 456.2, 412.7, 460.7, 408.6, 465.2, 407.6, 470.9, 408.6, 477.5, 412.3, 484, 418.5, 488.5, 426.6, 490.7, 434, 489.3, 440.5, 484, 443.4, 477.5, 443, 471.7, 440.1, 463.5, 436.4, 454.5], 1)] }),
  ],
  shrubs: [[443.6, 456.2], [444.8, 449.4], [446.4, 452.8]].map(([x, z]) => ({ x, z, r: 1.5, h: 1.7, c: '#5f7d3f' })),
  things: [
    // The dugouts, each looking at its own infield.
    ...[[315.8, 376.6, 7.4, 1.89], [341.4, 389.6, 6.6, 3.54], [344.4, 393.4, 6.6, 0.47], [338.4, 420.1, 7.2, 2.19], [417.6, 455.6, 5.8, 0.39], [442.4, 466.6, 7.6, -1.21]]
      .map(([x, z, len, heading]) => ({ kind: 'dugout' as const, x, z, len, heading })),
    { kind: 'bleachers', x: 333.7, z: 396, len: 7, heading: 3.55 }, { kind: 'bleachers', x: 316.4, z: 387, len: 6, heading: 1.89 },
    { kind: 'bleachers', x: 422.8, z: 451.6, len: 6.2, heading: 0.36 }, { kind: 'bleachers', x: 331.6, z: 411.4, len: 5, heading: 2.19, h: 3 },
    ...[[362.6, 381], [365.4, 382.6], [368.6, 379.6]].map(([x, z]) => ({ kind: 'bench' as const, x, z, heading: 0.47 })),
    { kind: 'fieldSign', x: 434.8, z: 453.1, heading: -0.4, len: 3.4, h: 3.5, text: ['WILEY FIELD'] },
    ...([[378.2, 374, NORTH], [338, 392.4, NORTH], [313.2, 377.6, NORTH], [402, 339, NORTH], [322, 300.4, NORTH], [335, 418.6, MIDDLE], [417.6, 422, MIDDLE], [411, 452.4, MIDDLE], [386, 491.4, WILEY], [445.4, 522, WILEY]] as const)
      .map(([x, z, [tx, tz]]) => ({ kind: 'fieldLight' as const, x, z, heading: facing(x, z, tx, tz) })),
    { kind: 'gableShed', x: 322.4, z: 281.2, len: 28.4, wide: 8.2, h: 3.2, rise: 1.1, heading: 0.555, c: '#a9b4b8', c2: '#9b8a74', c3: '#6f7a78' },
    { kind: 'gableShed', x: 353.4, z: 297.4, len: 5.2, wide: 4.6, h: 2.5, rise: 0.9, heading: 1.25 },
    { kind: 'gableShed', x: 423.4, z: 438.8, len: 6.6, wide: 5.2, h: 2.7, rise: 1.1, heading: 1.9 },
    { kind: 'canopy', x: 429.4, z: 446.2, len: 6.4, heading: 0.36 },
    { kind: 'table', x: 429.4, z: 446.2, heading: 0.36 }, { kind: 'table', x: 434.6, z: 447, heading: 1.2 },
  ],
};
