import type { SiteFix } from '../siteFixes';

/** WSU's Cattle Feeding Laboratory on Grimes Way: the blacktop in front, the concrete feed yard along the barn's open side and the gravel lane past it. Traced over an aerial photo. */
export const site: SiteFix = {
  name: 'Cattle Feeding Laboratory',
  bare: true,
  paved: [
    { p: [2501, 163.5, 2538, 165, 2549.5, 166, 2559, 166.5, 2560, 181, 2500, 181], yard: true },
    { p: [2542, 88, 2554, 89, 2549.5, 166, 2538, 165], m: 'c', yard: true },
    { p: [2554, 89, 2562, 89, 2559, 166.5, 2549.5, 166], m: 'g', yard: true },
  ],
};
