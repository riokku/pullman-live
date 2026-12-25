import type { SiteFix } from '../siteFixes';

/** The lots round the long low building at Blaine Street, the drive south of the small house, and the ground in front of New Garden and behind it. */
export const site: SiteFix = {
  name: 'South Grand lots by Blaine Street',
  paved: [
    // The row of spaces along Blaine Street.
    { p: [-588.6, 396.8, -581.4, 399.1, -559.9, 411.8, -562.3, 417.5, -565, 417.1, -592.6, 400] },
    // The lot south of the building.
    { p: [-603.9, 419.5, -595, 420, -583, 430, -576.8, 433.2, -575.3, 436.6, -580.3, 444.5, -587.3, 442.3, -590, 443.6, -593.6, 444.4, -598.6, 439.1, -606.8, 434.5, -610, 431.8] },
    // The drive round the back of the shop to the south.
    { p: [-634, 465.2, -626, 455, -619, 449.5, -608.6, 450.5, -598, 456, -588.5, 463.5, -591, 468, -600, 465.2] },
    // New Garden's paved front, on past its south end.
    { p: [-548.6, 424.1, -539.1, 425.5, -530, 432.9, -535.2, 438.4, -545.2, 431.7, -550.4, 439.6, -545.4, 442.5, -549.9, 451, -564.2, 477.6, -567.8, 484, -570, 490, -575.5, 500.5, -590, 500.5, -587.3, 487.3, -580.5, 476] },
    // The yard behind, where the flats park.
    { p: [-484.1, 413.6, -472.7, 425.5, -465.5, 418.2, -444.1, 376.4, -442.3, 365.5, -432.3, 370, -434.1, 381.8, -440, 390, -441.4, 399.1, -445.9, 410.9, -450.5, 416.8, -458.6, 423.2, -468.6, 427.3, -476.8, 428.6, -485, 427.7, -491.4, 433.6, -495.9, 437.3, -501.4, 431.8, -491.4, 422.7] },
  ],
  // Each line runs along the backs of a painted row, so the lane in front of it stays clear.
  aisles: [
    { p: [-581.4, 399.3, -560.1, 411.9], w: 0.1 },
  ],
  bare: true,
};
