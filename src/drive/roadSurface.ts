/**
 * What the weather does to the road while you drive: snow (falling, or lying
 * on the ground) makes it slippery, rain makes it a little slippery and wet.
 * Follows the map's weather: Pullman's real weather, or the one picked in the
 * time panel, and its "❄ Snow" on the ground.
 */

export interface Surface {
  /** how well the tyres grip: 1 on a dry road, less on a slippery one */
  grip: number;
  /** how wet the road is, 0 to 1 (how much spray the wheels throw up) */
  wet: number;
  /** snow on the road: the wheels throw up snow, not water */
  snowy: boolean;
}

export const DRY: Surface = { grip: 1, wet: 0, snowy: false };

/** On snow the tyres grip about half as well... */
export const SNOW_GRIP = 0.5;
/** ...and in heavy rain this much less than on a dry road. */
const RAIN_GRIP_LOSS = 0.25;

/**
 * The road for the weather: `precipitation` falling now at `intensity`
 * (0.35 light, 0.65 moderate, 1 heavy), and whether snow lies on the ground.
 */
export function surfaceFor(precipitation: 'rain' | 'snow' | null, intensity: number, snowOnGround: boolean): Surface {
  if (snowOnGround || precipitation === 'snow') return { grip: SNOW_GRIP, wet: 0, snowy: true };
  if (precipitation === 'rain') {
    const wet = Math.max(0, Math.min(1, intensity));
    return { grip: 1 - RAIN_GRIP_LOSS * wet, wet, snowy: false };
  }
  return DRY;
}

/** A tip shown at the start of a round, saying what the road is like (empty on a dry road). */
export function surfaceTip(surface: Surface): string {
  if (surface.snowy) return '❄ Snowy roads: slow to stop, and the car slides';
  if (surface.wet > 0) return '🌧 Wet roads: a little less grip';
  return '';
}
