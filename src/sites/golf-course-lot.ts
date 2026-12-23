import type { SiteFix } from '../siteFixes';

/** The golf course lot: a grassy strip down its bent double row, with a stony bed at each end and one at the bend. */
export const site: SiteFix = {
  name: 'Golf course lot',
  islands: [
    // The small bed on the west edge.
    { p: [2563.9, -903, 2567.1, -905.8, 2568.2, -904.8, 2567.4, -902.7, 2565.2, -901.6], top: 'bark' },
    // The bed by the north entrance.
    { p: [2580.2, -898.7, 2583.4, -900.7, 2586.5, -900, 2587.4, -899.8, 2586.4, -898.5, 2583.9, -897.1, 2581.3, -896.9], top: 'bark' },
    // The north end of the double row.
    { p: [2586.1, -890.6, 2587.4, -892.2, 2596.9, -897.3, 2598.5, -896.4, 2598.5, -894.4, 2592.1, -891.2, 2589.4, -888.4, 2587.4, -888.4], top: 'bark' },
    // The strip north of the bend.
    { p: [2592.4, -890.6, 2595.2, -892.2, 2616.9, -854.4, 2614.4, -853] },
    // The bed at the bend.
    { p: [2613.1, -848.9, 2615.1, -851.4, 2619.8, -852.7, 2625.2, -853, 2628.2, -850.7, 2630, -848, 2629.6, -846, 2627.3, -845.7, 2625.2, -847.1, 2616.5, -845.7, 2613.8, -847.1], top: 'bark' },
    // The strip south of the bend.
    { p: [2621.3, -845.4, 2623.9, -845.8, 2623.2, -801.6, 2620.4, -801.1] },
    // The south end of the double row, west side.
    { p: [2614.6, -796.6, 2614.7, -799.8, 2619.8, -800.6, 2622.3, -798.7, 2622.7, -796.5, 2620.8, -795.9, 2615.7, -794.3, 2614.7, -794.9], top: 'bark' },
    // The south end of the double row, east side.
    { p: [2623.5, -800.7, 2625.2, -801.4, 2628.2, -801.1, 2629, -799.8, 2628.2, -798.2, 2625.2, -797.3, 2623.2, -798], top: 'bark' },
    // The bed at the bend of the west row.
    { p: [2600.2, -845.3, 2602.9, -846.5, 2606.1, -845.3, 2607.3, -843.3, 2607, -842.3, 2603.1, -842.3], top: 'bark' },
    // The bed at the bend of the east row.
    { p: [2635.5, -852.5, 2636.7, -854.4, 2640.1, -855.7, 2642.5, -855.4, 2642.8, -850.3, 2639.4, -850.3, 2636.1, -851.1], top: 'bark' },
    // The south end of the east row.
    { p: [2636.1, -804.1, 2637.4, -806.1, 2641.9, -806.5, 2642.5, -804.3, 2641.3, -803.9, 2637.6, -802.6, 2636.4, -802.2], top: 'bark' },
  ],
};
