import type { Park } from '../parks';

/** Woodcraft Park: a quiet slope under old trees, with a bench that swings and a picnic table. Where the bench hangs is a guess from the photo in the city's parks plan; the table is where the city lists it. */
export const park: Park = {
  name: 'Woodcraft Park',
  things: [{ kind: 'swingSeat', x: -193.5, z: 466, heading: 1.9 }, { kind: 'table', x: -190, z: 494, heading: 0.5 }],
};
