import type { SiteFix } from '../siteFixes';

/**
 * The Kamiaken Street bridge over the South Fork of the Palouse River, traced over the aerial photo:
 * its deck starts south of the crosswalk, and the walk and the riverside trail on its downtown side
 * share one strip inside the balustrade, where the map has one in the street and one over the water.
 * (Its file comes after Porchlight Pizza's, whose trail end it carries on from.)
 */
export const site: SiteFix = {
  name: 'Kamiaken Street bridge',
  bridgeEnds: [[-180.3, 42.3, -184.5, 48.7], [-177.1, 45.9, -179.9, 52.3]],
  ways: { points: [[-177.3, 53.9, -179.3, 52.7], [-190.4, 73.7, -192.5, 72.9], [-194.9, 72.9, -193.1, 72.6]] },
};
