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
  return stops
    .map((s, i) => ({ index: i, metres: Math.hypot(s.x - here.x, s.z - here.z) }))
    .filter((s) => s.index !== index && s.metres <= within)
    .sort((a, b) => a.metres - b.metres)
    .slice(0, count);
}
