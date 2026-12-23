import type { FlatPoints } from '../data';
import { rounded } from '../parkShapes';
import { ballField, racketCourt } from '../parkSports';
import type { Park } from '../parks';

/** The way the courts run: nearly north to south. */
const DOWN = [-0.045, 0.999] as const;
/** The four pickleball courts painted over the tennis court, and the two of their own. */
const PAINTED = [[129.1, 674.7], [137.7, 674.8], [128.4, 693.2], [136.9, 693.4]] as const, OWN = [[148.8, 675.4], [147.9, 694.2]] as const;
/** The green slab under them all, with a fence round it. */
const SLAB: FlatPoints = [122.8, 664.1, 141.9, 665, 154, 665.8, 152.6, 702.3, 121.3, 702];

/**
 * Kruegel Park: the all-dirt ball field with its hooded backstop and two banks of bleachers, the
 * blue courts on their green slab, and the purple play sets with pale blue slides. Traced from
 * aerial photos; the backstop, bleachers and biggest play set are after the city's photos. The
 * picnic shelter was replaced in 2022 and no photo of the new one was found: only its roof is known.
 */
export const park: Park = {
  name: 'Kruegel Park',
  without: {
    buildings: [[109, 688], [96, 762], [121, 763]],
    areas: ([[132, 682], ...[[149.1, 674], [147.7, 692.3], [129.2, 673], [137.5, 673.6], [127.7, 691], [136.4, 691.6]]] as [number, number][]).map((at) => ({ k: 'pitch' as const, at })),
  },
  regrassed: [[120, 590]],
  playgrounds: [{ at: [138, 720], p: [114.4, 707, 157, 709.5, 158, 707, 163.4, 707.4, 161.2, 737, 145, 736.5, 114.4, 733.8], pieces: [] }],
  fences: [
    { k: 'chain', p: [85.4, 574.3, 93.3, 565.1, 148.5, 565.1, 162.2, 583, 159.4, 628], h: 1.3, cap: true },
    { k: 'chain', p: [98.2, 611, 105.2, 623, 107.7, 627.4], h: 2.6 }, { k: 'chain', p: [113.5, 629, 118, 626.4, 129, 620.6], h: 2.6 },
    { k: 'chain', p: [...SLAB, SLAB[0], SLAB[1]], h: 3 }, { k: 'chain', p: [141.9, 665, 140, 702.3], h: 3 }, { k: 'chain', p: [141.3, 684.4, 153.3, 685.1], h: 1.4 },
  ],
  under: [
    { p: SLAB, s: 'courtGreen' },
    { p: [96.8, 612.2, 98.6, 611, 105, 622.4, 101.8, 625, 98.6, 619], s: 'concrete' },
    { p: [118.2, 627, 128.4, 621.2, 129.6, 623, 125.6, 626.6, 120.4, 629.8], s: 'concrete' },
    { p: [84.6, 757.4, 94.2, 758.2, 93.6, 769, 84, 767.8], s: 'concrete' },
  ],
  over: [
    ...ballField({ home: [112, 624.4], second: [118.9, 599.4], foul: 55, dirt: [rounded([110.9, 627.4, 106.5, 623.4, 101.5, 616.4, 98.6, 609.1, 99.9, 602.5, 105.2, 595.6, 112.5, 591.9, 118.3, 591.9, 125.6, 595.2, 130.5, 600.9, 132.6, 607.4, 131.8, 614, 129.3, 619.3, 123.2, 623.8, 115.8, 627.5], 1)] }),
    ...racketCourt('tennis', 132.1, 684.1, ...DOWN),
    ...PAINTED.flatMap(([x, z]) => racketCourt('pickleball', x, z, ...DOWN, null)),
    ...OWN.flatMap(([x, z]) => racketCourt('pickleball', x, z, ...DOWN)),
  ],
  // The bank of shrubs between the courts and the playground.
  shrubs: Array.from({ length: 13 }, (_, k) => ({ x: 119 + k * 2.9, z: 705.4 + (k % 3) * 0.5, r: 1.5 + (k % 4) * 0.15, h: 1.8 + (k % 3) * 0.35, c: ['#4c7a3c', '#5f7d3f', '#456f42'][k % 3] })),
  things: [
    { kind: 'backstopHood', x: 110.6, z: 628.2, heading: 2.87, len: 6 },
    { kind: 'bleachers', x: 103.4, z: 619.6, heading: 2.13, len: 6.4 }, { kind: 'bleachers', x: 121.6, z: 625.6, heading: 3.62, len: 6.4 },
    { kind: 'bench', x: 99.8, z: 614.6, heading: 2.13 }, { kind: 'bench', x: 127, z: 622.6, heading: 3.62 },
    { kind: 'pipeTable', x: 98.6, z: 624.4, heading: 0.6, c: '#a83a30' },
    { kind: 'courtNet', x: 132.1, z: 684.1, len: 12.4, heading: -0.045 }, ...OWN.map(([x, z]) => ({ kind: 'courtNet' as const, x, z, len: 6.6, heading: -0.045 })),
    { kind: 'hoop', x: 131.4, z: 700.9, heading: Math.PI },
    { kind: 'spiralTower', x: 145.6, z: 718.4, heading: -0.6, c: '#56b4e0', c2: '#5b3f86' },
    { kind: 'archClimber', x: 133.9, z: 713.6, heading: 1.4, c: '#56b4e0', c2: '#5b3f86' },
    { kind: 'archClimber', x: 144.2, z: 730.2, heading: 0.4, c: '#5b3f86', c2: '#a9c4d8' },
    { kind: 'pipeSwings', x: 119.2, z: 714.2, heading: Math.PI / 2, len: 9, c: '#5b3f86' }, { kind: 'pipeSwings', x: 119.2, z: 724.9, heading: Math.PI / 2, len: 9, c: '#5b3f86' },
    { kind: 'spinner', x: 156.2, z: 720.2, c: '#c8452f' },
    { kind: 'gableShed', x: 108.2, z: 688.4, len: 10, wide: 5.4, h: 2.6, rise: 1, heading: -1.82, c: '#8a7763', c2: '#b7a88f', c3: '#5b5148' },
    { kind: 'openShelter', x: 89.4, z: 762.8, len: 10.5, wide: 8.4, h: 2.4, rise: 1.2, heading: 1.62, c: '#6f7f7b' },
    { kind: 'gableShed', x: 121.2, z: 764.4, len: 6, wide: 4.6, h: 2.4, rise: 1, heading: -1.77, c: '#75675b', c2: '#d5cab6' },
  ],
};
