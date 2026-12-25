import type { Park } from '../parks';

/** The Chevrolet dealership's planting: the bed along Bishop Boulevard and the shrubs by the showroom. Its two sheds are part of the dealership's own model, so the map's plain ones go. */
export const park: Park = {
  name: 'Chevrolet beds',
  without: { buildings: [[-314, 1616], [-245.5, 1611]] },
  under: [
    { p: [-282, 1714, -259, 1715.8, -234.4, 1718, -235, 1720.8, -260.4, 1719.4, -281.8, 1718.4], s: 'bark' },
  ],
  shrubs: [
    ...[[-279, 1715.4], [-263.4, 1716.6], [-260.8, 1716.9], [-258.6, 1716.4], [-250.4, 1717.6], [-247.6, 1717.8], [-244.8, 1718], [-241.8, 1718.2]].map(([x, z], k) => ({ x: x + 1.6, z: z + 0.8, r: 1.2 + (k % 3) * 0.2, h: 1.1 + (k % 2) * 0.3, c: ['#4f7a3e', '#5f8a42'][k % 2] })),
    ...[[-231, 1688.6], [-229.4, 1690.2], [-231.6, 1691.2]].map(([x, z]) => ({ x: x + 0.4, z, r: 0.6, h: 0.6, c: '#86705a' })),
  ],
};
