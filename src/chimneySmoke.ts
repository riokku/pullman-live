import * as THREE from 'three';
import { NIGHT_UNIFORM } from './dayNight';
import { seededRandom } from './random';
import type { Season } from './seasons';

/**
 * Smoke curling from the houses' brick chimneys in the cold months (decision 0174). Each lit
 * chimney sends up a slow line of soft painted puffs that swell, bend downwind with Pullman's
 * real wind (as the trees do) and thin out to nothing.
 *
 * All the puffs are one set of points, moved entirely by the graphics card.
 */

/** The top of a chimney. */
export interface ChimneyTop { x: number; y: number; z: number }

/** How many puffs each chimney's smoke is made of. */
const PUFFS = 16;
/** Nothing is drawn from this far off (m): the puffs would be specks. */
const REACH = 1500;
/** The strongest wind that still bends the smoke further (km/h). */
const FULL_WIND_KMH = 40;
/** How quickly the smoke follows a change of wind, and fires are lit or go out (per second). */
const EASE = 0.5;

/** How many of the chimneys have a fire under them on a day of each season... */
const FIRES: Record<Season, number> = { winter: 0.75, fall: 0.35, spring: 0.2, summer: 0 };

/**
 * The share of chimneys smoking (0 to 1): most in winter and none in summer, more when it snows,
 * and more in the morning and evening (when people are home) than in the middle of the day or
 * the small hours.
 */
export function smokingShare(season: Season, snow: boolean, hour: number): number {
  const fires = snow ? 0.9 : FIRES[season];
  const home = (hour >= 6 && hour < 10) || hour >= 16;
  return fires * (home ? 1 : 0.55);
}

/** How far each puff is carried downwind over its life (m), as x (east) and z (south). */
export function smokeDrift(windKmh: number, fromDeg: number | null): [number, number] {
  // Unknown: from the south-west, Pullman's usual wind.
  const radians = ((fromDeg ?? 225) * Math.PI) / 180;
  const far = 2 + 16 * Math.min(1, Math.max(0, windKmh) / FULL_WIND_KMH);
  return [-Math.sin(radians) * far, Math.cos(radians) * far];
}

export class ChimneySmoke {
  readonly points: THREE.Points;
  /** Half the height of the picture in pixels, so puffs are the right size on screen. */
  pixelScale = innerHeight / 2;
  private readonly uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) as typeof THREE.UniformsLib.fog,
    uTime: { value: 0 },
    uDrift: { value: new THREE.Vector2(...smokeDrift(8, null)) },
    uSmoking: { value: 0 },
    uScale: { value: 1 },
    uNight: NIGHT_UNIFORM,
  };
  /** Before the first update there is no smoke to fade from, so the first share is taken at once. */
  private started = false;

  constructor(chimneys: readonly ChimneyTop[]) {
    const rand = seededRandom(174);
    const position: number[] = [], puff: number[] = [];
    for (const top of chimneys) {
      // Each chimney's own place in the order they're lit, and its own time, so no two puff together.
      const order = rand(), start = rand();
      for (let i = 0; i < PUFFS; i++) {
        position.push(top.x, top.y, top.z);
        puff.push(order, (start + i / PUFFS) % 1, rand());
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('aPuff', new THREE.Float32BufferAttribute(puff, 3));
    this.points = new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      fog: true,
      vertexShader: `
        #include <fog_pars_vertex>
        uniform float uTime;
        uniform vec2 uDrift;
        uniform float uSmoking;
        uniform float uScale;
        attribute vec3 aPuff; // which chimneys light first, where in its life the puff starts, and its own shape
        varying float vAge;
        varying float vShape;
        varying float vStrength;
        void main() {
          float age = fract(uTime * 0.05 + aPuff.y);
          vAge = age;
          vShape = aPuff.z;
          float lit = smoothstep(aPuff.x - 0.02, aPuff.x + 0.02, uSmoking - 0.02);
          vec3 p = position;
          // Up quickly while it's hot, then slower; carried further downwind the higher it gets.
          p.y += 0.3 + 12.0 * (1.0 - (1.0 - age) * (1.0 - age));
          p.xz += uDrift * pow(age, 1.5);
          float curl = age * 9.0 - uTime * 0.6 + aPuff.x * 40.0;
          p.xz += vec2(sin(curl), cos(curl * 0.8)) * 0.9 * age;
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float across = mix(1.3, 5.2, pow(age, 0.85)) * (0.85 + 0.3 * aPuff.z);
          float pixels = across * projectionMatrix[1][1] * uScale / max(-mvPosition.z, 0.1);
          // In quickly, out slowly; faint once it's only a few pixels across, and gone right by the camera.
          vStrength = lit * smoothstep(0.0, 0.08, age) * (1.0 - age) * smoothstep(1.0, 3.0, pixels) * smoothstep(3.0, 9.0, -mvPosition.z);
          gl_PointSize = vStrength > 0.004 ? min(pixels, 220.0) : 0.0;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <common>
        #include <fog_pars_fragment>
        uniform float uNight;
        varying float vAge;
        varying float vShape;
        varying float vStrength;
        void main() {
          vec2 at = (gl_PointCoord - 0.5) * 2.0;
          at.y = -at.y;
          // A lumpy blob, a little different for each puff, with the soft edge of a loaded brush.
          float around = atan(at.y, at.x) + vShape * 6.28;
          float edge = 0.8 + 0.09 * sin(around * 3.0) + 0.06 * sin(around * 5.0 + vShape * 20.0);
          float cover = 1.0 - smoothstep(edge * 0.45, edge, length(at));
          if (cover * vStrength < 0.004) discard;
          // Paler where the light catches the top, cooler underneath; blue-grey by night, warm at the chimney's mouth.
          float top = smoothstep(-0.7, 0.7, at.y);
          vec3 day = mix(vec3(0.36, 0.4, 0.52), vec3(0.86, 0.84, 0.82), top);
          vec3 night = mix(vec3(0.08, 0.11, 0.2), vec3(0.3, 0.34, 0.46), top);
          night += vec3(0.22, 0.09, 0.02) * (1.0 - smoothstep(0.0, 0.22, vAge));
          gl_FragColor = vec4(mix(day, night, uNight), cover * vStrength * 0.72);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    }));
    this.points.name = 'chimney-smoke';
    this.points.frustumCulled = false;
    this.points.raycast = () => {}; // never picked by taps or clicks
  }

  /** Call every frame. With "reduce motion" on, the smoke hangs still. */
  update(dt: number, viewDistance: number, share: number, wind: { windKmh: number; windFromDeg: number | null }): void {
    const ease = this.started ? Math.min(1, dt * EASE) : 1;
    this.started = true;
    const smoking = this.uniforms.uSmoking;
    smoking.value += (share - smoking.value) * ease;
    this.points.visible = viewDistance < REACH && smoking.value > 0.005;
    const [x, z] = smokeDrift(wind.windKmh, wind.windFromDeg);
    const drift = this.uniforms.uDrift.value;
    drift.set(drift.x + (x - drift.x) * ease, drift.y + (z - drift.y) * ease);
    this.uniforms.uScale.value = this.pixelScale;
    if (!reduceMotion()) this.uniforms.uTime.value += dt;
  }
}

function reduceMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
