import type { FlatPoints } from '../data';
import type { Park } from '../parks';

/** The skate park's concrete floor. */
const FLOOR: FlatPoints = [375.4, 202.3, 380.2, 197.2, 382.8, 197.2, 399.4, 214.5, 399.4, 219.9, 394, 225.7, 390.4, 231.2, 368.7, 209.5, 372.3, 205.4];

/**
 * Spring Street Park: the skate park with its ramps, box and ledges, the green-roofed picnic
 * shelter, and the lawn with its bed of trees. Traced from aerial photos; the skate park is after
 * the city's parks plan. The shelter's sides are guessed from above.
 */
export const park: Park = {
  name: 'Spring Street Park',
  without: { buildings: [[341, 183]], areas: [{ k: 'pitch', at: [384, 212] }] },
  resurfaced: [{ at: [393.8, 233.5], s: 'a' }],
  flat: [FLOOR],
  under: [
    { p: FLOOR, s: 'concrete', turn: 0.81 }, { p: [362.8, 196.4, 364.6, 195, 370, 200.2, 375.4, 202.3, 372.3, 205.4, 367.8, 201.6], s: 'concrete' },
    { p: [336.4, 182.4, 343.6, 178, 347.6, 180.6, 352.4, 181, 352.4, 183, 347.6, 183.6, 340, 189], s: 'concrete' },
    { p: [322.5, 131.3, 333.8, 140.3, 331.5, 145.2, 320.3, 149.3, 317.3, 144.3], s: 'bark' },
  ],
  walls: [
    { p: [383.4, 199.6, 393.4, 210], h: 0.55, w: 0.5, c: '#d6d1c5' }, { p: [381.6, 220, 388.6, 227], h: 0.4, w: 0.5, c: '#d6d1c5' },
  ],
  things: [
    { kind: 'skateRamp', x: 393.8, z: 223, heading: -2.36, len: 8 },
    { kind: 'skateRamp', x: 396.6, z: 213.6, heading: -0.76 - Math.PI / 2 + 0.75, len: 4.2, h: 0.9 },
    { kind: 'skateBox', x: 381.4, z: 210.4, heading: -0.8, len: 7.5 },
    { kind: 'postShelter', x: 341.2, z: 183.4, heading: 0.55, len: 8.2, wide: 6, h: 2.5, c: '#3f7a62', c2: '#b9a88e', c3: '#7b3328', text: ['gabled'] },
    { kind: 'pipeTable', x: 325, z: 151, heading: 0.6 },
  ],
};
