// Reading what kind of sports field a pitch is from OpenStreetMap's tags (used by fetch-map.mjs).

/**
 * What a pitch or running track is, for drawing its surface and lines: soccer, football,
 * baseball, tennis, pickleball, basketball or volleyball by its sport; track for a running
 * track (an oval when it's big enough, a red runway when it isn't); otherwise by its surface:
 * sand, tartan (a track's red rubber), court (asphalt or concrete) or grass.
 */
export function pitchKind(tags) {
  if (tags.leisure === 'track') return 'track';
  const sports = (tags.sport ?? '').split(';').map((s) => s.trim());
  if (sports.includes('american_football')) return 'football';
  if (sports.includes('soccer')) return 'soccer';
  if (sports.includes('baseball') || sports.includes('softball')) return 'baseball';
  if (sports.includes('tennis')) return 'tennis';
  if (sports.includes('pickleball')) return 'pickleball';
  if (sports.includes('basketball')) return 'basketball';
  if (sports.includes('beachvolleyball') || sports.includes('volleyball')) return 'volleyball';
  if (tags.surface === 'sand') return 'sand';
  if (tags.surface === 'tartan') return 'tartan';
  if (['asphalt', 'concrete', 'paved'].includes(tags.surface) || sports.includes('skateboard')) return 'court';
  return 'grass';
}
