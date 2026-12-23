import type { SiteFix } from '../siteFixes';

/** The small lot beside the apartments west of the Forest Way lots: beds standing out into the rows. */
export const site: SiteFix = {
  name: 'Small lot below Forest Way',
  islands: [
    // The west bed.
    { p: [1009.6, 699.3, 1012, 699.5, 1013.9, 700.5, 1015.3, 702.2, 1014.6, 703.3, 1012.6, 704.3, 1011.5, 703.8, 1008.4, 700] },
    // The north bed.
    { p: [1019.3, 690.5, 1021.8, 689.6, 1024.5, 692.5, 1027, 695.2, 1025.6, 696.3, 1023.5, 698.2, 1021.8, 700, 1020.8, 699.6, 1019.4, 697.5, 1018.6, 695] },
    // The south-west bed.
    { p: [1020.6, 726, 1023.3, 724.5, 1025.2, 725, 1026.2, 726.2, 1025.7, 727.1, 1021.6, 727.6], top: 'bark' },
    // The tree bed on the east side.
    { p: [1033.6, 725.4, 1035.3, 724, 1038.4, 723.5, 1040.8, 725.4, 1039.8, 730.2, 1034.8, 731], top: 'bark' },
  ],
};
