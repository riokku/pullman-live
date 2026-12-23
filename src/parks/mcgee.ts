import type { FlatPoints } from '../data';
import type { Park } from '../parks';

/** The round playground, without the building the map draws as part of it. */
const PLAY: FlatPoints = [1081.9, -766, 1082.9, -771.5, 1086.5, -775.4, 1092, -776.6, 1097, -778.4, 1101.5, -777, 1106, -773.5, 1109.3, -768, 1110.2, -761.5, 1108.6, -756, 1104.5, -752.5, 1101, -751, 1094, -752, 1087, -754, 1084, -759];
const COURT: FlatPoints = [1103.2, -816.2, 1127, -815.2, 1126.3, -797.3, 1102.5, -798.2, 1103.2, -816.2];

/**
 * McGee Park: the red and silver play sets put in in 2023, the log picnic shelter, the white and
 * stone building with its deep shingled band, and the fenced basketball court. Traced from aerial
 * photos; the play sets, shelter and building are after the city's photos. The ball field is plain
 * grass now: no dirt shows from the air.
 */
export const park: Park = {
  name: 'McGee Park',
  regrassed: [[1140, -765]],
  playgrounds: [{ at: [1096, -765], p: PLAY, pieces: [{ kind: 'rider', x: 1103.6, z: -759.6, heading: 2.4 }, { kind: 'rider', x: 1104.8, z: -761.6, heading: 1.8 }] }],
  fences: [{ k: 'chain', p: COURT, h: 3 }],
  under: [{ p: [1089.6, -780.4, 1097.2, -780.8, 1097.2, -778.4, 1089.8, -777.4], s: 'concrete' }, { p: [1080, -761.4, 1083, -760.6, 1084.4, -756.4, 1080, -756], s: 'concrete' }],
  things: [
    { kind: 'shingledBlock', x: 1093.8, z: -785.6, len: 5.6, wide: 10 },
    { kind: 'openShelter', x: 1077.2, z: -756.8, heading: Math.PI / 2, len: 8, wide: 6 },
    { kind: 'fort', x: 1098.6, z: -757.6, heading: 0.3, c: '#a8282c', c2: '#a7adb2', c3: '#b8322c' },
    { kind: 'spiralTower', x: 1094.6, z: -770.6, heading: 0.4, c: '#b8322c', c2: '#9aa1a8' },
    { kind: 'archClimber', x: 1101, z: -769.6, heading: 1.2, c: '#b8322c', c2: '#5d86a8' },
    { kind: 'roundabout', x: 1088, z: -773.4 },
    { kind: 'pipeSwings', x: 1087.4, z: -763, heading: -1.3, len: 13, c: '#b3b9be' },
    { kind: 'bench', x: 1108.2, z: -768.4, heading: -Math.PI / 2 + 0.3 }, { kind: 'bench', x: 1089.6, z: -751.4, heading: 2.9 },
    { kind: 'hoop', x: 1104.6, z: -807.3, heading: Math.PI / 2 }, { kind: 'hoop', x: 1125, z: -806.2, heading: -Math.PI / 2 },
  ],
};
