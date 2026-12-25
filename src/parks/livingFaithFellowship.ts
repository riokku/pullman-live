import type { Park } from '../parks';

/** The planting round Living Faith Fellowship: bark beds with shrubs between its walks and lots, as an aerial photo shows them. What grows there is a guess from their size and colour. */
export const park: Park = {
  name: 'Living Faith Fellowship beds',
  under: [
    { p: [-701.8, 1023.8, -699, 1022.8, -693.2, 1035.8, -690, 1043.8, -692.8, 1049.8, -695.9, 1047.8, -697.8, 1038.8], s: 'bark' },
    { p: [-727, 1085.4, -711.8, 1081.8, -703.2, 1075.8, -703.2, 1072.8, -710, 1078.2, -725.8, 1081.4], s: 'bark' },
    { p: [-709.4, 1064.2, -703, 1067.8, -702.6, 1071.2, -710.2, 1069.4], s: 'bark' },
  ],
  shrubs: [[-700.4, 1026], [-699.2, 1030], [-696, 1036.4], [-694.6, 1040.6], [-693.6, 1045], [-724, 1083], [-719.6, 1081.8], [-714.4, 1080.6], [-709.8, 1078.6], [-705.4, 1075.4], [-708.4, 1066.6], [-705, 1069.2]]
    .map(([x, z], k) => ({ x, z, r: 0.7 + (k % 3) * 0.2, h: 0.9 + (k % 2) * 0.35, c: ['#4f7a3e', '#64803f', '#436b3c'][k % 3] })),
  fences: [
    { k: 'chain', p: [-775.4, 910.4, -770.1, 936.3, -765, 965.8, -761, 982.8, -752, 999.8, -755.2, 1013.8], h: 1.4 },
  ],
};
