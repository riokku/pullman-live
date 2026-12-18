import { describe, expect, it } from 'vitest';
import { crashInto, driverFrom, freshShove, giveWay, honkLoudness, knockOn, press, reactTo, settle, settled, shaken, SHAKEN_FOR, type Driver, type Pedals, type PlayerCar } from '../src/drive/traffic';

// A traffic car at the origin heading south (+z): its right is -x.
const car = { x: 0, z: 0, heading: 0 };
const player = (p: Partial<PlayerCar>): PlayerCar => ({ x: 0, z: 0, heading: 0, speed: 0, ...p });

describe('how traffic reacts to the car you drive', () => {
  it('drives on as usual when you are nowhere near', () => {
    expect(reactTo(car, player({ x: 60, z: 60 }))).toEqual({ pace: 1, aside: 0, honk: null });
  });

  it('slows as it comes up behind you in its lane, and stops short of you', () => {
    const far = reactTo(car, player({ z: 15, heading: 0, speed: 5 }));
    const near = reactTo(car, player({ z: 9, heading: 0, speed: 5 }));
    const close = reactTo(car, player({ z: 5, heading: 0, speed: 5 }));
    expect(far.pace).toBeLessThan(1);
    expect(near.pace).toBeLessThan(far.pace);
    expect(close.pace).toBe(0);
  });

  it('ignores you behind it or in the other lane', () => {
    expect(reactTo(car, player({ z: -8 })).pace).toBe(1);
    expect(reactTo(car, player({ x: 4, z: 8 })).pace).toBe(1);
  });

  it('honks when you sit in its way', () => {
    expect(reactTo(car, player({ z: 5, speed: 0 })).honk).toBe('blocked');
    expect(reactTo(car, player({ z: 5, speed: 6, heading: 0 })).honk).toBeNull();
  });

  it('honks when you come straight at it', () => {
    expect(reactTo(car, player({ z: 5, heading: Math.PI, speed: 8 })).honk).toBe('blocked');
  });

  it('pulls over when you come at it fast, but not when you drive away', () => {
    expect(reactTo(car, player({ x: 3, z: 20, heading: Math.PI, speed: 15 })).aside).toBeGreaterThan(0);
    expect(reactTo(car, player({ x: 3, z: 20, heading: 0, speed: 15 })).aside).toBe(0);
    expect(reactTo(car, player({ x: 3, z: 20, heading: Math.PI, speed: 3 })).aside).toBe(0);
  });

  it('leaves you alone when you pass in your own lane, but not when you swerve into its lane', () => {
    // Both keeping right: about 4.4 m apart, middle to middle.
    expect(reactTo(car, player({ x: 4.4, z: 20, heading: Math.PI, speed: 20 })).aside).toBe(0);
    // Heading across into its lane as you come.
    expect(reactTo(car, player({ x: 4.4, z: 20, heading: Math.PI + 0.2, speed: 20 })).aside).toBeGreaterThan(0);
  });

  it('honks when you scrape past fast', () => {
    expect(reactTo(car, player({ x: 2.5, z: 0, heading: Math.PI, speed: 15 })).honk).toBe('close');
    expect(reactTo(car, player({ x: 2.5, z: 0, heading: Math.PI, speed: 5 })).honk).toBeNull();
  });
});

describe('a shoved traffic car', () => {
  it('slides to a stop, sits shaken, then eases back into its lane', () => {
    let s = { ...freshShove(), vx: 8, spin: 2 };
    for (let t = 0; t < 2; t += 1 / 60) s = settle(s, 1 / 60);
    expect(shaken(s)).toBe(true);
    expect(s.ox).toBeGreaterThan(2);
    expect(Math.abs(s.vx)).toBeLessThan(0.2);
    expect(s.turn).toBeGreaterThan(0.3);
    let time = 2;
    while (!settled(s) && time < 10) { s = settle(s, 1 / 60); time += 1 / 60; }
    expect(shaken(s)).toBe(false);
    expect(settled(s)).toBe(true);
    expect(time).toBeGreaterThan(SHAKEN_FOR);
    expect(time).toBeLessThan(SHAKEN_FOR + 4);
  });
});

describe('crashing into a traffic car', () => {
  // You're heading south at 15 m/s into a car whose middle is 2 m ahead; the push points back at you (north).
  const you = player({ z: 0, heading: 0, speed: 15 });
  const hit = (weight: number) => crashInto(you, weight, 0, -1, 0, 2);

  it('shoves it the way you were going, and slows you down', () => {
    const crash = hit(1);
    expect(crash.vz).toBeGreaterThan(0);
    expect(Math.abs(crash.vx)).toBeLessThan(1e-9);
    expect(crash.speed).toBeGreaterThan(0);
    expect(crash.speed).toBeLessThan(15);
  });

  it('a heavier car shoves harder and keeps more of its speed', () => {
    const light = hit(0.8), heavy = hit(2);
    expect(heavy.vz).toBeGreaterThan(light.vz);
    expect(heavy.speed).toBeGreaterThan(light.speed);
  });

  it('a hit off its middle spins it', () => {
    expect(hit(1).spin).toBeCloseTo(0);
    expect(Math.abs(crashInto(player({ x: 1.5, speed: 15 }), 1, 0, -1, 0, 2).spin)).toBeGreaterThan(0.5);
  });

  it('does nothing when you are moving away from it', () => {
    const backing = crashInto(player({ speed: -3 }), 1, 0, -1, 0, 2);
    expect(backing).toEqual({ speed: -3, vx: 0, vz: 0, spin: 0 });
  });

  it('never spins it wildly', () => {
    expect(Math.abs(crashInto(player({ x: 5, speed: 40 }), 2, 0, -1, 0, 2).spin)).toBeLessThanOrEqual(4);
  });
});

describe('a knocked car sliding into another', () => {
  // The slider faces south (+z) at the origin.
  const slider = { x: 0, z: 0, heading: 0 };

  it('shoves the other along and slows down itself', () => {
    const knock = knockOn(slider, 0, 6, { x: 0, z: 4, heading: 0 })!;
    expect(knock).not.toBeNull();
    expect(knock.knocked.vz).toBeGreaterThan(0);
    expect(knock.slider.vz).toBeLessThan(6);
    expect(knock.slider.vz + knock.knocked.vz).toBeCloseTo(6);
  });

  it('leaves alone a car it is not touching, or is sliding away from', () => {
    expect(knockOn(slider, 0, 6, { x: 0, z: 8, heading: 0 })).toBeNull();
    expect(knockOn(slider, 0, -6, { x: 0, z: 4, heading: 0 })).toBeNull();
  });

  it('spins a car it catches off its middle', () => {
    const knock = knockOn(slider, -6, 0, { x: -1.5, z: 2, heading: 0 })!;
    expect(Math.abs(knock.knocked.spin)).toBeGreaterThan(0.3);
  });
});

describe('how loud a honk is', () => {
  it('is full up close and fades to nothing far off', () => {
    expect(honkLoudness(3)).toBe(1);
    expect(honkLoudness(40)).toBeGreaterThan(0);
    expect(honkLoudness(40)).toBeLessThan(1);
    expect(honkLoudness(80)).toBe(0);
  });
});

describe('traffic cars giving way to each other', () => {
  // Heading 0 faces +z (south); heading π/2 faces +x (east).
  const south = { x: 0, z: 0, heading: 0 };

  it('slows behind a car ahead going its way, and stops a car length behind it', () => {
    expect(giveWay(south, { x: 0, z: 30, heading: 0, stopped: false })).toBe(1);
    const near = giveWay(south, { x: 0, z: 12, heading: 0, stopped: false });
    expect(near).toBeGreaterThan(0);
    expect(near).toBeLessThan(1);
    expect(giveWay(south, { x: 0, z: 5, heading: 0, stopped: false })).toBe(0);
  });

  it('never minds a car behind it, or one coming the other way on its own side', () => {
    expect(giveWay(south, { x: 0, z: -5, heading: 0, stopped: false })).toBe(1);
    expect(giveWay(south, { x: -4.4, z: 8, heading: Math.PI, stopped: false })).toBe(1);
  });

  it('waits behind a car sitting still in its path, whichever way that car faces', () => {
    expect(giveWay(south, { x: 0.5, z: 5, heading: 2, stopped: true })).toBe(0);
    // Even one knocked half out of its lane.
    expect(giveWay(south, { x: 2.2, z: 5, heading: 1, stopped: true, knocked: true })).toBe(0);
    // But not one stopped in the lane coming the other way.
    expect(giveWay(south, { x: -4.4, z: 5, heading: Math.PI, stopped: true })).toBe(1);
  });

  it('lets only one of two cars nose to nose go first, so they never both wait', () => {
    const facing = { x: 0.5, z: 5, heading: Math.PI - 0.3, stopped: true };
    expect(giveWay(south, facing, false)).toBe(0);
    expect(giveWay(south, facing, true)).toBe(1);
  });

  it('lets the car nearer a crossing go first, so two cars never both wait', () => {
    // Coming from the left towards the same crossing at (0, 10): one 3 m away, the other 10 m.
    const nearer = { x: -3, z: 10, heading: Math.PI / 2 };
    expect(giveWay(south, { ...nearer, stopped: false })).toBeLessThan(1);
    expect(giveWay(nearer, { ...south, stopped: false })).toBe(1);
  });

  it('carries on across once the other car is well past the crossing', () => {
    expect(giveWay(south, { x: 8, z: 10, heading: Math.PI / 2, stopped: false })).toBe(1);
  });
});

describe('traffic drivers on the pedals', () => {
  const quick = driverFrom(0), slow = driverFrom(1);
  const at = (speed: number): Pedals => ({ speed, noticing: 0, braking: false });
  /** Seconds of pedals, wanting `forTraffic` and `forYou`; and when the brake lights first came on. */
  const run = (driver: Driver, forTraffic: number, forYou: number | null, seconds: number, speed = 12) => {
    let p = at(speed);
    let lightsOn: number | null = null;
    for (let step = 0; step < Math.round(seconds * 60); step++) {
      const t = step / 60;
      p = press(p, forTraffic, forYou, driver, 1 / 60);
      if (p.braking && lightsOn === null) lightsOn = t;
    }
    return { p, lightsOn };
  };

  it('notices quickly or slowly, and the slow ones brake firmer', () => {
    expect(quick.reaction).toBeLessThan(slow.reaction);
    expect(slow.reaction).toBeLessThanOrEqual(0.5);
    expect(slow.braking).toBeGreaterThan(quick.braking);
    expect(quick.pullAway).toBeGreaterThan(slow.pullAway);
  });

  it('brakes at a steady rate, not easing off, to a stop', () => {
    // Slowing a little: its own steady rate.
    expect(run(quick, 11, null, 0.1).p.speed).toBeCloseTo(12 - 0.4, 2);
    // Well short: harder, but still to a stop, not past it.
    expect(run(quick, 0, null, 0.1).p.speed).toBeLessThan(12 - 0.4 * 2);
    expect(run(quick, 0, null, 4).p.speed).toBe(0);
  });

  it('slows for you only once it notices you, with its brake lights coming on then', () => {
    expect(run(quick, 12, 0, 1).lightsOn!).toBeCloseTo(0.1, 1);
    expect(run(slow, 12, 0, 1).lightsOn!).toBeCloseTo(0.5, 1);
    // Other traffic it has been watching all along: at once.
    expect(run(slow, 0, null, 1).lightsOn!).toBeLessThan(0.05);
    // You leaving its way, it forgets you.
    expect(press({ speed: 12, noticing: 3, braking: true }, 12, null, slow, 1 / 60).noticing).toBe(0);
  });

  it('keeps its brake lights on while it waits, and off as it pulls away or cruises', () => {
    expect(run(quick, 0, null, 5).p.braking).toBe(true);
    expect(run(quick, 0, 12, 5).p.braking).toBe(true);
    expect(run(quick, 12, null, 2, 0).p.braking).toBe(false);
    expect(run(quick, 12, null, 2).p.braking).toBe(false);
    // Easing off the brakes a little doesn't flicker them off.
    expect(press({ speed: 12, noticing: 0, braking: true }, 11.99, null, quick, 1 / 60).braking).toBe(true);
    // Lifting off the gas a touch doesn't light them.
    expect(press(at(12), 11.99, null, quick, 1 / 60).braking).toBe(false);
  });

  it('pulls away gently', () => {
    expect(run(quick, 12, null, 1, 0).p.speed).toBeCloseTo(3.2, 1);
    expect(run(slow, 12, null, 1, 0).p.speed).toBeCloseTo(2, 1);
  });

  it('stops short of you when you sit in its lane, even if slow to notice', () => {
    for (const driver of [quick, slow]) {
      for (const speed of [7, 13]) {
        let p = at(speed), z = 0;
        const you = { x: 0, z: 30, heading: 0, speed: 0 };
        for (let t = 0; t < 10; t += 1 / 60) {
          const pace = reactTo({ x: 0, z, heading: 0 }, you).pace;
          p = press(p, speed, pace < 1 ? pace * speed : null, driver, 1 / 60);
          z += p.speed / 60;
        }
        // Sitting still, or as near as matters (the brake lights say it's waiting).
        expect(p.speed).toBeLessThan(0.3);
        expect(p.braking).toBe(true);
        // Two car lengths' middles apart, less a little: never touching.
        expect(you.z - z).toBeGreaterThan(4.6);
      }
    }
  });
});
