import * as THREE from 'three';
import type { DayNight } from './dayNight';
import { FROST, frostFor } from './frost';
import { seededRandom } from './random';
import { fetchWeather, type Weather } from './weather';
import { WATER_LIGHT } from './waterLight';

/** What the map shows: the real weather, or a preview picked in the time panel. */
export type WeatherChoice = 'live' | 'clear' | 'cloudy' | 'rain' | 'snow' | 'fog' | 'frost';

export const WEATHER_CHOICES: { choice: WeatherChoice; label: string }[] = [
  { choice: 'live', label: 'Real' },
  { choice: 'clear', label: 'Clear' },
  { choice: 'cloudy', label: 'Cloudy' },
  { choice: 'rain', label: 'Rain' },
  { choice: 'snow', label: 'Snow' },
  { choice: 'fog', label: 'Fog' },
  { choice: 'frost', label: 'Frost' },
];

type Look = Pick<Weather, 'cloudCover' | 'precipitation' | 'intensity' | 'fog' | 'windKmh' | 'windFromDeg' | 'temperatureC'>;

/** The previews blow from the south-west, Pullman's usual wind. */
const PREVIEWS: Record<Exclude<WeatherChoice, 'live'>, Look> = {
  clear: { cloudCover: 0, precipitation: null, intensity: 0, fog: 0, windKmh: 8, windFromDeg: 225, temperatureC: 15 },
  cloudy: { cloudCover: 1, precipitation: null, intensity: 0, fog: 0, windKmh: 16, windFromDeg: 225, temperatureC: 10 },
  rain: { cloudCover: 1, precipitation: 'rain', intensity: 0.65, fog: 0.15, windKmh: 24, windFromDeg: 225, temperatureC: 8 },
  snow: { cloudCover: 0.9, precipitation: 'snow', intensity: 0.65, fog: 0.25, windKmh: 12, windFromDeg: 225, temperatureC: -3 },
  fog: { cloudCover: 0.6, precipitation: null, intensity: 0, fog: 0.85, windKmh: 2, windFromDeg: 225, temperatureC: 5 },
  frost: { cloudCover: 0.1, precipitation: null, intensity: 0, fog: 0.08, windKmh: 2, windFromDeg: 225, temperatureC: -7 },
};

/** How often to ask for new weather. The station reports about once an hour. */
const REFRESH_MS = 10 * 60 * 1000;

/**
 * The weather on the map: grey skies, fog, and rain or snow falling around
 * where you're looking. Follows Pullman's real weather unless a preview is picked.
 */
export class WeatherEffects {
  readonly points: THREE.Points;
  /** the latest real weather (null until it arrives, or if it can't be reached) */
  live: Weather | null = null;
  choice: WeatherChoice = 'live';
  /** called when new real weather arrives */
  onChange: (() => void) | null = null;
  private readonly uniforms = {
    uCentre: { value: new THREE.Vector3() },
    uBox: { value: new THREE.Vector3(300, 200, 300) },
    uTime: { value: 0 },
    uFall: { value: 8 },
    uSnow: { value: 0 },
    uAmount: { value: 0 },
    uScale: { value: innerHeight / 2 },
    uNight: { value: 0 },
  };

  constructor(private readonly dayNight: DayNight, count: number) {
    const rand = seededRandom(31);
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions.set([rand(), rand(), rand()], i * 3);
      seeds[i] = rand();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `
        uniform vec3 uCentre;
        uniform vec3 uBox;
        uniform float uTime;
        uniform float uFall;
        uniform float uSnow;
        uniform float uAmount;
        uniform float uScale;
        attribute float aSeed;
        void main() {
          vec3 p = position * uBox;
          // Fall, each at its own speed, and start again at the top.
          p.y = mod(p.y - uTime * uFall * (0.75 + 0.5 * aSeed), uBox.y);
          // Snow drifts and sways; rain comes nearly straight down.
          p.x += uTime * mix(0.6, 1.4, uSnow) + uSnow * sin(uTime * 1.1 + aSeed * 40.0) * 1.6;
          p.z += uTime * mix(0.3, 0.8, uSnow) + uSnow * cos(uTime * 0.9 + aSeed * 30.0) * 1.6;
          // Keep the box around the middle of the view.
          p.xz = mod(p.xz - uCentre.xz + uBox.xz * 0.5, uBox.xz) + uCentre.xz - uBox.xz * 0.5;
          p.y += uCentre.y - 30.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float size = mix(2.6, 0.7, uSnow);
          gl_PointSize = aSeed < uAmount ? clamp(size * projectionMatrix[1][1] * uScale / -mv.z, 1.5, 48.0) : 0.0;
        }`,
      fragmentShader: `
        uniform float uSnow;
        uniform float uNight;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float flake = smoothstep(0.5, 0.15, length(c));
          float streak = smoothstep(0.07, 0.0, abs(c.x)) * (1.0 - abs(c.y) * 2.0);
          float alpha = mix(streak * 0.85, flake * 0.9, uSnow);
          vec3 colour = mix(vec3(0.86, 0.9, 0.96), vec3(1.0), uSnow) * (1.0 - 0.55 * uNight);
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(colour, alpha);
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.name = 'weather';
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.raycast = () => {};
  }

  /** Asks for the real weather now and every ten minutes while the map is open. */
  start(): void {
    const load = () => {
      if (document.hidden) return;
      fetchWeather()
        .then((weather) => { this.live = weather; this.onChange?.(); })
        .catch(() => { /* no weather this time: the map stays as it was */ });
    };
    load();
    setInterval(load, REFRESH_MS);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && (!this.live || Date.now() - this.live.observed.getTime() > REFRESH_MS * 6)) load();
    });
  }

  /** The weather being shown: the real one, or the preview. */
  get look(): Look {
    if (this.choice !== 'live') return PREVIEWS[this.choice];
    return this.live ?? PREVIEWS.clear;
  }

  /** Half the drawing height in device pixels, so flakes and drops stay the right size. */
  set pixelScale(value: number) {
    this.uniforms.uScale.value = value;
  }

  update(dt: number, target: THREE.Vector3, cameraDistance: number): void {
    const look = this.look;
    // Ease into a change of weather rather than jumping.
    const ease = Math.min(1, dt * 0.8);
    const before = this.dayNight.cloudiness + this.dayNight.haze;
    this.dayNight.cloudiness += (look.cloudCover - this.dayNight.cloudiness) * ease;
    this.dayNight.haze += (look.fog - this.dayNight.haze) * ease;
    FROST.value += (frostFor(look) - FROST.value) * ease;
    if (FROST.value < 0.001) FROST.value = 0;
    if (Math.abs(this.dayNight.cloudiness + this.dayNight.haze - before) > 0.0005) this.dayNight.update();
    const u = this.uniforms;
    const wanted = look.precipitation ? look.intensity : 0;
    u.uAmount.value += (wanted - u.uAmount.value) * ease;
    if (look.precipitation) {
      u.uSnow.value = look.precipitation === 'snow' ? 1 : 0;
      u.uFall.value = look.precipitation === 'snow' ? 1.4 : 9;
    }
    WATER_LIGHT.uRain.value = u.uAmount.value * (1 - u.uSnow.value);
    this.points.visible = u.uAmount.value > 0.01 && cameraDistance < 2400;
    if (!this.points.visible) return;
    u.uTime.value += dt;
    u.uNight.value = this.dayNight.night;
    u.uCentre.value.copy(target);
    // A bigger box when zoomed out, so there's weather across the whole view.
    const side = THREE.MathUtils.clamp(cameraDistance * 1.1, 180, 900);
    u.uBox.value.set(side, Math.min(260, side * 0.6), side);
  }
}
