// Reading parking lots from OpenStreetMap's tags (used by fetch-map.mjs).

const GRAVEL = new Set(['gravel', 'fine_gravel', 'compacted', 'unpaved', 'dirt', 'ground', 'grass', 'pebblestone']);
const CONCRETE = new Set(['concrete', 'concrete:plates', 'paving_stones', 'sett']);

/** What a parking lot is made of when it isn't asphalt (most are): g (gravel) or c (concrete). */
export function lotSurface(tags) {
  if (GRAVEL.has(tags.surface)) return 'g';
  if (CONCRETE.has(tags.surface)) return 'c';
  return undefined;
}
