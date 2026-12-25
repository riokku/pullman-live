/** How much a plain grey roof is warmed: each of red, green and blue is multiplied by this much. */
const WARMTH = [1.1, 1.0, 0.82] as const;
/** A roof with this much colour of its own (0 is grey, 1 pure colour) is left as it is; the greyer it is, the more it's warmed. */
const OWN_COLOUR = 0.35;

/** How light a colour looks, 0 to 255. */
const lightness = ([r, g, b]: readonly number[]) => 0.299 * r + 0.587 * g + 0.114 * b;

/**
 * A roof colour measured from the aerial photo, as our golden light would show it. The real roofs are
 * mostly grey, and whole hills of them looked cold beside the rest of the town. Each keeps its own
 * lightness, so neighbours still differ just as they really do. See docs/decisions/0259-warmer-measured-roofs.md.
 */
export function warmRoof(colour: string): string {
  const real = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  const most = Math.max(...real);
  if (!most) return colour;
  const share = Math.max(0, 1 - (most - Math.min(...real)) / most / OWN_COLOUR);
  const warmed = real.map((c, i) => c * (1 + (WARMTH[i] - 1) * share));
  const keep = lightness(real) / lightness(warmed);
  return `#${warmed.map((c) => Math.min(255, Math.round(c * keep)).toString(16).padStart(2, '0')).join('')}`;
}
