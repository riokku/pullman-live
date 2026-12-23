import type { SiteFix } from '../siteFixes';

/** Pullman City Hall on Southeast Crestview Street: the lower lot below its long wall, the concrete under its drive-through canopy and by the recreation center's south door, and the planted beds in front (the wall, the junipers, the flagpole and the chargers are part of the building's model). */
export const site: SiteFix = {
  name: 'Pullman City Hall',
  paved: [
    { p: [-453.5, 1204.5, -449, 1206.8, -441.5, 1207.6, -441, 1213.4, -425.6, 1219.6, -424.8, 1238, -422, 1243.2, -417.6, 1246, -418, 1250, -424, 1250.5, -431, 1243, -441, 1229, -451, 1214.5] },
    { p: [-418.2, 1203, -410.9, 1203.3, -411.1, 1209.7, -418.2, 1209.5], m: 'c' },
    { p: [-425.5, 1152, -421, 1153.2, -416.6, 1153.6, -417.2, 1163, -425.5, 1162.6], m: 'c' },
  ],
  islands: [
    { p: [-440.6, 1209.6, -432.4, 1210, -421.6, 1210.4, -421.9, 1217.6, -425.2, 1218.8, -440.6, 1212.7], top: 'bark' },
    { p: [-420.6, 1124.9, -414.8, 1124.6, -416, 1153.2, -419.7, 1153.2, -421.2, 1149, -420.3, 1142.6, -418.4, 1136, -418, 1131, -418.8, 1127] },
  ],
  // Low junipers stand here, not trees: they're in the model.
  notTrees: [[-442, 1210], [-440, 1210]],
};
