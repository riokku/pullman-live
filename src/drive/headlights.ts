import * as THREE from 'three';

/**
 * The car's lights. After dark its headlights throw a real beam down the road
 * in front (lighting the road, houses, trees and traffic), and the lamps glow:
 * white at the front, red at the back. The red ones brighten when you brake,
 * by day too. 1 unit = 1 m.
 */

/** Headlights come on as the evening darkens (night share 0 to 1)... */
const ON_FROM = 0.15;
/** ...and are full on by this much night. */
const FULL_AT = 0.5;

/** How bright the headlights are for how dark it is: off by day, on through dusk, full at night. */
export function headlightStrength(night: number): number {
  return THREE.MathUtils.smoothstep(night, ON_FROM, FULL_AT);
}

/** How bright the red lamps at the back are: dim with the headlights on, bright while braking, day or night. */
export function tailGlow(headlights: number, braking: boolean): number {
  return braking ? 1 : headlights * 0.6;
}

/** The beam: aimed at the road this far ahead (metres)... */
const AIM_AHEAD = 30;
/** ...this wide (radians either side of its middle)... */
const SPREAD = 0.62;
/** ...soft at the edges... */
const SOFT_EDGES = 0.65;
/** ...reaching about this far, and this bright at full night. */
const REACH = 70;
const BRIGHTNESS = 60;
/** How quickly the beam fades with distance: gentler than real, so it reaches down the road. */
const FADE = 0.8;
/** The beam shines from just in front of the nose (so it doesn't light the car's own bonnet), this high, so the pool ahead is even rather than a hot spot. */
const BEAM_HEIGHT = 1.15;
const BEAM_OUT = 0.15;
/** The lamps sit this high on the car and this far apart. */
const LAMP_HEIGHT = 0.75;
const LAMP_APART = 1.3;

export class Headlights {
  /** The beam: add it to the scene once and leave it (switching lights in and out makes every material rebuild). */
  readonly beam: THREE.SpotLight;
  /** The glowing lamps on the car. */
  readonly lamps: THREE.Points;
  private readonly positions = new Float32Array(4 * 3);
  private readonly glow = { front: { value: 0 }, back: { value: 0 } };
  /** Half the drawing height in device pixels, so the lamps stay the right size on sharp screens. */
  readonly scale = { value: innerHeight / 2 };

  constructor() {
    this.beam = new THREE.SpotLight('#fff1d6', 0, REACH, SPREAD, SOFT_EDGES, FADE);
    this.beam.name = 'headlight-beam';
    this.beam.castShadow = false;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    // Front lamps first (1), then the back (0).
    geometry.setAttribute('front', new THREE.BufferAttribute(new Float32Array([1, 1, 0, 0]), 1));
    const material = new THREE.ShaderMaterial({
      uniforms: { uFront: this.glow.front, uBack: this.glow.back, uScale: this.scale },
      vertexShader: `
        uniform float uScale;
        uniform float uFront;
        uniform float uBack;
        attribute float front;
        varying vec3 vColour;
        varying float vGlow;
        void main() {
          vColour = mix(vec3(1.0, 0.12, 0.08), vec3(1.0, 0.95, 0.8), front);
          vGlow = mix(uBack, uFront, front);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(2.0, (0.6 + 0.6 * vGlow) * projectionMatrix[1][1] * uScale / -mv.z);
        }`,
      fragmentShader: `
        varying vec3 vColour;
        varying float vGlow;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float glow = smoothstep(1.0, 0.0, d);
          float core = smoothstep(0.45, 0.1, d);
          // Painted over the car rather than added to it, so a red lamp shows red even on a yellow taxi.
          float light = clamp((glow * 0.6 + core) * vGlow, 0.0, 1.0);
          gl_FragColor = vec4(vColour * (0.8 + 0.4 * core), light);
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.lamps = new THREE.Points(geometry, material);
    this.lamps.name = 'car-lamps';
    this.lamps.frustumCulled = false;
  }

  /**
   * Puts the lights on the car: its middle at (x, y, z) on the ground, facing
   * `heading`, its nose and tail `front` and `back` metres from the middle.
   * `night` is 0 by day and 1 at full night; `ground` gives the land's height for aiming the beam.
   */
  update(x: number, y: number, z: number, heading: number, front: number, back: number, night: number, braking: boolean, ground: (x: number, z: number) => number): void {
    const on = headlightStrength(night);
    const fx = Math.sin(heading), fz = Math.cos(heading);
    // To the car's right is (-fz, fx).
    const half = LAMP_APART / 2, h = y + LAMP_HEIGHT;
    this.positions.set([
      x + fx * front - fz * half, h, z + fz * front + fx * half,
      x + fx * front + fz * half, h, z + fz * front - fx * half,
      x - fx * back - fz * half, h, z - fz * back + fx * half,
      x - fx * back + fz * half, h, z - fz * back - fx * half,
    ]);
    this.lamps.geometry.getAttribute('position').needsUpdate = true;
    this.glow.front.value = on;
    this.glow.back.value = tailGlow(on, braking);
    this.beam.intensity = BRIGHTNESS * on;
    this.beam.position.set(x + fx * (front + BEAM_OUT), y + BEAM_HEIGHT, z + fz * (front + BEAM_OUT));
    const ax = x + fx * (front + AIM_AHEAD), az = z + fz * (front + AIM_AHEAD);
    this.beam.target.position.set(ax, ground(ax, az), az);
    this.beam.target.updateMatrixWorld();
  }

  /** Lights off (when you stop driving). The beam stays in the scene, dark. */
  off(): void {
    this.beam.intensity = 0;
    this.glow.front.value = this.glow.back.value = 0;
  }
}
