import type { Park } from '../parks';

/** Columbia Village's paved square and its southern walks, traced over the aerial view, and the shrubs along building P's front, as the university's photo shows them (decision 0349). */
export const park: Park = {
  name: 'Columbia Village grounds',
  walks: [
    // Between M and N, and between P and Q, down to the lot.
    { p: [1318.3, 662.2, 1320.5, 676, 1322.4, 687], w: 1.6, s: 'c' },
    { p: [1356.3, 648, 1357.6, 660, 1360, 679], w: 1.6, s: 'c' },
  ],
  // The square between F and G.
  under: [{ p: [1331.8, 607.2, 1340.8, 605.6, 1343.3, 619, 1332.2, 618.6], s: 'concrete' }],
  shrubs: [
    { x: 1353.4, z: 645.8, r: 0.8, h: 1.5, c: '#6d8a4a' },
    { x: 1351.1, z: 645.9, r: 0.6, h: 1, c: '#557d45' },
    { x: 1348.9, z: 646.6, r: 0.9, h: 1.7, c: '#6d8a4a' },
    { x: 1346.9, z: 646.6, r: 0.8, h: 1.3, c: '#557d45' },
    { x: 1344.9, z: 647.3, r: 1, h: 1.1, c: '#6b4450' },
    { x: 1343.3, z: 647.8, r: 0.8, h: 1, c: '#6b4450' },
    { x: 1341.3, z: 649.0, r: 0.95, h: 1.4, c: '#6d8a4a' },
  ],
};
