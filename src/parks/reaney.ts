import type { FlatPoints } from '../data';
import { disc, rounded, strip } from '../parkShapes';
import type { Park } from '../parks';

/** The concrete round the pools, and the chain-link fence along it (open where the pool house closes the north side). */
const DECK: FlatPoints = [138.6, 10.8, 156.1, -0.9, 152.6, -6.9, 162.6, -14.9, 170, -8.5, 184, -2.2, 193.8, -4.2, 212, -4.2, 212.7, 16, 210.7, 21.9, 199, 23.2, 178.2, 29, 171.7, 31, 162.6, 32.3, 157.4, 33.2, 153.5, 31, 150.9, 28.4, 145, 21.2];
const FENCE: FlatPoints = [193.8, -4.2, 212, -4.2, 212.7, 16, 210.7, 21.9, 199, 23.2, 178.2, 29, 171.7, 31, 162.6, 32.3, 157.4, 33.2, 153.5, 31, 145, 21.2, 138.6, 10.8, 156.1, -0.9, 152.6, -6.9, 162.6, -14.9, 166, -12];

/** The bark island in the car park's loop. */
const ISLAND: FlatPoints = disc(277.5, -1.6, 6.3);

/**
 * Reaney Park, Pullman's oldest: its 1915 bandstand, the pools and the spray pad beside them, two
 * play areas and the horseshoe pits. The bandstand, play equipment, spray toys and sign are after
 * photos taken there; how the umbrellas, chairs and shrubs stand is a guess.
 */
export const park: Park = {
  name: 'Reaney Park',
  // The bandstand and the pool house are built here; the "pitch" is two horseshoe pits.
  without: { buildings: [[312.8, -41.6], [184, -14]], areas: [{ k: 'pitch', at: [300, -60] }] },
  resurfaced: [{ at: [202.8, -19.4], s: 'a', w: 3 }, { at: [182.6, -28.5], s: 'c', w: 1.6 }],
  walks: [{ p: [325.6, -17.8, 327.2, -10.6], w: 1.6, s: 'c' }],
  playgrounds: [
    { at: [243, -20], p: [241, -30, 255, -20, 267.5, -9.5, 264, -6.4, 246, -8.6, 240, -7.4, 233.5, -17, 234, -23, 241, -30], pieces: [] },
    { at: [318, -22], pieces: [] },
  ],
  fences: [{ k: 'chain', p: FENCE, h: 1.8 }],
  under: [
    { p: DECK, s: 'concrete', turn: -0.57 },
    { p: [140.5, 1.7, 152.2, -7.1, 156.1, -0.9, 143.8, 6.3], s: 'asphalt' },
    { p: ISLAND, s: 'bark' },
    { p: disc(311.8, -41.8, 5.4), s: 'sand' },
    { p: strip(297.4, -67, 291.4, -58.6, 1.9), s: 'sand' },
    { p: strip(308.2, -58.6, 301.6, -50.8, 1.9), s: 'sand' },
    { p: [304, -2.9, 338.8, -9.4, 339.2, -7.6, 304.4, -1.1], s: 'bark' },
  ],
  over: [
    { p: strip(239.6, -36.7, 241.2, -40.9, 4), s: 'concrete' },
    { p: [245.8, -35.2, 259.6, -22.6, 254.8, -20.2, 243.4, -30.4], s: 'asphalt' },
    // The spray pad: tan, with a splash of red and two grey rounds.
    { p: rounded([165.2, 20.2, 173, 13.7, 179.5, 12.7, 184.7, 17.6, 184.7, 24.1, 178.2, 27.4, 173, 28.7, 165.2, 31.6, 154.8, 29.3, 153.9, 26.6, 161.3, 22.8]), s: 'wetTan' },
    { p: disc(160.5, 27, 3.9), s: 'wetGrey' },
    { p: rounded([175.6, 13, 178.9, 13.5, 182.4, 16.6, 183, 20.9, 180.2, 25.1, 176.3, 27.4, 173, 28, 171, 25.4, 172.6, 20.9, 173.4, 16.3]), s: 'wetRed' },
    { p: disc(180.8, 21.3, 3.3), s: 'wetGrey' },
  ],
  walls: [{ p: [163, 21.6, 168, 18.2, 172, 14, 176, 11.6, 181, 11.8, 184.8, 14.8], h: 0.45, w: 0.35 }],
  shrubs: [
    ...[[272.6, -4.4], [274.6, -6.2], [281.8, -4.7]].map(([x, z]) => ({ x, z, r: 0.7, c: '#4c7a3c' })),
    ...[[274.2, -1.2], [282, -0.6], [279.4, -4.2]].map(([x, z]) => ({ x, z, r: 0.6, c: '#8c9444' })),
    // Reddish shrubs in a row along Reaney Way.
    ...Array.from({ length: 13 }, (_, k) => ({ x: 305.5 + k * 2.65, z: -2.3 - k * 0.5, r: 0.75 + (k % 3) * 0.12, c: k % 4 ? '#7a4a40' : '#6b7a3c' })),
  ],
  beds: [{ p: [276.4, 0.6, 281, 1.1, 280.4, 2.6, 276, 2], plants: ['annual'], soil: false }],
  things: [
    { kind: 'bandstand', x: 311.8, z: -41.8, heading: 0.4 },
    { kind: 'lodge', x: 184, z: -14, ring: [166, -18.6, 173.7, -23.8, 190.6, -23.2, 199.6, -15.8, 192.4, -8, 188.6, -8, 183.8, -5.1, 174.6, -9.6, 173.4, -12.6, 170, -12], h: 2.9, rise: 1.8, c: '#74767b', c2: '#3d6ea6' },
    { kind: 'lodge', x: 144.4, z: 23, ring: [138.6, 17.3, 142.8, 14.6, 150.6, 26.6, 146.4, 29.3], h: 2.7, c2: '#8d949a' },
    { kind: 'lodge', x: 138, z: 12.6, ring: [135.5, 11.3, 138.8, 9.3, 140.9, 12.7, 137.6, 14.8], h: 2.5, c2: '#8d949a' },
    { kind: 'parkSign', x: 278.6, z: -0.7, heading: 0.35, text: ['REANEY', 'PARK'] },
    { kind: 'boulder', x: 275.9, z: 0.2, len: 1 }, { kind: 'boulder', x: 281.5, z: 1.2, len: 0.8 }, { kind: 'boulder', x: 273, z: 1, len: 0.7 },
    // The main play area.
    { kind: 'fort', x: 246.2, z: -19.4, heading: 0.7 },
    { kind: 'pipeSwings', x: 237.4, z: -20.4, heading: -0.84, len: 5, c: '#f2efe6' },
    { kind: 'purpleRider', x: 243.6, z: -26, heading: 0.6 },
    // The one by Reaney Way.
    { kind: 'archClimber', x: 315.6, z: -21.6, heading: 0.2 },
    { kind: 'spinner', x: 321.4, z: -20.6 },
    { kind: 'pipeSwings', x: 328.4, z: -31, heading: -1.02, len: 9 },
    // On the spray pad.
    { kind: 'sprayHoops', x: 160.3, z: 26.6, heading: 1.05 },
    { kind: 'tippingBuckets', x: 168.6, z: 26.4 },
    { kind: 'sprayPost', x: 169.6, z: 21.4, c: '#2f6fb5', c2: '#ef8a2c', text: ['ball'], h: 2.6 },
    { kind: 'sprayPost', x: 174.4, z: 18.4, c: '#9aa1a8', c2: '#d63a34', text: ['cannon'], h: 1.2, heading: 1.4 },
    { kind: 'sprayPost', x: 176.4, z: 23.6, c: '#2f6fb5', text: ['ring'], heading: 0.7 },
    { kind: 'sprayPost', x: 180.8, z: 21.3, c: '#ef8a2c', c2: '#7a4aa0', text: ['mushroom'], h: 2.4 },
    { kind: 'sprayPost', x: 179.4, z: 15.6, c: '#d63a34', text: ['bend'], h: 1.9, heading: 2 },
    { kind: 'sprayPost', x: 173.6, z: 25.6, c: '#3f9e58', text: ['bend'], h: 1.9, heading: -1 },
    // Round the pools.
    { kind: 'divingBoard', x: 147.5, z: 15.4, heading: 2.14, h: 0.6 },
    { kind: 'divingBoard', x: 150.4, z: 19.9, heading: 2.14, h: 0.9 },
    { kind: 'pennants', summer: true, x: 191.8, z: 7.85, heading: Math.PI / 2, len: 19 },
    { kind: 'pennants', summer: true, x: 204.3, z: 7.85, heading: Math.PI / 2, len: 19 },
    { kind: 'guardChair', summer: true, x: 211, z: 7.8, heading: -Math.PI / 2 }, { kind: 'guardChair', summer: true, x: 184.9, z: 5.2, heading: Math.PI / 2 }, { kind: 'guardChair', summer: true, x: 161.6, z: -1.6, heading: 0.6 },
    { kind: 'umbrellaTable', summer: true, x: 190, z: 20.6 }, { kind: 'umbrellaTable', summer: true, x: 195.4, z: 20 }, { kind: 'umbrellaTable', summer: true, x: 200.8, z: 19.8 }, { kind: 'umbrellaTable', summer: true, x: 158.2, z: -6.8 }, { kind: 'umbrellaTable', summer: true, x: 162.4, z: -9.6 },
    // The horseshoe pits, a stake at each end.
    { kind: 'stake', x: 297, z: -66.4, heading: -0.62 }, { kind: 'stake', x: 291.8, z: -59.2, heading: 2.52 },
    { kind: 'stake', x: 307.8, z: -58.1, heading: -0.7 }, { kind: 'stake', x: 302, z: -51.3, heading: 2.44 },
    { kind: 'table', x: 300.5, z: -57.4, heading: 0.9 },
  ],
};
