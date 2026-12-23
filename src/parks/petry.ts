import type { Park } from '../parks';

/** Petry Natural Area: a cedar bench beside a stone marker on the trail, and two tables on mulch among the trees, where the city lists them; after the photos in its parks plan. Which way they face is a guess. */
export const park: Park = {
  name: 'Petry Natural Area',
  under: [{ p: [301.8, -681, 304, -683.2, 306.4, -681, 304, -678.8], s: 'bark' }],
  things: [{ kind: 'stoneMarker', x: 273, z: -674, heading: -1.92 }, { kind: 'cornerTable', x: 304, z: -681 }, { kind: 'bench', x: 299, z: -655, heading: 0.4 }],
};
