import * as THREE from 'three';
import type { CarKind } from './cars';

/**
 * The car's exhaust and the rush of speed, just for show: little puffs from the tailpipe as you
 * pull away (the tractor chugs dark puffs from its stack), a fiery pop or two out of a big drift,
 * and white wind streaks rushing past when you're flat out. Positions are in the car's own space:
 * its middle at ground level, its nose towards +z and its left side towards +x.
 */

/** Puffs a second from the tailpipe pulling away hard from a standstill... */
const LAUNCH_PUFFS = 14;
/** ...thinning out by this share of top speed, as the car gets going... */
const PUFFS_UNTIL = 0.6;
/** ...and a lazy trickle while it sits ticking over. */
const IDLE_PUFFS = 1.2;
/** The tractor chugs this many times as often. */
const TRACTOR_CHUG = 1.6;

/**
 * How many puffs a second come out of the exhaust: plenty as you pull away hard (`pedal` 0 to 1),
 * fewer as the car (`speed`, m/s, up to its `topSpeed`) gets going, a trickle sitting still.
 */
export function exhaustRate(pedal: number, speed: number, topSpeed: number, tractor = false): number {
  const going = Math.min(1, Math.abs(speed) / (topSpeed * PUFFS_UNTIL));
  const pulling = Math.max(0, pedal) * LAUNCH_PUFFS * (1 - going) ** 1.5;
  const idle = Math.abs(speed) < 0.5 ? IDLE_PUFFS : 0;
  return (pulling + idle) * (tractor ? TRACTOR_CHUG : 1);
}

/** The tractor's exhaust stack: the top of the pipe on its bonnet (see `buildTractor`). */
const STACK_TOP: [number, number, number] = [0.3, 2.26, 1.2];

/**
 * Where the exhaust comes out: under the back bumper on the right (`back` metres behind the car's
 * middle), or out of the top of the tractor's stack.
 */
export function tailpipe(kind: CarKind, back: number): [x: number, y: number, z: number] {
  return kind === 'tractor' ? STACK_TOP : [-0.55, 0.32, -back + 0.1];
}

/** A drift this far sideways (radians) at this speed (m/s) or more is big enough to pop... */
const BIG_DRIFT = 0.45;
const POPS_ABOVE = 9;
/** ...once it's been held this long (seconds), and again this often while it lasts... */
const POP_AFTER = 0.6;
const POP_EVERY = 0.9;
/** ...and twice as it ends: once the car is this close to straight (radians). */
const STRAIGHT = 0.15;

/**
 * Keeps an eye on the drift and says when the exhaust pops: now and then through a big, held
 * drift, and a double pop as you straighten out of one.
 */
export class DriftPops {
  private held = 0;
  private sincePop = 0;

  /** How many pops to fire now (0, 1 or 2), for this frame's `drift` (radians) and `speed` (m/s). */
  update(drift: number, speed: number, dt: number): number {
    const sideways = Math.abs(drift);
    if (sideways >= BIG_DRIFT && Math.abs(speed) >= POPS_ABOVE) {
      this.held += dt;
      this.sincePop += dt;
      if (this.held >= POP_AFTER && this.sincePop >= POP_EVERY) {
        this.sincePop = 0;
        return 1;
      }
      return 0;
    }
    if (sideways > STRAIGHT) return 0;
    const ended = this.held >= POP_AFTER;
    this.reset();
    return ended ? 2 : 0;
  }

  reset(): void {
    this.held = 0;
    this.sincePop = POP_EVERY;
  }
}

/** Wind streaks start at this share of the car's top speed and are full by... */
const STREAKS_FROM = 0.75;
/** ...this much more of it. */
const STREAKS_OVER = 0.17;
/** How thick a streak is (metres): thick enough to see from the camera behind the car. */
const STREAK_THICK = 0.1;

/** How strong the wind streaks are (0 to 1) at `speed` (m/s, forwards only) for a car with this `topSpeed`. */
export function streakStrength(speed: number, topSpeed: number): number {
  return THREE.MathUtils.clamp((speed - topSpeed * STREAKS_FROM) / (topSpeed * STREAKS_OVER), 0, 1);
}

/** How many wind streaks there are, at most. */
export const STREAKS = 48;
/** They come from this far ahead of the car (metres) and go this far behind it (past the camera). */
const STREAK_AHEAD = 24;
const STREAK_BEHIND = -12;
/** They rush past this much faster than the car is going, so they read as a rush of wind. */
const STREAK_RUSH = 1.3;
/** A streak is this long (metres), plus this much for every m/s of speed. */
const STREAK_LENGTH = 1;
const STREAK_STRETCH = 0.12;
/** The most see-through they get (at full strength). */
const STREAK_OPACITY = 0.75;

/** Whether the device asks for less motion: then there are no wind streaks. */
function reduceMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * White wind streaks rushing past the car when it's flat out: thin lines in a ring round it,
 * from low beside the wheels to over the roof, never through the car itself. Drawn as one
 * instanced mesh that rides along with the car.
 */
export class SpeedStreaks {
  readonly mesh: THREE.InstancedMesh;
  private readonly material = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
  /** Each streak's place in the car's space (x, y, z). */
  private readonly spots = new Float32Array(STREAKS * 3);
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private seed = 7;
  private readonly calm = reduceMotion();

  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(STREAK_THICK, STREAK_THICK, 1), this.material, STREAKS);
    this.mesh.name = 'drive-wind-streaks';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    for (let i = 0; i < STREAKS; i++) this.place(i, STREAK_BEHIND + ((STREAK_AHEAD - STREAK_BEHIND) * i) / STREAKS);
  }

  /** Moves the streaks on by `dt` seconds round a car at (x, y, z) facing `heading`, going `speed` (top speed `topSpeed`). */
  update(x: number, y: number, z: number, heading: number, speed: number, topSpeed: number, dt: number): void {
    const strength = this.calm ? 0 : streakStrength(speed, topSpeed);
    this.mesh.visible = strength > 0;
    if (!this.mesh.visible) return;
    this.material.opacity = STREAK_OPACITY * strength;
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.set(0, heading, 0);
    const length = (STREAK_LENGTH + speed * STREAK_STRETCH) * (0.6 + 0.4 * strength);
    for (let i = 0; i < STREAKS; i++) {
      this.spots[i * 3 + 2] -= speed * STREAK_RUSH * dt;
      if (this.spots[i * 3 + 2] < STREAK_BEHIND) this.place(i, STREAK_AHEAD);
      this.at.fromArray(this.spots, i * 3);
      this.matrix.compose(this.at, this.turn, this.size.set(1, 1, length));
      this.mesh.setMatrixAt(i, this.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Hides them (when driving stops). */
  clear(): void {
    this.mesh.visible = false;
  }

  /** Puts streak `i` at `z` along the car, somewhere on a ring round it, clear of the body. */
  private place(i: number, z: number): void {
    // Over the roof and down each side to the ground, never underneath.
    const angle = -0.35 + this.random() * (Math.PI + 0.7);
    const out = 1.8 + this.random() * 2.8;
    this.spots[i * 3] = Math.cos(angle) * out;
    this.spots[i * 3 + 1] = Math.max(0.6, 1.2 + Math.sin(angle) * out * 0.8);
    this.spots[i * 3 + 2] = z + this.random() * 2;
  }

  /** A repeatable spread of numbers from 0 to 1, so the streaks don't need true randomness. */
  private random(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
}
