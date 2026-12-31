import { pushOutOfCircle, type Circle, type Push } from './obstacles';

/** You, out of the car. */
export interface Walker {
  x: number;
  z: number;
  /** Which way you face, like the car's (0 looks along +z). */
  heading: number;
  /** m/s along `heading`; negative backs away. */
  speed: number;
  /** How high off the ground, how fast upwards, and seconds since the last landing. */
  up: number;
  vy: number;
  landed: number;
}

export interface Steps {
  /** 1 runs, -1 backs away. */
  ahead: number;
  /** 1 turns right, -1 left. */
  turn: number;
  jump: boolean;
}

/** How much room a person takes up (metres, from the middle). */
export const BODY = 0.4;
/** Close enough to the car's middle to get in (metres). */
export const REACHES_CAR = 5;
/** Slow enough to get out (m/s, about 3 mph). */
export const STOPPED = 1.5;

/** Turning on the spot, and at a run (radians a second). */
const TURN = 3.4, RUN_TURN = 2.6;
const BACK_AWAY = 0.3;
const JUMP = 7.4, GRAVITY = 22;

/** One step on foot: you run at `run` m/s, turning as you go, and jump. */
export function walk(w: Walker, { ahead, turn, jump }: Steps, dt: number, run: number): Walker {
  const wanted = run * (ahead < 0 ? ahead * BACK_AWAY : ahead);
  // Off the ground there's nothing to push against.
  const grip = 1 - Math.exp(-dt * (w.up > 0 ? 1.5 : 11));
  const speed = w.speed + (wanted - w.speed) * grip;
  const pace = Math.min(1, Math.abs(speed) / run);
  const heading = w.heading - turn * (TURN + (RUN_TURN - TURN) * pace) * dt;
  let { up, vy, landed } = w;
  if (up <= 0 && jump) vy = JUMP;
  if (up > 0 || vy > 0) {
    vy -= GRAVITY * dt;
    up = Math.max(0, up + vy * dt);
    if (up === 0) { vy = 0; landed = 0; }
  } else landed += dt;
  return { x: w.x + Math.sin(heading) * speed * dt, z: w.z + Math.cos(heading) * speed * dt, heading, speed, up, vy, landed };
}

/** Where you stand when you get out: beside the driver's door if there's room, else the other side, else behind; null when hemmed in all round. */
export function besideCar(car: { x: number; z: number; heading: number }, half: { width: number; length: number }, blocked: (x: number, z: number) => boolean): Walker | null {
  const { heading } = car, sin = Math.sin(heading), cos = Math.cos(heading), out = half.width + BODY + 0.35, back = half.length + BODY + 0.35;
  // (The car's left is along (cos, -sin).)
  for (const [left, ahead] of [[out, 0.3], [-out, 0.3], [0, -back], [0, back]]) {
    const x = car.x + cos * left + sin * ahead, z = car.z - sin * left + cos * ahead;
    if (!blocked(x, z)) return { x, z, heading, speed: 0, up: 0, vy: 0, landed: 1 };
  }
  return null;
}

/** Keeps you out of walls, posts, trees and cars. `solid` says how to step back out of whatever's at a spot. */
export function keepOut(w: Walker, circles: readonly Circle[], solid: (x: number, z: number) => Push | null): Walker {
  let { x, z } = w;
  // (Twice, for corners.)
  for (let pass = 0; pass < 2; pass++) {
    for (const c of circles) {
      const push = pushOutOfCircle(x, z, BODY, c);
      if (push) { x += push.dx; z += push.dz; }
    }
    const push = solid(x, z);
    if (push) { x += push.dx; z += push.dz; }
  }
  return x === w.x && z === w.z ? w : { ...w, x, z };
}
