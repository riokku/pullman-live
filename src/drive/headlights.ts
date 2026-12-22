import * as THREE from 'three';
import { LAMP_GLOW_PARS } from '../lampGlow';

/**
 * The car's lights. After dark its headlights throw a real beam down the road
 * in front (lighting the road, houses, trees and traffic), and the lamps glow:
 * white at the front, red at the back. The red ones brighten when you brake,
 * by day too; white reversing lamps come on when you back up; and amber turn
 * signals at each corner blink as you steer round a corner. 1 unit = 1 m.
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

/** The turn signals blink when you steer at least this far (0 to 1)... */
const SIGNAL_FROM = 0.3;
/** ...slower than this (m/s, about 40 mph: not for a fast swerve)... */
const SIGNALS_BELOW = 18;
/** ...and keep blinking this long (seconds) after you straighten up. */
const SIGNAL_HOLD = 0.7;
/** They blink this many times a second, lit for this share of each blink. */
const BLINKS = 1.6;
const LIT_SHARE = 0.55;

/** Which turn signal is going (-1 left, 1 right, 0 neither) and how long it keeps going after you straighten up (seconds). */
export interface TurnSignal { side: -1 | 0 | 1; hold: number }
export const NO_SIGNAL: TurnSignal = { side: 0, hold: 0 };

/**
 * The turn signal after `dt` seconds: on the side you're steering (`steer` -1 left to 1 right)
 * while turning at an everyday speed, not in a drift, and on for a moment after you straighten up.
 */
export function nextSignal(signal: TurnSignal, steer: number, speed: number, drifting: boolean, dt: number): TurnSignal {
  const turning = Math.abs(steer) >= SIGNAL_FROM && Math.abs(speed) > 0.5 && Math.abs(speed) < SIGNALS_BELOW && !drifting;
  if (turning) return { side: steer > 0 ? 1 : -1, hold: SIGNAL_HOLD };
  const hold = signal.hold - dt;
  return hold > 0 && !drifting ? { side: signal.side, hold } : NO_SIGNAL;
}

/** Whether a blinking signal is lit at `clock` seconds. */
export function blinkLit(clock: number): boolean {
  return (clock * BLINKS) % 1 < LIT_SHARE;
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
/** On a car without modelled lamps, they sit this high and this far apart. */
const LAMP_HEIGHT = 0.75;
const LAMP_APART = 1.3;
/** Each glow sits this far out from its lamp's face, so the body never hides it. */
const PROUD = 0.04;
/** The reversing lamps sit this share of the way in from the tail lamps towards the middle... */
const REVERSE_IN = 0.45;
/** ...and the turn signals this far further out than the head and tail lamps (metres), a little lower. */
const SIGNAL_OUT = 0.16;
const SIGNAL_DOWN = 0.05;

/** What each glow on the car is: a tail lamp, a headlamp, a reversing lamp, or the left or right turn signal. */
const TAIL = 0, HEAD = 1, REVERSE = 2, LEFT_SIGNAL = 3, RIGHT_SIGNAL = 4;

/** A spot on the car, in its own frame: x across, y up from the ground, z forwards (metres). */
export type CarSpot = [number, number, number];

/** Where a car's lamps are: two at the front, two at the back. */
export interface LampSpots { front: CarSpot[]; back: CarSpot[] }

/** Lamps for a car with no modelled ones (the stand-in shapes): at its nose and tail, `front` and `back` metres from the middle. */
export function standInLamps(front: number, back: number): LampSpots {
  const half = LAMP_APART / 2;
  return {
    front: [[half, LAMP_HEIGHT, front], [-half, LAMP_HEIGHT, front]],
    back: [[half, LAMP_HEIGHT, -back], [-half, LAMP_HEIGHT, -back]],
  };
}

/**
 * Finds a car model's own lamps from the corners of its lamp parts (front lamps and
 * tail lamps), so the glow sits on them: one glow in the middle of each side's lamp, just out from its face.
 */
export class LampFinder {
  private readonly boxes = new Map<string, number[]>();

  /** Notes one corner of a lamp part, at the `end` of the car. */
  add(end: 'front' | 'back', x: number, y: number, z: number): void {
    const key = `${end}${x >= 0 ? '+' : '-'}`;
    const b = this.boxes.get(key);
    if (!b) { this.boxes.set(key, [x, y, z, x, y, z]); return; }
    b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.min(b[2], z);
    b[3] = Math.max(b[3], x); b[4] = Math.max(b[4], y); b[5] = Math.max(b[5], z);
  }

  /** The lamps, or null unless the model has a pair at each end. */
  spots(): LampSpots | null {
    const at = (end: 'front' | 'back', side: '+' | '-'): CarSpot | null => {
      const b = this.boxes.get(end + side);
      if (!b) return null;
      return [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, end === 'front' ? b[5] + PROUD : b[2] - PROUD];
    };
    const spots = [at('front', '+'), at('front', '-'), at('back', '+'), at('back', '-')];
    if (spots.some((s) => !s)) return null;
    const [fl, fr, bl, br] = spots as CarSpot[];
    return { front: [fl, fr], back: [bl, br] };
  }
}

export class Headlights {
  /** The beam: add it to the scene once and leave it (switching lights in and out makes every material rebuild). */
  readonly beam: THREE.SpotLight;
  /** The glowing lamps on the car. */
  readonly lamps: THREE.Points;
  /** Headlamps and tail lamps (left, then right), the two reversing lamps, then the turn signals: front left, back left, front right, back right. */
  private readonly positions = new Float32Array(10 * 3);
  private readonly spot = new THREE.Vector3();
  private readonly glow = { front: { value: 0 }, back: { value: 0 }, reverse: { value: 0 }, left: { value: 0 }, right: { value: 0 } };
  /** Half the drawing height in device pixels, so the lamps stay the right size on sharp screens. */
  readonly scale = { value: innerHeight / 2 };

  constructor() {
    this.beam = new THREE.SpotLight('#fff1d6', 0, REACH, SPREAD, SOFT_EDGES, FADE);
    this.beam.name = 'headlight-beam';
    this.beam.castShadow = false;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('kind', new THREE.BufferAttribute(new Float32Array([
      HEAD, HEAD, TAIL, TAIL, REVERSE, REVERSE, LEFT_SIGNAL, LEFT_SIGNAL, RIGHT_SIGNAL, RIGHT_SIGNAL,
    ]), 1));
    const material = new THREE.ShaderMaterial({
      uniforms: { uFront: this.glow.front, uBack: this.glow.back, uReverse: this.glow.reverse, uLeft: this.glow.left, uRight: this.glow.right, uScale: this.scale },
      vertexShader: `
        uniform float uScale;
        uniform float uFront;
        uniform float uBack;
        uniform float uReverse;
        uniform float uLeft;
        uniform float uRight;
        attribute float kind;
        varying vec3 vColour;
        varying float vGlow;
        ${LAMP_GLOW_PARS}
        void main() {
          // Tail lamps red, headlamps warm white, reversing lamps cool white, turn signals amber.
          float size = 1.0;
          if (kind < 0.5) { vColour = vec3(1.0, 0.12, 0.08); vGlow = uBack; }
          else if (kind < 1.5) { vColour = vec3(1.0, 0.95, 0.8); vGlow = uFront; }
          else if (kind < 2.5) { vColour = vec3(0.95, 0.97, 1.0); vGlow = uReverse; size = 0.7; }
          else { vColour = vec3(1.0, 0.62, 0.08); vGlow = kind < 3.5 ? uLeft : uRight; size = 0.75; }
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float width = size * (0.6 + 0.6 * vGlow);
          gl_Position = glowPlace(mv, width);
          gl_PointSize = vGlow <= 0.0 ? 0.0 : max(2.0, width * projectionMatrix[1][1] * uScale / -mv.z);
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
   * Puts the lights on the car: the glows on its `lamps`, moving with its body (`car`, placed
   * this frame), so they dip, lean and tilt with it. The beam shines from its middle at
   * (x, y, z) on the ground, facing `heading`, from its nose `front` metres ahead.
   * `night` is 0 by day and 1 at full night; `ground` gives the land's height for aiming the beam.
   * `reversing` lights the reversing lamps; `signal` is the turn signal going, lit when `lit` (it blinks).
   */
  update(car: THREE.Object3D, lamps: LampSpots, x: number, y: number, z: number, heading: number, front: number, night: number, braking: boolean, ground: (x: number, z: number) => number, reversing = false, signal: TurnSignal = NO_SIGNAL, lit = false): void {
    const on = headlightStrength(night);
    const fx = Math.sin(heading), fz = Math.cos(heading);
    car.updateMatrixWorld();
    lampSpots(lamps).forEach((lamp, i) => {
      this.spot.set(lamp[0], lamp[1], lamp[2]).applyMatrix4(car.matrixWorld).toArray(this.positions, i * 3);
    });
    this.lamps.geometry.getAttribute('position').needsUpdate = true;
    this.glow.front.value = on;
    this.glow.back.value = tailGlow(on, braking);
    this.glow.reverse.value = reversing ? 1 : 0;
    this.glow.left.value = signal.side === -1 && lit ? 1 : 0;
    this.glow.right.value = signal.side === 1 && lit ? 1 : 0;
    this.beam.intensity = BRIGHTNESS * on;
    this.beam.position.set(x + fx * (front + BEAM_OUT), y + BEAM_HEIGHT, z + fz * (front + BEAM_OUT));
    const ax = x + fx * (front + AIM_AHEAD), az = z + fz * (front + AIM_AHEAD);
    this.beam.target.position.set(ax, ground(ax, az), az);
    this.beam.target.updateMatrixWorld();
  }

  /** Lights off (when you stop driving). The beam stays in the scene, dark. */
  off(): void {
    this.beam.intensity = 0;
    this.glow.front.value = this.glow.back.value = this.glow.reverse.value = this.glow.left.value = this.glow.right.value = 0;
  }
}

/**
 * Every glow's spot on the car, in the order the lamps are drawn: headlamps and tail lamps (left
 * side, +x, first), then the reversing lamps just in from the tail lamps, then the turn signals
 * just outside the head and tail lamps: front left, back left, front right, back right.
 */
export function lampSpots(lamps: LampSpots): CarSpot[] {
  const [fl, fr] = lamps.front, [bl, br] = lamps.back;
  const inward = (l: CarSpot): CarSpot => [l[0] * (1 - REVERSE_IN), l[1], l[2]];
  const outward = (l: CarSpot): CarSpot => [l[0] + Math.sign(l[0] || 1) * SIGNAL_OUT, l[1] - SIGNAL_DOWN, l[2]];
  return [fl, fr, bl, br, inward(bl), inward(br), outward(fl), outward(bl), outward(fr), outward(br)];
}
