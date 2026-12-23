import { disc } from '../parkShapes';
import type { Park } from '../parks';

/**
 * Harrison Tot Lot: its new square of wood chips with a blue-roofed play set, swings and climbers,
 * and the red and yellow shade sail over a table, taken down outside summer. Traced from aerial
 * photos. The sail is after the city's parks plan; the new play sets, put in since those photos,
 * have been seen only from above.
 */
export const park: Park = {
  name: 'Harrison Tot Lot',
  walks: [{ p: [-274, -601.6, -270.6, -598.6, -266, -595.8, -261.6, -593.2], w: 1.4, s: 'g' }],
  playgrounds: [{
    at: [-252, -579], fresh: true, p: [-260.9, -592.4, -243.2, -592.2, -243.4, -565.2, -261.1, -565.2],
    pieces: [{ kind: 'rider', x: -245.6, z: -585, heading: -1.2 }, { kind: 'rider', x: -249.6, z: -583.4, heading: -0.8 }, { kind: 'rider', x: -246.4, z: -579.8, heading: -1.6 }],
  }],
  bushless: [disc(-270.2, -591.9, 6)],
  things: [
    { kind: 'fort', x: -256.6, z: -581.4, heading: 2.05, c: '#3f6fc0', c2: '#9aa1a8', c3: '#4a7bd0' },
    { kind: 'roundabout', x: -251.4, z: -589.2, c: '#3b4046', c2: '#8d949a' }, { kind: 'spinner', x: -259.2, z: -589.4, c: '#3f6fc0' },
    { kind: 'spinner', x: -247, z: -575.2, c: '#c9a24a' },
    { kind: 'monkeyBars', x: -246.6, z: -569.2, heading: 0.8 },
    { kind: 'pipeSwings', x: -256, z: -570.6, heading: -0.15, len: 7, c: '#8d9297' },
    { kind: 'shadeFrame', x: -270.2, z: -591.9 }, { kind: 'shadeSail', x: -270.2, z: -591.9, summer: true },
    { kind: 'cornerTable', x: -270.2, z: -591.7, heading: 0.4 },
  ],
};
