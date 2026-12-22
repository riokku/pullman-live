import * as THREE from 'three';
import { patchShader } from './shaderPatch';

/**
 * The trees sway in Pullman's real wind (decision 0020): the wind speed and direction the
 * National Weather Service reports at the Pullman–Moscow airport (see `weather.ts`). Each tree
 * leans a little downwind and rocks in gusts that roll across town the way the wind blows,
 * more the higher up the tree and the stronger the wind; a calm day still has a faint breeze.
 * With "reduce motion" turned on in the device's settings the trees stand still.
 */

/** The wind as it is now, shared with the grass (`grassTufts.ts`). */
export const WIND_UNIFORMS = {
  uWindStrength: { value: 0 },
  uWindDir: { value: [1, 0] as [number, number] },
  uWindTime: { value: 0 },
};

/** Wind (km/h) at which trees sway their fullest, and the faint breeze of a calm day (0 to 1). */
const FULL_WIND_KMH = 40;
const CALM_BREEZE = 0.12;
/** How quickly the sway follows a change of wind (per second). */
const EASE = 0.5;

/** How strongly the trees sway (0 to 1.25) for a wind speed. */
export function swayStrength(windKmh: number): number {
  return Math.min(1.25, Math.max(CALM_BREEZE, windKmh / FULL_WIND_KMH));
}

/**
 * Which way the wind blows, as a unit direction on the map (x east, z south), from the
 * direction it blows from in degrees (0 north, 90 east). Unknown or calm: from the
 * south-west, Pullman's usual wind.
 */
export function windToward(fromDeg: number | null): [number, number] {
  const radians = ((fromDeg ?? 225) * Math.PI) / 180;
  return [-Math.sin(radians), Math.cos(radians)];
}

/** Whether the device asks for less motion. */
function reduceMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Moves the wind on: call each frame with the weather being shown. */
export function updateTreeWind(dt: number, look: { windKmh: number; windFromDeg: number | null }): void {
  const still = reduceMotion();
  const target = still ? 0 : swayStrength(look.windKmh);
  const ease = Math.min(1, dt * EASE);
  WIND_UNIFORMS.uWindStrength.value += (target - WIND_UNIFORMS.uWindStrength.value) * ease;
  const [tx, tz] = windToward(look.windFromDeg);
  const dir = WIND_UNIFORMS.uWindDir.value;
  const x = dir[0] + (tx - dir[0]) * ease, z = dir[1] + (tz - dir[1]) * ease;
  const length = Math.hypot(x, z) || 1;
  WIND_UNIFORMS.uWindDir.value = [x / length, z / length];
  if (!still) WIND_UNIFORMS.uWindTime.value += dt;
}

/**
 * Makes the trees drawn with `material` sway: every corner moves downwind by an amount that
 * grows with the square of its height above the tree's foot, so the trunk's foot stays put,
 * the crown and the top of the trunk move together, and the treetop moves most.
 */
export function swayTrees(material: THREE.Material): void {
  patchShader(material, 'tree-sway', (shader) => {
    Object.assign(shader.uniforms, WIND_UNIFORMS);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindStrength;\nuniform vec2 uWindDir;\nuniform float uWindTime;\nattribute float swayFoot;')
      .replace('#include <project_vertex>', `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition;
{
  // The tree's foot: a crown is placed by its middle, so it says how far below that the foot is.
  vec3 foot = (instanceMatrix * vec4(0.0, -swayFoot, 0.0, 1.0)).xyz;
  float up = max(mvPosition.y - foot.y, 0.0);
  // Gusts roll across town downwind; each tree rocks a little in its own time too.
  float wave = dot(foot.xz, uWindDir) * 0.045;
  float gust = 0.55 + 0.3 * sin(uWindTime * 0.9 - wave) + 0.15 * sin(uWindTime * 2.3 - wave * 1.7 + foot.x * 0.3);
  float flutter = 0.12 * sin(uWindTime * 3.1 + foot.x * 0.7 + foot.z * 0.5 + up * 0.6);
  mvPosition.xz += uWindDir * (uWindStrength * min(up * up * 0.006, up * 0.15) * (gust + flutter));
}
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`);
  });
}

/**
 * Marks a crown shape as placed by its middle, `below` (in its own units) above the tree's foot,
 * so it sways as one with its trunk: by its height above the ground, not above its middle.
 * Shapes without the mark (trunks) are placed by their foot.
 */
export function swayFrom(crown: THREE.BufferGeometry, below: number): THREE.BufferGeometry {
  crown.setAttribute('swayFoot', new THREE.Float32BufferAttribute(new Float32Array(crown.getAttribute('position').count).fill(below), 1));
  return crown;
}
