import type { Pull } from './loadStack';

/**
 * The line of cars that builds up behind you when you drive a tractor down a road (the harvest
 * errand). Every driver has only so much patience: when it runs out they honk, and you lose a
 * smile. Pull over onto the shoulder and they all go by. These are the rules; `queueCars.ts` draws it.
 *
 * Distances are along the errand's line (metres), or across it (+ to the right).
 */

/** The smiles you set off with: one gone for each honk. */
export const SMILES = 10;
/** The first car catches up after this long, then another this often (seconds), until this many are waiting. */
const FIRST_AFTER = 3;
const NEXT_AFTER = 7;
export const MOST_WAITING = 5;
/** It comes up from this far behind, no faster than this (m/s). */
const COMES_FROM = 75;
const FASTEST = 17;
/** The first keeps this far behind the tractor's middle, and each of the rest this far behind the next. */
const BEHIND_TRACTOR = 10;
const BEHIND_CAR = 7;
/** A driver waits this long before honking (seconds, give or take), then this long between honks... */
const PATIENCE = 20;
const PATIENCE_VARIES = 6;
const THEN = 11;
/** ...and this many times shorter while you're hardly moving (m/s). */
const CRAWL = 3;
const CRAWL_COUNTS = 1.6;
/** Near enough to its place to feel stuck (metres). */
const STUCK_WITHIN = 8;
/** You've pulled over when you're this far from the middle of the road, either side. */
export const PULLED_OVER = 4.8;
/** They go by one at a time, this far apart (seconds), down the middle at this speed, and drive on out of sight. */
const GO_EVERY = 0.8;
const PASS_SPEED = 14;
const PASS_SPEEDS_UP = 7;
export const LANE = 2.6;
const PASSING_LANE = -0.6;
const GONE_AFTER = 110;
/** Pull back out, and those still further behind than this stop going by (metres). */
const COMMITTED = 9;

export interface WaitingCar {
  id: number;
  /** Where it is along the line and across it. */
  at: number;
  across: number;
  speed: number;
  braking: boolean;
  /** Seconds before it honks. */
  patience: number;
  passing: boolean;
}

/** Where the tractor is on the line. */
export interface OnTheWay { progress: number; across: number; speed: number; length: number }

export class Queue {
  left = SMILES;
  cars: WaitingCar[] = [];
  /** How many have gone by so far. */
  waved = 0;
  /** The car that honked last. */
  honked: WaitingCar | null = null;
  private nextIn = FIRST_AFTER;
  private goIn = 0;
  private made = 0;

  /** @param random picks how patient each driver is */
  constructor(private readonly random: () => number) {}

  get waiting(): WaitingCar[] {
    return this.cars.filter((c) => !c.passing);
  }

  /** How near the next honk is: 0 all calm, 1 now. */
  get wobble(): number {
    return this.left === 0 ? 0 : Math.max(0, ...this.waiting.map((c) => 1 - c.patience / PATIENCE));
  }

  /** Moves everyone on `dt` seconds; says whether somebody honked and cost you a smile. */
  update(dt: number, _pull: Pull, you: OnTheWay): boolean {
    if (dt <= 0) return false;
    this.nextIn -= dt;
    // Nobody new turns up for the last stretch: they'd have no time to wait.
    if (this.nextIn <= 0 && this.waiting.length < MOST_WAITING && you.length - you.progress > COMES_FROM) {
      this.nextIn = NEXT_AFTER;
      const last = Math.min(you.progress, ...this.waiting.map((c) => c.at));
      this.cars.push({ id: this.made++, at: last - COMES_FROM, across: LANE, speed: FASTEST, braking: false, passing: false, patience: PATIENCE + (this.random() - 0.5) * 2 * PATIENCE_VARIES });
    }
    this.letBy(dt, you);
    let honked = false;
    let place = you.progress - BEHIND_TRACTOR;
    for (const car of this.cars) {
      const was = car.speed;
      if (car.passing) {
        car.speed = Math.min(PASS_SPEED, car.speed + PASS_SPEEDS_UP * dt);
        // Out into the middle to go by, and back in once well past.
        const lane = car.at > you.progress + 14 ? LANE : PASSING_LANE;
        car.across += (lane - car.across) * (1 - Math.exp(-2.2 * dt));
      } else {
        const gap = place - car.at;
        // It never closes up faster than it could stop.
        const goal = Math.max(0, Math.min(FASTEST, Math.max(0, you.speed) * (gap > -2 ? 1 : 0.6) + gap * 0.9));
        car.speed += (goal - car.speed) * (1 - Math.exp(-4 * dt));
        car.across += (LANE - car.across) * (1 - Math.exp(-2.2 * dt));
        place = Math.min(place, car.at) - BEHIND_CAR;
        if (gap < STUCK_WITHIN) car.patience -= dt * (Math.abs(you.speed) < CRAWL ? CRAWL_COUNTS : 1);
        if (car.patience <= 0) {
          car.patience = THEN;
          this.honked = car;
          if (this.left > 0 && !honked) { this.left--; honked = true; }
        }
      }
      car.at += car.speed * dt;
      car.braking = car.speed < was - 0.5 * dt && car.speed < FASTEST - 1;
    }
    this.cars = this.cars.filter((c) => c.at < Math.min(you.length, you.progress + GONE_AFTER));
    return honked;
  }

  private letBy(dt: number, you: OnTheWay): void {
    this.goIn -= dt;
    if (Math.abs(you.across) < PULLED_OVER) {
      // Back on the road: whoever hasn't drawn level waits again.
      for (const car of this.cars) {
        if (car.passing && car.at < you.progress - COMMITTED) { car.passing = false; this.waved--; }
      }
      this.cars.sort((a, b) => b.at - a.at);
      return;
    }
    const next = this.waiting[0];
    if (!next || this.goIn > 0 || you.progress - next.at > BEHIND_TRACTOR + STUCK_WITHIN) return;
    next.passing = true;
    this.waved++;
    this.goIn = GO_EVERY;
  }
}
