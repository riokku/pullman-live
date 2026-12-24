import * as THREE from 'three';

/**
 * How all of Pullman's water catches the light: the river, creeks, ponds and
 * swimming pools share it. Looking down into water you see the water itself;
 * looking across it, more and more of the sky is mirrored in it (as real water
 * does), broken up by ripples, with sparkles where the ripples catch the sun.
 * No second picture of the scene is drawn for the reflection, so it costs
 * almost nothing, even on phones; it mirrors the painted sky's colours, not
 * the trees and buildings.
 */

/** The sky and sun the water mirrors, kept in step with the time of day and the weather (`DayNight`). */
export const WATER_LIGHT = {
  uSkyTop: { value: new THREE.Color('#9ccbea') },
  uSkyHorizon: { value: new THREE.Color('#f2dcb4') },
  /** points at the sun */
  uSunDir: { value: new THREE.Vector3(-0.45, 1, 0.55).normalize() },
  /** the sun's colour times how strongly it shines through the clouds (0 at night) */
  uSunGlint: { value: new THREE.Color('#ffe3b3') },
  /** how hard it rains on the water, 0 to 1 */
  uRain: { value: 0 },
};

/** Copies the current sky colours and sun into the water. */
export function setWaterLight(skyTop: THREE.Color, skyHorizon: THREE.Color, sunDirection: THREE.Vector3, sunColour: THREE.Color, sunStrength: number): void {
  WATER_LIGHT.uSkyTop.value.copy(skyTop);
  WATER_LIGHT.uSkyHorizon.value.copy(skyHorizon);
  WATER_LIGHT.uSunDir.value.copy(sunDirection).normalize();
  WATER_LIGHT.uSunGlint.value.copy(sunColour).multiplyScalar(sunStrength);
}

/**
 * GLSL for the shared look. `waterRipple` gives a rippled surface normal from a
 * spot on the water (metres) and the time; `waterSheen` gives the mirrored sky
 * and sun to add to the water's own colour, and how much of that colour is
 * still seen through the reflection.
 */
export const WATER_LIGHT_GLSL = `
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunGlint;
uniform float uRain;
float rippleHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float rippleNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(rippleHash(i), rippleHash(i + vec2(1.0, 0.0)), u.x),
             mix(rippleHash(i + vec2(0.0, 1.0)), rippleHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
/** Height of the ripples at p (metres), two layers drifting different ways. */
float rippleHeight(vec2 p, vec2 drift) {
  return rippleNoise(p * 0.32 + drift) * 0.7 + rippleNoise(p * 0.85 - drift * 1.6 + 7.3) * 0.3;
}
/**
 * The rippled normal at p. drift moves the ripples (downstream on a river);
 * strength is how choppy they look; fade (0 near, 1 far) calms them far away,
 * where they'd only flicker.
 */
vec3 waterRipple(vec2 p, vec2 drift, float strength, float fade) {
  float e = 0.4;
  float h = rippleHeight(p, drift);
  float hx = rippleHeight(p + vec2(e, 0.0), drift) - h;
  float hz = rippleHeight(p + vec2(0.0, e), drift) - h;
  float s = strength * (1.0 - 0.85 * fade);
  return normalize(vec3(-hx / e * s, 1.0, -hz / e * s));
}
/** The painted sky, as on the sky dome: haze at the horizon, blue overhead. */
vec3 waterSkyAt(vec3 dir) {
  float up = clamp(dir.y, 0.0, 1.0);
  return mix(uSkyHorizon, uSkyTop, smoothstep(0.0, 0.45, pow(up, 0.7)));
}
/**
 * What the water mirrors, looking along view (from the eye to the water) at a
 * surface with normal n. Returns the sky and sun to add (rgb) and how much of
 * the water's own colour shows through (a). mirror scales how glassy it is
 * (lower for murky, choppy water); edgeShade darkens the mirrored sky, as the
 * banks and brush do near the shore.
 */
vec4 waterSheen(vec3 view, vec3 n, float mirror, float edgeShade) {
  float facing = clamp(dot(-view, n), 0.0, 1.0);
  // Schlick's approximation for water, lifted a little so it reads as painted.
  float fresnel = 0.03 + 0.97 * pow(1.0 - facing, 5.0);
  fresnel = clamp(fresnel * mirror, 0.0, 0.92);
  vec3 r = reflect(view, n);
  r.y = abs(r.y);
  vec3 sky = waterSkyAt(r) * (1.0 - edgeShade);
  // The sun's own sparkle: a tight highlight broken into dabs by the ripples.
  float sun = pow(max(dot(r, uSunDir), 0.0), 220.0);
  float sparkle = smoothstep(0.25, 0.6, sun) * 1.6 + sun * 0.6;
  return vec4(sky * fresnel + uSunGlint * sparkle * (1.0 - edgeShade), 1.0 - fresnel);
}
`;
