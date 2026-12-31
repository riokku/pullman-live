/**
 * The cars you can pick for drive mode, as data: how each one drives, how
 * big it is and how hard it smashes. Chris chose four that each drive
 * differently (a "Palouse mix"); their models are built in code
 * (`carModels.ts`). 1 unit = 1 m, time in seconds.
 */

/** The four cars you can pick, and the bus, which you only drive on its route (see `busRun.ts`). */
export type CarKind = 'taxi' | 'hatchback' | 'pickup' | 'tractor' | 'bus';

/** How a car drives. */
export interface Handling {
  /** top speed on the road (m/s) */
  topSpeed: number;
  /** top speed off the road: most cars bog down on grass */
  offRoadTopSpeed: number;
  /** how quickly it gets up to speed (m/s per second, from a standstill) */
  acceleration: number;
  /** full-lock turn rate at low speed (radians per second) */
  turnRate: number;
  /**
   * The most sideways pull its tyres hold in a turn (in g, on a dry road): turn harder than that
   * and it runs wide, so a fast corner wants braking for, or a drift. Slow turns are well within it.
   */
  cornering: number;
  /** how hard its brakes stop it (m/s per second, on a dry road): heavier cars take longer */
  braking: number;
  /**
   * How long a heavy car takes to swing into a turn, and to settle out of one (seconds, about
   * two thirds of the way there): 0 turns the moment you steer. Its weight to get turning.
   */
  steerLag: number;
  /**
   * How quickly the wheel goes over when you hold a key (full locks per second, when crawling;
   * slower at speed: see `easeSteer`): lower takes a gentler, longer push on the steering.
   */
  steerSpeed: number;
}

/** How hard a car smashes through small trees and street things. */
export interface Strength {
  /** times the usual speed needed to knock something over: below 1 knocks things over more easily */
  breakAt: number;
  /** times the usual speed lost per thing knocked over: below 1 ploughs on */
  slowing: number;
  /** can it knock over big trees too? */
  bigTrees: boolean;
}

export interface CarInfo {
  kind: CarKind;
  name: string;
  emoji: string;
  /** a few words on how it drives, shown when you pick it */
  about: string;
  handling: Handling;
  strength: Strength;
  /** the car's body for bumping into things: two circles this big (radius, metres)... */
  bodyRadius: number;
  /** ...this far in front of and behind its middle */
  bodyOffset: number;
  /** a long vehicle needs more circles between those two: how far in front of its middle each is (- behind) */
  bodyBetween?: readonly number[];
  /** how far back and how high the camera follows, if not as it follows a car (metres) */
  camera?: { back: number; up: number };
  /** how heavy it is next to the traffic (the taxi is 1): heavier shoves harder and loses less speed */
  weight: number;
}

/** The cars, in the order the picker shows them. */
export const CARS: readonly CarInfo[] = [
  {
    kind: 'taxi', name: 'Taxi', emoji: '🚕', about: 'all-rounder',
    // Stops from 30 mph in about 7 m.
    handling: { topSpeed: 24.5, offRoadTopSpeed: 9, acceleration: 9, turnRate: 2.1, cornering: 0.92, braking: 12.8, steerLag: 0.05, steerSpeed: 5 },
    strength: { breakAt: 1, slowing: 1, bigTrees: false },
    bodyRadius: 1.15, bodyOffset: 1.3, weight: 1,
  },
  {
    kind: 'hatchback', name: 'Hatchback', emoji: '🚗', about: 'quick and nimble, but light',
    // About 6 m.
    handling: { topSpeed: 26.5, offRoadTopSpeed: 8, acceleration: 11.5, turnRate: 2.5, cornering: 1.06, braking: 15, steerLag: 0, steerSpeed: 6 },
    strength: { breakAt: 1.4, slowing: 1.3, bigTrees: false },
    bodyRadius: 1, bodyOffset: 1, weight: 0.8,
  },
  {
    kind: 'pickup', name: 'Pickup', emoji: '🛻', about: 'heavy, smashes through more, fine on grass',
    // About 8.5 m.
    handling: { topSpeed: 23, offRoadTopSpeed: 13, acceleration: 7.5, turnRate: 1.85, cornering: 0.82, braking: 10.6, steerLag: 0.18, steerSpeed: 5 },
    strength: { breakAt: 0.6, slowing: 0.5, bigTrees: false },
    bodyRadius: 1.25, bodyOffset: 1.5, weight: 1.4,
  },
  {
    kind: 'tractor', name: 'Tractor', emoji: '🚜', about: 'slow, but flattens almost anything',
    // The softest brakes: about 6.5 m from its top speed of 25 mph.
    handling: { topSpeed: 11, offRoadTopSpeed: 10, acceleration: 6, turnRate: 1.9, cornering: 0.55, braking: 9, steerLag: 0.22, steerSpeed: 5.5 },
    strength: { breakAt: 0.2, slowing: 0.1, bigTrees: true },
    bodyRadius: 1.3, bodyOffset: 1.1, weight: 2,
  },
];

export const TAXI = CARS[0];

/**
 * The bus: slow to get going, wide in the corners and gentle on the brakes. It isn't one of the
 * cars to pick; you drive it on its route.
 */
export const BUS: CarInfo = {
  kind: 'bus', name: 'Bus', emoji: '🚌', about: 'long and heavy: brake early, corner gently',
  // Full braking is an emergency stop; the brake pedal alone does about half (`BUS_BRAKE` in `driveMode.ts`).
  handling: { topSpeed: 15.5, offRoadTopSpeed: 7, acceleration: 4.5, turnRate: 1.05, cornering: 0.55, braking: 7.5, steerLag: 0.2, steerSpeed: 7 },
  strength: { breakAt: 0.5, slowing: 0.4, bigTrees: false },
  bodyRadius: 1.4, bodyOffset: 3.9, bodyBetween: [1.3, -1.3], weight: 4,
  camera: { back: 19, up: 8 },
};

/** The car of that kind, or the taxi for anything unknown (e.g. an old or edited saved choice). */
export function carOf(kind: string | null | undefined): CarInfo {
  return CARS.find((c) => c.kind === kind) ?? TAXI;
}
