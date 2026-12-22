/**
 * The soft round glows on car lamps (decision 0199). A glow is a flat disc facing the camera, so the
 * bumper, the bodywork or the road just in front of its middle used to slice pieces off it.
 */

/** Traffic's glows are this wide close up, and this wide from far off, where they mark the car (metres). */
export const GLOW_NEAR = 0.95;
export const GLOW_FAR = 2.4;
/** They grow from one to the other between these distances from the camera (metres). */
const GROW_FROM = 15;
const GROW_BY = 90;

/** How wide a traffic lamp's glow is at this distance from the camera; the shader below matches it. */
export function glowWidth(distance: number): number {
  const t = Math.min(1, Math.max(0, (distance - GROW_FROM) / (GROW_BY - GROW_FROM)));
  return GLOW_NEAR + (GLOW_FAR - GLOW_NEAR) * t * t * (3 - 2 * t);
}

/** Where a lamp's glow sits on a traffic car: to the side of its middle, over the ground, and out from its middle (metres). */
export interface LampPlace { side: number; up: number; out: number }
/** Close to the modelled lamps of all three traffic cars (`TRAFFIC_CARS`), just out from their faces. */
export const HEADLAMP: LampPlace = { side: 0.6, up: 0.86, out: 2.14 };
export const TAIL_LAMP: LampPlace = { side: 0.67, up: 0.7, out: 2.13 };

/** Shader functions for a lamp's glow. */
export const LAMP_GLOW_PARS = `
  float glowFar(float distance) { return smoothstep(${GROW_FROM.toFixed(1)}, ${GROW_BY.toFixed(1)}, distance); }
  float glowWidth(float distance) { return mix(${GLOW_NEAR.toFixed(2)}, ${GLOW_FAR.toFixed(2)}, glowFar(distance)); }
  // The glow's place on the screen, but as deep as if it stood in front of its lamp by about its own size:
  // clear of the bumper and the road, while a whole car in the way still hides it.
  vec4 glowPlace(vec4 mv, float width) {
    vec4 place = projectionMatrix * mv;
    float forward = min(0.3 + 0.5 * width, -mv.z * 0.5);
    vec4 nearer = projectionMatrix * vec4(mv.xy, mv.z + forward, 1.0);
    place.z = nearer.z / nearer.w * place.w;
    return place;
  }`;
