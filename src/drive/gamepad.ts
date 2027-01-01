/**
 * Game controllers (Xbox, PlayStation and others) for drive mode, read
 * through the browser's Gamepad API. Chrome, Edge, Firefox and Safari give
 * Xbox and PlayStation controllers the same "standard" button layout, so
 * one set of buttons works for both:
 *
 * - Left stick or D-pad: steer (the stick steers gently or hard, as far as it's pushed)
 * - RT / R2: gas (how hard, as far as it's pulled), or A / ✕
 * - LT / L2: brake, then reverse, or X / □
 * - B / ○ or RB / R1: drift (the handbrake)
 * - Y / △: switch between free drive and taking fares
 * - D-pad up: get out of the car, or back in (in free drive)
 * - LB / L1: next car (when you can change car)
 * - Menu / Options: start driving from the map, or drive again when time's up
 * - View / Create (Share): stop driving
 * - Right stick click: sound on or off
 *
 * Just the reading here; drive mode acts on it.
 */

/** The parts of a browser Gamepad this reads, so tests can pass plain objects. */
export interface PadLike {
  readonly mapping: string;
  readonly connected: boolean;
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean; readonly value: number }[];
}

/** One-off presses: each is reported once, the moment the button goes down. */
export type PadAction = 'start' | 'stop' | 'freeDrive' | 'nextCar' | 'sound' | 'horn' | 'door';

export interface PadState {
  /** -1 full left to 1 full right */
  steer: number;
  /** 1 full gas, -1 full brake (then reverse), 0 coasting */
  pedal: number;
  drift: boolean;
  actions: PadAction[];
  /** which controller this came from (its place in the browser's list), for rumble */
  index: number;
}

/** Stick movement smaller than this is ignored, as most sticks don't rest exactly at the centre. */
export const DEAD_ZONE = 0.15;
/** A trigger counts as held once pulled this far. */
const PULLED = 0.05;

/** The standard layout's button numbers. */
const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, VIEW = 8, MENU = 9, RIGHT_STICK = 11, UP = 12, LEFT = 14, RIGHT = 15;
const PRESSES: [number, PadAction][] = [[MENU, 'start'], [VIEW, 'stop'], [Y, 'freeDrive'], [LB, 'nextCar'], [RIGHT_STICK, 'sound'], [X, 'horn'], [UP, 'door']];

/** A stick's position with the dead zone taken out, rescaled so it still reaches ±1. */
export function stick(value: number): number {
  const far = Math.abs(value);
  if (far <= DEAD_ZONE) return 0;
  return Math.sign(value) * Math.min(1, (far - DEAD_ZONE) / (1 - DEAD_ZONE));
}

/**
 * The browser's controllers, or null where it has none or won't share them
 * (a page embedded in another site can be refused, and asking then throws).
 */
export function connectedPads(): readonly (Gamepad | null)[] | null {
  try {
    return typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
  } catch {
    return null;
  }
}

/** Reads controllers each frame, and remembers which buttons were down so a press is only reported once. */
export class PadReader {
  private readonly wasDown = new Map<number, boolean[]>();

  /**
   * The first connected controller with the standard layout, read now; null
   * if there's none (or the browser has no Gamepad API: pass what
   * `navigator.getGamepads()` gives).
   */
  read(pads: readonly (PadLike | null)[] | null | undefined): PadState | null {
    if (!pads) return null;
    for (let index = 0; index < pads.length; index++) {
      const pad = pads[index];
      if (!pad || !pad.connected || pad.mapping !== 'standard') continue;
      return this.readOne(pad, index);
    }
    return null;
  }

  private readOne(pad: PadLike, index: number): PadState {
    const value = (i: number) => pad.buttons[i]?.value ?? 0;
    const down = (i: number) => !!pad.buttons[i]?.pressed || value(i) > PULLED;
    const dpad = (down(RIGHT) ? 1 : 0) - (down(LEFT) ? 1 : 0);
    const steer = dpad !== 0 ? dpad : stick(pad.axes[0] ?? 0);
    const gas = Math.max(value(RT) > PULLED ? value(RT) : 0, down(A) ? 1 : 0);
    const brake = Math.max(value(LT) > PULLED ? value(LT) : 0, down(X) ? 1 : 0);
    const was = this.wasDown.get(index) ?? [];
    const now = pad.buttons.map((_, i) => down(i));
    this.wasDown.set(index, now);
    const actions = PRESSES.filter(([button]) => now[button] && !was[button]).map(([, action]) => action);
    return { steer, pedal: gas - brake, drift: down(B) || down(RB), actions, index };
  }
}
