/** Close enough to see from the stop: across the street or just round the corner. */
export const CLOSE_METRES = 100;

/**
 * Other bus stops within a short walk of one stop, nearest first. Many
 * Pullman stops come in pairs, one on each side of the street, with buses
 * going opposite ways.
 */
export function closeStops(
  stops: readonly { x: number; z: number }[],
  index: number,
  within = CLOSE_METRES,
  count = 3,
): { index: number; metres: number }[] {
  const here = stops[index];
  return stopsNear(stops, here.x, here.z, within, count + 1).filter((s) => s.index !== index).slice(0, count);
}

/** A short walk from a shop or building: about five minutes. */
export const NEARBY_METRES = 300;

/** The bus stops within a short walk of a spot on the map, nearest first. */
export function stopsNear(
  stops: readonly { x: number; z: number }[],
  x: number,
  z: number,
  within = NEARBY_METRES,
  count = 3,
): { index: number; metres: number }[] {
  return stops
    .map((s, i) => ({ index: i, metres: Math.hypot(s.x - x, s.z - z) }))
    .filter((s) => s.metres <= within)
    .sort((a, b) => a.metres - b.metres)
    .slice(0, count);
}
