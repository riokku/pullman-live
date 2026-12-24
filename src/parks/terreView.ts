import type { FlatPoints } from '../data';
import type { Park } from '../parks';

/** The marsh pond west of the parking lot, which the map leaves out. */
const POND: FlatPoints = [-241.4, -2261.2, -237.8, -2260.8, -235.4, -2259.2, -234.2, -2257.2, -233.4, -2253.2, -231.8, -2249.2, -229.4, -2245.2, -229, -2241.2, -230.6, -2238.8, -233.8, -2236.6, -237.8, -2237.6, -241.8, -2240, -246.2, -2242.4, -246.6, -2244.4, -245.6, -2247.6, -246.2, -2250.8, -245, -2254.8, -243.8, -2258.8];

/** The tall tan reeds round the pond and over the marsh south of it: the middle and reach of each stand. */
const REEDS: [number, number, number][] = [
  [-248.5, -2255, 2.2], [-250, -2247, 3], [-256, -2243, 3.4], [-262, -2238, 3.6], [-263, -2231, 2.6], [-245, -2262.5, 2], [-238, -2263.4, 2], [-232, -2258, 1.8],
  [-229, -2251, 2.4], [-227, -2255, 2.6], [-226, -2241, 2.4], [-229, -2234, 3.4], [-234, -2229, 3.6], [-229, -2226, 3], [-241, -2235.6, 1.6], [-247, -2239, 1.4],
  [-254, -2222, 3], [-249, -2217, 3.4], [-243, -2219, 2.6], [-238, -2221.5, 2.8],
];

/** The clumps in one stand: on a sunflower's spiral, so they stand evenly without lining up. */
const clumps = ([x, z, reach]: [number, number, number]) => Array.from({ length: Math.round(reach * 9) }, (_, k) => {
  const r = reach * Math.sqrt((k + 0.5) / (reach * 9)), a = k * 2.4 + x;
  return { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, height: 1.1 + ((k * 7) % 5) * 0.13, radius: 0.5 + ((k * 3) % 4) * 0.07 };
});

/**
 * Terre View Park: the tan and green play sets, the fan-shaped picnic shelter with its green roof,
 * the restroom, and the pond in its marsh of reeds. Traced from aerial photos; the south play set
 * and the shelter are after the photos in the city's parks plan. The restroom and the north play
 * set are guessed from above.
 */
export const park: Park = {
  name: 'Terre View Park',
  without: { buildings: [[-149, -2238], [-195, -2224]] },
  resurfaced: [{ at: [-268.9, -2231], s: 'a' }],
  ponds: [POND],
  levelled: [[-238, -2248]],
  playgrounds: [{ at: [-178, -2247], pieces: [] }],
  under: [
    { p: [-160.3, -2234.2, -158.6, -2240.6, -155, -2242.2, -151.4, -2242.8, -147.6, -2242, -144.2, -2240.2, -139, -2236.4, -142.6, -2234.2, -147, -2231.6, -150.8, -2233.6, -153.4, -2231, -156, -2232.4], s: 'concrete' },
    { p: [-197.4, -2230.6, -192.6, -2230, -192.8, -2227, -197.6, -2227.6], s: 'concrete' },
  ],
  walls: [{ p: [-153.6, -2230.6, -150.4, -2229.8, -146.6, -2231], h: 0.6, w: 0.3, c: '#c9b394' }],
  grasses: REEDS.flatMap(clumps),
  things: [
    { kind: 'fanShelter', x: -150.6, z: -2237, heading: 0.16 },
    { kind: 'deckFort', x: -179.4, z: -2234.6, heading: 0.3 },
    { kind: 'archClimber', x: -177.4, z: -2259.6, heading: 0.7, c: '#dccb9d', c2: '#2f5a48' },
    { kind: 'pipeSwings', x: -180.6, z: -2248.6, heading: Math.PI / 2 - 0.19, len: 9, h: 3.2, c: '#2f5a48' },
    { kind: 'gableShed', x: -196.2, z: -2224, heading: Math.PI - 0.15, len: 6.2, wide: 5.4, h: 2.7, rise: 1.3, c: '#33604c', c2: '#c9b394', c3: '#33604c' },
    { kind: 'bench', x: -169.4, z: -2241, heading: -Math.PI / 2 },
  ],
};
