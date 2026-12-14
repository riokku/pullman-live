// Reading what a trail is made of from OpenStreetMap's tags (used by fetch-map.mjs).

const SURFACES = {
  asphalt: 'a', paved: 'a', chipseal: 'a',
  concrete: 'c', 'concrete:plates': 'c', 'concrete:lanes': 'c', paving_stones: 'c', sett: 'c', bricks: 'c',
  gravel: 'g', fine_gravel: 'g', compacted: 'g', unpaved: 'g', pebblestone: 'g',
  dirt: 'd', ground: 'd', earth: 'd', grass: 'd', mud: 'd', sand: 'd', woodchips: 'd',
};

/**
 * What a path that isn't a sidewalk is made of, as one letter: a (asphalt), c (concrete),
 * g (gravel) or d (dirt). Its `surface` tag when OpenStreetMap has one we know; most paths
 * have none, so then by the kind of path: footways, steps and plazas are concrete, cycleways
 * asphalt, farm tracks gravel, and other paths dirt.
 */
export function trailSurface(tags) {
  const tagged = SURFACES[tags.surface];
  if (tagged) return tagged;
  if (tags.highway === 'cycleway') return 'a';
  if (tags.highway === 'track') return 'g';
  if (tags.highway === 'path') return 'd';
  return 'c';
}
