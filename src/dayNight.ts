import * as THREE from 'three';
import type { MapData, MapRoad } from './data';
import { PALETTE } from './palette';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';
import { sunDirection, sunPosition } from './sun';
import type { Terrain } from './terrain';

/** How dark it is, 0 in daylight to 1 at full night, for shaders that light up after dark. */
export const NIGHT_UNIFORM = { value: 0 };

/** Sky and fog colours as the sun goes down: [sun altitude in degrees, sky, fog]. */
const SKY_STOPS: [number, string, string][] = [
  [-14, '#0c1530', '#141d38'],
  [-7, '#26305c', '#2c3560'],
  [-2, '#7a6f9c', '#8e7f9e'],
  [3, '#f0b88f', '#eecdb2'],
  [12, PALETTE.sky, PALETTE.fog],
];

/**
 * Lights the town for the real time in Pullman: the sun moves across the sky,
 * evenings turn golden, and at night windows glow and street lights come on.
 */
export class DayNight {
  /** Set to preview another time of day; null follows the real time. */
  override: Date | null = null;
  /** 0 in daylight, 1 at full night. */
  night = 0;
  /** Points at the sun (or, at night, where the light comes from), for shadows. */
  readonly sunDirection = new THREE.Vector3(-0.45, 1, 0.55).normalize();
  /** The sun's height above the horizon, in degrees. */
  altitude = 45;
  /** Cloud cover from the weather: 0 clear to 1 overcast (greys the sky, softens the sun). */
  cloudiness = 0;
  /** Fog or mist from the weather: 0 clear to 1 thick (brings the haze in close). */
  haze = 0;
  private readonly moon = new THREE.DirectionalLight('#9fb4ff', 0);
  private readonly sky = new THREE.Color();
  private readonly fog = new THREE.Color();
  private readonly nightUniform = NIGHT_UNIFORM;
  /** The painted sky (decision 0010): golden haze at the horizon, deepening to blue overhead. */
  private readonly skyDome = paintedSky();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly hemisphere: THREE.HemisphereLight,
    private readonly sun: THREE.DirectionalLight,
    private readonly streetLights: THREE.Points,
  ) {
    this.moon.position.set(0.5, 1, 0.3).multiplyScalar(1000);
    scene.add(this.moon);
    scene.add(this.skyDome);
    (streetLights.material as THREE.ShaderMaterial).uniforms.uNight = this.nightUniform;
  }

  /** Adds glowing windows to the buildings' material; they light up as night falls. */
  addWindows(material: THREE.MeshLambertMaterial): void {
    const night = this.nightUniform;
    patchShader(material, 'windows', (shader) => {
      shader.uniforms.uNight = night;
      shader.uniforms.uSnow = SNOW_UNIFORM;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float windowless;\nvarying vec3 vWorldPos;\nvarying float vWindowless;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWindowless = windowless;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vWorldPos;
varying float vWindowless;
uniform float uNight;
uniform float uSnow;
float windowHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (uSnow > 0.0) {
  // Snow settles on roofs.
  vec3 faceNormal = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  if (abs(faceNormal.y) > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), uSnow);
}
// Tanks and smokestacks (marked windowless in their landmark models) get no lit windows.
if (uNight > 0.01 && vWindowless < 0.5) {
  vec3 wallNormal = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  if (abs(wallNormal.y) < 0.3) {
    // A grid of windows on every wall: one every 2.8 m across, one floor every 3.3 m up.
    vec2 wall = vec2(abs(wallNormal.x) > abs(wallNormal.z) ? vWorldPos.z : vWorldPos.x, vWorldPos.y);
    vec2 size = vec2(2.8, 3.3);
    vec2 inCell = fract(wall / size);
    vec3 cell = vec3(floor(wall / size), floor(dot(vWorldPos.xz, wallNormal.xz)));
    float pane = step(0.3, inCell.x) * step(inCell.x, 0.7) * step(0.38, inCell.y) * step(inCell.y, 0.78);
    float roll = windowHash(cell);
    float lit = step(0.52, roll);
    vec3 warm = mix(vec3(1.0, 0.78, 0.45), vec3(0.75, 0.85, 1.0), step(0.93, roll));
    totalEmissiveRadiance += pane * lit * uNight * warm * 0.9;
  }
}`);
    });
  }

  update(): void {
    const when = this.override ?? new Date();
    const { altitude, azimuth } = sunPosition(when);
    // Night comes on between sunset and the end of dusk.
    this.night = THREE.MathUtils.smoothstep(-altitude, -2, 8);
    this.nightUniform.value = this.night;
    this.streetLights.visible = this.night > 0.02;

    skyAt(altitude, this.sky, this.fog);
    // Clouds and fog turn the sky a soft grey of about the same brightness.
    const grey = Math.max(this.cloudiness * 0.75, this.haze * 0.9);
    greyed(this.sky, grey, 0.9);
    greyed(this.fog, Math.max(grey, this.haze), 0.95);
    (this.scene.background as THREE.Color).copy(this.haze > 0.3 ? this.fog : this.sky);
    const dome = (this.skyDome.material as THREE.ShaderMaterial).uniforms;
    (dome.uTop.value as THREE.Color).copy(this.haze > 0.3 ? this.fog : this.sky);
    (dome.uHorizon.value as THREE.Color).copy(this.fog);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(this.fog);
    fog.near = THREE.MathUtils.lerp(1500, 80, this.haze);
    fog.far = THREE.MathUtils.lerp(8500, 750, this.haze);

    const day = 1 - this.night;
    const dir = sunDirection(Math.max(altitude, 4), azimuth);
    this.altitude = altitude;
    this.sunDirection.set(dir.x, dir.y, dir.z);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDirection, 1500);
    // Low sun is warmer and weaker. Even at noon it is a storybook gold (decision 0010).
    const low = THREE.MathUtils.smoothstep(altitude, 0, 25);
    this.sun.color.set('#ffa865').lerp(new THREE.Color('#ffe3b3'), low);
    // Under cloud the sun is mostly hidden and the light comes evenly from the whole sky.
    const clouded = Math.max(this.cloudiness, this.haze);
    this.sun.intensity = 2.8 * day * (0.5 + 0.5 * low) * (1 - 0.8 * clouded);
    // Overall a little dimmer and cooler than a sunny day.
    this.hemisphere.intensity = THREE.MathUtils.lerp(1.4, 0.7, this.night) * (1 + 0.08 * clouded * day);
    // A cool blue sky fills the shade and the warm ground bounces back up, so shadows read as painted blue, not grey.
    this.hemisphere.color.set('#c4d6ff').lerp(new THREE.Color('#7d93d6'), this.night);
    this.hemisphere.groundColor.set('#a08f5e').lerp(new THREE.Color('#2a3448'), this.night);
    this.hemisphere.color.lerp(new THREE.Color('#dfe6ee'), clouded * day * 0.6);
    this.moon.intensity = 0.55 * this.night;
  }

  /** The time the sky is showing. */
  get time(): Date {
    return this.override ?? new Date();
  }
}

/** Moves a colour toward grey of the same brightness, a little darker. */
function greyed(colour: THREE.Color, amount: number, darken: number): void {
  if (amount <= 0) return;
  const lum = colour.r * 0.299 + colour.g * 0.587 + colour.b * 0.114;
  colour.lerp(new THREE.Color(lum * darken * 0.97, lum * darken, lum * darken * 1.04), amount);
}

function skyAt(altitude: number, sky: THREE.Color, fog: THREE.Color): void {
  const stops = SKY_STOPS;
  if (altitude <= stops[0][0]) { sky.set(stops[0][1]); fog.set(stops[0][2]); return; }
  for (let i = 1; i < stops.length; i++) {
    const [a1, s1, f1] = stops[i];
    if (altitude <= a1) {
      const [a0, s0, f0] = stops[i - 1];
      const t = (altitude - a0) / (a1 - a0);
      sky.set(s0).lerp(new THREE.Color(s1), t);
      fog.set(f0).lerp(new THREE.Color(f1), t);
      return;
    }
  }
  sky.set(stops[stops.length - 1][1]);
  fog.set(stops[stops.length - 1][2]);
}

/** Streets with lamp posts of their own (downtown Main): where their globes glow, in place of the usual lights. */
export interface OwnLamps {
  /** Whether this street's own lamps stand at this x, so the usual light isn't wanted there. */
  covers(road: MapRoad, x: number): boolean;
  glows: readonly { x: number; y: number; z: number }[];
  /** How wide each glow is up close (metres). */
  size: number;
}

/** Street lights along the town's streets: glowing points that show at night. */
export function buildStreetLights(map: MapData, terrain: Terrain, own?: OwnLamps): THREE.Points {
  const positions: number[] = [];
  const sizes: number[] = [];
  const spacing = { major: 38, minor: 60 } as const;
  for (const road of map.roads) {
    if (road.k !== 'major' && road.k !== 'minor') continue;
    const every = spacing[road.k];
    const side = road.w / 2 + 1.5;
    let carry = every / 2, flip = 1;
    const p = road.p;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3];
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 0.01) continue;
      const nx = -(bz - az) / length, nz = (bx - ax) / length;
      for (let s = carry; s < length; s += every) {
        const t = s / length;
        // Alternate sides of the street, like real lamp posts.
        const x = ax + (bx - ax) * t + nx * side * flip, z = az + (bz - az) * t + nz * side * flip;
        flip = -flip;
        if (own?.covers(road, x)) continue;
        positions.push(x, terrain.heightAt(x, z) + 7, z);
        sizes.push(9);
      }
      carry = (carry - length) % every;
      if (carry < 0) carry += every;
    }
  }
  for (const glow of own?.glows ?? []) {
    positions.push(glow.x, glow.y, glow.z);
    sizes.push(own!.size);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
  const material = new THREE.ShaderMaterial({
    // uScale is half the drawing height in device pixels; main.ts keeps it up to date.
    uniforms: { uNight: { value: 0 }, uScale: { value: innerHeight / 2 } },
    vertexShader: `
      uniform float uScale;
      attribute float size;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        // About 'size' metres across up close (9 for most), but never smaller than a few pixels far away.
        gl_PointSize = max(3.0, size * projectionMatrix[1][1] * uScale / -mv.z);
      }`,
    fragmentShader: `
      uniform float uNight;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float glow = smoothstep(1.0, 0.0, d);
        float core = smoothstep(0.35, 0.1, d);
        gl_FragColor = vec4(vec3(1.0, 0.82, 0.55) * (glow * 0.55 + core), (glow * 0.7 + core) * uNight);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'street-lights';
  points.frustumCulled = false;
  points.visible = false;
  return points;
}

/**
 * A sky dome that always surrounds the camera: the haze colour at the horizon,
 * blending up into the sky colour, like a painted backdrop. Drawn first, behind everything.
 */
function paintedSky(): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    uniforms: { uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() } },
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      varying vec3 vDirection;
      void main() {
        float up = clamp(normalize(vDirection).y, 0.0, 1.0);
        gl_FragColor = vec4(mix(uHorizon, uTop, smoothstep(0.0, 0.45, pow(up, 0.7))), 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
  });
  // Inside the camera's far limit (12 km), and moved with the camera so it never gets nearer.
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10000, 32, 16), material);
  dome.name = 'painted-sky';
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  dome.onBeforeRender = (_renderer, _scene, camera) => {
    dome.position.copy(camera.position);
    dome.updateMatrixWorld();
  };
  return dome;
}
