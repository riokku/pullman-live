import { describe, expect, it } from 'vitest';
import { type Arena, CHARGE, DASH, DRIFT, ESPRESSO, Fight, type Foe, type FightEvent, type GiftKind, GIFTS, type HeroKind, HEROES, inWave, lineUp, JUMP, KITCHEN, MOST_ON_PHONES, NO_WISH, PEAS, POWER, RIPPLE, ROLY, SNAP, SOUP, SWINGS, type Walls, WAVES, WHEAT, WHIRL, type Wish } from '../src/invasion/fight';
import { LID } from '../src/invasion/lid';
import { seededRandom } from '../src/random';

const STREET: Arena = { x: 100, z: 50, alongX: 1, alongZ: 0, halfLength: 20, halfWidth: 9 };
const HEARTS = HEROES.cook.hearts;
const DT = 1 / 60;

function newFight(most?: number, hero?: HeroKind): Fight { return new Fight(STREET, () => null, seededRandom(7), most, hero); }
/** Runs for a while, giving back everything that happened. */
function run(fight: Fight, seconds: number, wish: Partial<Wish> | ((f: Fight) => Partial<Wish>) = {}): FightEvent[] {
  const events: FightEvent[] = [];
  for (let t = 0; t < seconds - 1e-9; t += DT) { fight.step(DT, { ...NO_WISH, ...(typeof wish === 'function' ? wish(fight) : wish) }); events.push(...fight.events); }
  return events;
}
/** Clicking over and over. */
const mashing = (f: Fight) => Math.round(f.time / DT) % 2 === 0;
/** A Roly standing `dx`, `dz` from the hero, with no wave going on. */
function put(fight: Fight, dx: number, dz: number, more: Partial<Foe> = {}): Foe {
  const { x, z } = fight.hero;
  const foe: Foe = { id: 900 + fight.foes.length, kind: 'roly', x: x + dx, z: z + dz, y: 0, vx: 0, vz: 0, vy: 0, heading: Math.atan2(-dx, -dz), hearts: ROLY.hearts, act: 'dizzy', t: 0, lasts: 99, side: 1, keeps: 3, tangled: false, rolled: 0, hitBy: 0, from: { x: 0, z: 0 }, to: { x: 0, z: 0 }, ...more };
  fight.foes.push(foe);
  return foe;
}
const kinds = (events: FightEvent[]) => events.map((e) => e.kind);

describe('the Farmer’s sturdiness', () => {
  /** Hit by a rolling Roly just as they swing. */
  const hitMidSwing = (kind: HeroKind) => {
    const fight = newFight(undefined, kind);
    run(fight, DT * 2, (f) => ({ attack: f.time < DT / 2 }));
    expect(fight.hero.act).toBe('swing');
    const x = fight.hero.x;
    put(fight, -0.9, 0, { act: 'roll', heading: Math.PI / 2, hitBy: 1 });
    return { fight, x, events: run(fight, DT * 2) };
  };

  it('carries a swing through a knock, though it still costs a heart', () => {
    const { fight, x, events } = hitMidSwing('farmer');
    expect(events).toContainEqual({ kind: 'hurt', steady: true });
    expect(fight.hero).toMatchObject({ act: 'swing', hearts: HEROES.farmer.hearts - 1 });
    expect(Math.abs(fight.hero.x - x)).toBeLessThan(0.3);
  });

  it('is not the Cook’s', () => {
    const { fight, events } = hitMidSwing('cook');
    expect(events).toContainEqual({ kind: 'hurt', steady: false });
    expect(fight.hero).toMatchObject({ act: 'hurt', hearts: HEROES.cook.hearts - 1 });
  });

  it('comes with a heart more, back in full after sitting down', () => {
    const fight = newFight(undefined, 'farmer');
    expect(fight.hero.hearts).toBe(HEROES.cook.hearts + 1);
    fight.hero.hearts = 1;
    put(fight, -0.9, 0, { act: 'roll', heading: Math.PI / 2 });
    expect(kinds(run(fight, 3.2))).toEqual(expect.arrayContaining(['down', 'up']));
    expect(fight.falls).toBe(1);
    expect(fight.hero.hearts).toBe(HEROES.farmer.hearts);
  });
});

describe('asking for a swing', () => {
  const swings = (events: FightEvent[]) => events.filter((e) => e.kind === 'swing').length;
  const busy: [string, HeroKind, Partial<Wish>, number][] = [['the soup', 'cook', { area: true }, 1], ['the lid', 'cook', { special: true }, 1], ['the slam', 'farmer', { special: true }, 1.3], ['the whirlwind', 'farmer', { area: true }, 1.2]];

  it('swings with nobody there', () => {
    for (const hero of ['cook', 'farmer'] as const) expect(swings(run(newFight(undefined, hero), 0.5, (f) => ({ attack: f.hero.act === 'free' && f.hero.t < DT * 2 })))).toBeGreaterThan(0);
  });

  it.each(busy)('remembers a click made early in %s', (_, hero, move, seconds) => {
    const fight = newFight(undefined, hero);
    run(fight, DT * 2, move);
    expect(fight.hero.act).not.toBe('free');
    expect(swings(run(fight, DT, { attack: true }))).toBe(0);
    expect(swings(run(fight, seconds))).toBe(1);
  });

  it('remembers one made early in the last, longest swing, once', () => {
    const fight = newFight(undefined, 'farmer');
    for (let i = 0; i < 200 && !(fight.hero.act === 'swing' && fight.hero.swing === 2); i++) run(fight, DT, { attack: mashing(fight) });
    expect(fight.hero.swing).toBe(2);
    run(fight, DT * 2);
    run(fight, DT, { attack: true });
    expect(swings(run(fight, 2))).toBe(1);
  });

  it('swings straight after a dash out of the move, but not after a jump', () => {
    for (const [out, then] of [[{ dash: true, moveX: 1 }, 1], [{ jump: true }, 0]] as const) {
      const fight = newFight();
      run(fight, DT * 2, { attack: true });
      run(fight, DT);
      run(fight, DT, { attack: true });
      expect(swings(run(fight, 1, (f) => (f.hero.act === 'swing' && f.hero.swing === 0 && f.hero.t > DT * 3 && f.hero.t < DT * 5 ? out : {})))).toBe(then);
    }
  });
});

describe('holding the button', () => {
  const swung = (events: FightEvent[]) => events.flatMap((e) => (e.kind === 'swing' ? [e.swing] : []));
  const winding = CHARGE.full + 0.6;

  it('gives one swing for one click, however slowly it is let go', () => {
    for (const kind of ['cook', 'farmer'] as const) for (const held of [DT, 0.1, 0.25, 0.6]) {
      expect(swung(run(newFight(undefined, kind), 2, (f) => ({ attack: f.time < held }))), `${kind} ${held}`).toEqual([0]);
    }
  });

  it('winds up after the first swing, says when it is full, and lets go of a powered one', () => {
    for (const kind of ['cook', 'farmer'] as const) {
      const fight = newFight(undefined, kind), events = run(fight, winding, { attack: true });
      expect(swung(events)).toEqual([0]);
      expect(kinds(events)).toEqual(['swing', 'charge', 'charged']);
      expect(fight.hero.act).toBe('charge');
      expect(swung(run(fight, 2, {}))).toEqual([POWER]);
      expect(fight.hero.act).toBe('free');
    }
  });

  it('keeps for as long as you like, and lets you walk with it, slowly', () => {
    const fight = newFight(), from = fight.hero.x;
    run(fight, winding, { attack: true });
    const events = run(fight, 1, { attack: true, moveX: 1 });
    expect(kinds(events).filter((k) => k !== 'wave')).toEqual([]);
    expect(fight.hero.act).toBe('charge');
    expect(fight.hero.x - from).toBeGreaterThan(1);
    expect(Math.hypot(fight.hero.vx, fight.hero.vz)).toBeLessThan(HEROES.cook.run * 0.6);
  });

  it('is dropped for a dash, a jump or a knock', () => {
    for (const out of [{ dash: true, moveX: 1 }, { jump: true }]) {
      const fight = newFight();
      run(fight, winding, { attack: true });
      expect(swung(run(fight, 1.5, (f) => (f.time < winding + 0.05 ? out : {})))).toEqual([]);
    }
  });

  it('spins the Cook wherever you steer, catching everyone she passes', () => {
    const fight = newFight(), from = fight.hero.x;
    run(fight, winding, { attack: true });
    const foes = [put(fight, 0, -2.5, { hearts: 9 }), put(fight, 5, 1.5, { hearts: 9 })];
    run(fight, 1, { moveX: 1 });
    expect(fight.hero.x - from).toBeGreaterThan(3);
    for (const foe of foes) expect(foe.hearts).toBeLessThan(9);
  });

  it("sends whoever is in front of the Farmer much further than his slam does, and misses those behind", () => {
    const flew = (powered: boolean) => {
      const fight = newFight(undefined, 'farmer');
      if (powered) run(fight, winding, { attack: true, aim: { x: 150, z: 50 } });
      else for (let i = 0; i < 200 && !(fight.hero.act === 'swing' && fight.hero.swing === 2); i++) run(fight, DT, { attack: mashing(fight), aim: { x: 150, z: 50 } });
      const front = put(fight, 2.2, 0.4, { hearts: 99 }), behind = put(fight, -2.5, 0, { hearts: 99 });
      let fastest = 0;
      run(fight, 0.6, () => { fastest = Math.max(fastest, front.vx); return { aim: { x: 150, z: 50 } }; });
      if (powered) expect(behind.hearts).toBe(99);
      return fastest;
    };
    expect(flew(true)).toBeGreaterThan(flew(false) * 1.4);
  });
});

describe('the dash', () => {
  it('goes the way you push, and comes back quickly', () => {
    const fight = newFight(), from = fight.hero.x;
    run(fight, DASH.time, { moveX: 1, dash: true });
    expect(fight.hero.x - from).toBeGreaterThan(DASH.speed * DASH.time * 0.85);
    // A quick step aside, not a trip down the street.
    expect(fight.hero.x - from).toBeLessThan(2.6);
    expect(fight.hero.dashes).toBe(DASH.charges - 1);
    run(fight, DASH.recharge);
    expect(fight.hero.dashes).toBe(DASH.charges);
  });

  it('cuts a swing short at once', () => {
    const fight = newFight();
    run(fight, DT * 2, { attack: true });
    expect(fight.hero.act).toBe('swing');
    run(fight, DT, { moveX: -1, dash: true });
    expect(fight.hero.act).toBe('dash');
  });

  it('takes you safely through a Roly rolling at you', () => {
    for (const dash of [true, false]) {
      const fight = newFight();
      put(fight, 1.8, 0, { act: 'roll' });
      const events = run(fight, 0.3, { moveX: 1, dash });
      expect(fight.hero.hearts).toBe(dash ? HEARTS : HEARTS - 1);
      expect(kinds(events)).toContain(dash ? 'dodged' : 'hurt');
    }
  });
});

describe('the jump', () => {
  it('goes up once for each press, and lands again', () => {
    const fight = newFight();
    let top = 0;
    const events = run(fight, 1.5, (f) => { top = Math.max(top, f.hero.y); return { jump: true }; });
    expect(top).toBeGreaterThan(1.3);
    expect(top).toBeLessThan(1.8);
    expect(kinds(events).filter((k) => k === 'jump')).toHaveLength(1);
    expect(kinds(events).filter((k) => k === 'touchdown')).toHaveLength(1);
    expect(fight.hero.y).toBe(0);
  });

  it('clears a Roly rolling at you, if you jump in time', () => {
    for (const early of [true, false]) {
      const fight = newFight();
      put(fight, 3.4, 0, { act: 'roll' });
      const events = run(fight, 0.6, (f) => ({ jump: early || f.time > 0.2 }));
      expect(fight.hero.hearts).toBe(early ? HEARTS : HEARTS - 1);
      expect(events.filter((e) => e.kind === 'dodged')).toEqual(early ? [{ kind: 'dodged', over: true }] : []);
    }
  });

  it('can swing and dash in mid-air, and cuts a swing short', () => {
    const fight = newFight();
    run(fight, DT * 2, { attack: true });
    run(fight, DT * 6, { jump: true });
    expect(fight.hero.act).toBe('free');
    const up = fight.hero.y;
    expect(up).toBeGreaterThan(JUMP.clears);
    run(fight, DT * 4, { moveX: 1, dash: true });
    expect(fight.hero.act).toBe('dash');
    expect(fight.hero.y).toBeCloseTo(up, 0);
    run(fight, DASH.time);
    run(fight, DT, { attack: true });
    expect(fight.hero.act).toBe('swing');
    run(fight, 1);
    expect(fight.hero.y).toBe(0);
  });

  it('pressed in a dash comes straight after it', () => {
    const fight = newFight();
    run(fight, DT * 3, { dash: true });
    expect(kinds(run(fight, 0.25, { jump: true }))).toContain('jump');
  });
});

describe('the ladle', () => {
  it('bursts a Roly in three swings, the third a spin', () => {
    const fight = newFight();
    const foe = put(fight, 0, 1.4);
    const events = run(fight, 1.4, (f) => ({ attack: mashing(f) }));
    expect(events.filter((e) => e.kind === 'swing').slice(0, 3).map((e) => e.kind === 'swing' && e.swing)).toEqual([0, 1, 2]);
    expect(kinds(events)).toContain('burst');
    expect(fight.foes).not.toContain(foe);
  });

  it('catches everyone all round with the spin, but only those in front with the first swing', () => {
    const fight = newFight();
    const front = put(fight, 0, 1.4, { hearts: 9 }), back = put(fight, 0, -1.6, { hearts: 9 });
    run(fight, SWINGS[0].until, { attack: true, aim: { x: front.x, z: front.z } });
    expect(front.hearts).toBe(8);
    expect(back.hearts).toBe(9);
    // (Held close, to be there for the spin.)
    for (let i = 0; i < 90 && back.hearts === 9; i++) { front.x = back.x = fight.hero.x; front.z = fight.hero.z + 1.4; back.z = fight.hero.z - 1.6; run(fight, DT, { attack: mashing(fight), aim: { x: front.x, z: front.z } }); }
    expect(back.hearts).toBe(6);
  });

  it('counts a press made a moment early', () => {
    const fight = newFight();
    run(fight, DT, { attack: true });
    run(fight, 0.1);
    run(fight, DT, { attack: true });
    const events = run(fight, 0.3);
    expect(events).toContainEqual({ kind: 'swing', swing: 1 });
  });

  it('bats a rolling Roly back into the others, and they go down like bowling pins', () => {
    const fight = newFight();
    put(fight, 2.6, 0, { act: 'roll', heading: -Math.PI / 2 });
    put(fight, 6, 0.2, { hearts: 2 });
    put(fight, 8, 0, { hearts: 2 });
    const events = run(fight, 1.8, (f) => ({ attack: f.time < 0.1, aim: { x: f.hero.x + 5, z: f.hero.z } }));
    expect(events.some((e) => e.kind === 'hit' && e.returned)).toBe(true);
    expect(events.filter((e) => e.kind === 'crash' && e.into === 'foe').length).toBeGreaterThanOrEqual(2);
    expect(fight.bestChain).toBe(3);
    expect(fight.hero.hearts).toBe(HEARTS);
  });
});

describe('the pot lid', () => {
  it('hops from one to the next, hitting each once, then comes back to hand', () => {
    const fight = newFight();
    const foes = [put(fight, 5, 0), put(fight, 8, 3), put(fight, 11, -1)];
    const events = run(fight, 2.5, (f) => ({ special: f.time < 0.1, aim: { x: f.hero.x + 5, z: f.hero.z } }));
    expect(foes.map((f) => f.hearts)).toEqual(foes.map(() => ROLY.hearts - LID.damage));
    expect(events.filter((e) => e.kind === 'ricochet').map((e) => e.kind === 'ricochet' && e.count)).toEqual([1, 2, 3]);
    expect(kinds(events).filter((k) => k === 'caught')).toHaveLength(1);
    expect(fight.lid.state).toBe('held');
  });

  it('comes back with nobody to hit, or off a wall, and needs a moment before the next throw', () => {
    for (const walls of [() => null, (x: number) => (x > 104 ? { dx: 104 - x, dz: 0, nx: -1, nz: 0 } : null)]) {
      const fight = new Fight(STREET, walls, seededRandom(1));
      const events = run(fight, 1.6, (f) => ({ special: Math.floor(f.time * 20) % 2 === 0, moveX: 0.01, aim: { x: f.hero.x + 5, z: f.hero.z } }));
      expect(kinds(events).filter((k) => k === 'throw')).toHaveLength(1);
      expect(kinds(events)).toContain('caught');
      expect(fight.ready.special).toBeLessThan(1);
      run(fight, LID.recharge);
      expect(fight.ready.special).toBe(1);
    }
  });
});

describe('the soup', () => {
  it('sends everyone who treads in it skidding, into each other and off the puddle', () => {
    const fight = newFight();
    const near = put(fight, SOUP.ahead, 0.3), far = put(fight, SOUP.ahead + 4, 1.2, { hearts: 2 });
    const events = run(fight, 2.4, (f) => ({ area: f.time < 0.1, aim: { x: f.hero.x + 5, z: f.hero.z } }));
    expect(kinds(events)).toEqual(expect.arrayContaining(['pour', 'splat', 'skid']));
    expect(near.hearts).toBeLessThan(ROLY.hearts);
    expect(Math.hypot(near.x - 100 - SOUP.ahead, near.z - 50)).toBeGreaterThan(SOUP.r);
    expect(far.act).not.toBe('skid');
  });

  it('catches one rolling at you, and dries up', () => {
    const fight = newFight();
    run(fight, SOUP.lands + 0.1, { area: true, aim: { x: 105, z: 50 } });
    expect(fight.puddle).not.toBeNull();
    const foe = put(fight, 8, 0, { act: 'roll' });
    run(fight, 0.8);
    expect(foe.act).not.toBe('roll');
    expect(fight.hero.hearts).toBe(HEARTS);
    run(fight, SOUP.lasts);
    expect(fight.puddle).toBeNull();
    expect(fight.ready.area).toBeLessThan(1);
  });
});

describe('the neighbours’ treats', () => {
  /** A fight with the first wave just won. */
  const cleared = () => { const fight = newFight(); run(fight, 1.7); while (fight.fighting) { fight.foes = []; run(fight, DT); (fight as unknown as { toCome: string[] }).toCome = []; } return fight; };

  it('are a choice of one, and the next wave waits until you have picked', () => {
    const fight = cleared();
    expect(fight.gifts.map((g) => g.kind)).toEqual(GIFTS);
    expect(kinds(run(fight, 20))).not.toContain('wave');
    const pick = fight.gifts[1];
    const events = run(fight, 5, (f) => (f.gifts.length ? { moveX: pick.x - f.hero.x, moveZ: pick.z - f.hero.z } : {}));
    expect(kinds(events)).toEqual(expect.arrayContaining(['gift', 'wave']));
    expect([...fight.had]).toEqual([pick.kind]);
    expect(fight.gifts).toEqual([]);
    expect(fight.hero.dashes).toBe(ESPRESSO.charges);
  });

  const having = (kind: GiftKind | null) => { const fight = newFight(); if (kind) fight.had.add(kind); return fight; };

  it('sweet peas tie up whoever you bonk, and whoever is beside them', () => {
    const fight = having('peas'), hit = put(fight, 0, 1.4), beside = put(fight, 1.2, 2.1);
    run(fight, 0.2, (f) => ({ attack: f.time < 0.03, aim: { x: hit.x, z: hit.z } }));
    expect([hit.tangled, beside.tangled]).toEqual([true, true]);
    run(fight, PEAS.spreads - 0.3);
    expect(hit.act).toBe('stagger');
  });

  it('coffee makes for quicker feet, and a spring sends them further', () => {
    const ran = (kind: GiftKind | null) => { const fight = having(kind), from = fight.hero.x; run(fight, 1, { moveX: 1 }); return fight.hero.x - from; };
    expect(ran('espresso')).toBeGreaterThan(ran(null) * 1.1);
    const flew = (kind: GiftKind | null) => { const fight = having(kind), foe = put(fight, 1.4, 0, { hearts: 1 }); const events = run(fight, 1.5, (f) => ({ attack: f.time < 0.03, aim: { x: foe.x, z: foe.z } })); const burst = events.find((e) => e.kind === 'burst'); return burst?.kind === 'burst' ? burst.x - 100 : 0; };
    expect(flew('spring')).toBeGreaterThan(flew(null) * 1.2);
  });
});

describe('a Roly', () => {
  it('always warns you before it rolls, and holds its line so you can step aside', () => {
    const fight = newFight();
    const foe = put(fight, 4, 0, { act: 'walk', t: 1 });
    let events = run(fight, 0.1);
    expect(kinds(events)).toContain('windup');
    run(fight, ROLY.locks);
    const line = foe.heading;
    events = run(fight, ROLY.windup - ROLY.locks + 0.05, { moveZ: 1 });
    expect(kinds(events)).toContain('roll');
    expect(foe.heading).toBeCloseTo(line, 5);
    run(fight, ROLY.rollFor, { moveZ: 1 });
    expect(fight.hero.hearts).toBe(HEARTS);
    expect(foe.act).toBe('dizzy');
  });

  it('knocks itself silly on a wall', () => {
    const fight = new Fight(STREET, (x) => (x > 104 ? { dx: 104 - x, dz: 0, nx: -1, nz: 0 } : null), seededRandom(1));
    const foe = put(fight, 2, 3, { act: 'roll', heading: Math.PI / 2 });
    const events = run(fight, 0.4);
    expect(kinds(events)).toContain('crash');
    expect(foe.act).toBe('dizzy');
    expect(foe.lasts).toBe(ROLY.bonked);
  });
});

describe('the Farmer', () => {
  const farmer = () => newFight(undefined, 'farmer');

  it('sweeps everyone in front at once, harder than the Cook', () => {
    const fight = farmer(), foes = [put(fight, 2, 1.4), put(fight, 2.4, 0), put(fight, 2, -1.4)];
    run(fight, 0.3, (f) => ({ attack: f.time < 0.03, aim: { x: 105, z: 50 } }));
    expect(foes.map((f) => f.hearts)).toEqual([1, 1, 1]);
  });

  it('ripples the street: everyone near is thrown up, nearest first', () => {
    const fight = farmer(), near = put(fight, 3, 0), far = put(fight, 6.5, 0.5), beyond = put(fight, 12, 0);
    run(fight, RIPPLE.lands + 0.2, (f) => ({ special: f.time < 0.03, aim: { x: 105, z: 50 } }));
    expect([near.act, far.act]).toEqual(['flung', 'dizzy']);
    run(fight, 0.3);
    expect(far.act).toBe('flung');
    expect(beyond.act).toBe('dizzy');
    expect(fight.ready.special).toBeLessThan(1);
  });

  it('whips up a whirlwind that gathers them in, then bursts', () => {
    const fight = farmer(), foes = [put(fight, 6, 2), put(fight, 1.5, -3), put(fight, 5, -2)];
    const events = run(fight, WHIRL.releases + WHIRL.lasts - 0.1, (f) => ({ area: f.time < 0.03, aim: { x: 105, z: 50 } }));
    // (It leans towards the nearest of them, so measure from where it went.)
    const at = fight.whirl!;
    for (const foe of foes) { expect(foe.act).toBe('whirled'); expect(Math.hypot(foe.x - at.x, foe.z - at.z)).toBeLessThan(2.6); }
    events.push(...run(fight, 1.5));
    expect(events).toContainEqual(expect.objectContaining({ kind: 'whirl-burst', caught: 3 }));
    expect(foes.every((f) => f.hearts < ROLY.hearts)).toBe(true);
  });

  it('barges through the crowd with a shoulder, hitting each once', () => {
    const fight = farmer(), foes = [put(fight, 1.6, 0.6), put(fight, 3, -1)];
    const events = run(fight, DASH.time, { moveX: 1, dash: true });
    expect(kinds(events).filter((k) => k === 'barge')).toHaveLength(2);
    for (const foe of foes) expect(foe.act).toBe('flung');
  });
});

describe('the street joining in', () => {
  const flying = (vx: number, vz: number, more: Partial<Foe> = {}): Partial<Foe> => ({ act: 'flung', y: 0.6, vy: 4, vx, vz, ...more });

  it('bursts the hay, throwing whoever is beside it, and stacks it again', () => {
    const fight = newFight();
    put(fight, 17.5, 0, flying(14, 0));
    const beside = put(fight, 18, 2.2), events = run(fight, 0.5);
    expect(events).toContainEqual(expect.objectContaining({ kind: 'street', on: 'hay', caught: 1 }));
    expect(beside.hearts).toBeLessThan(ROLY.hearts);
    expect(fight.burstHay).toHaveLength(1);
    run(fight, 3);
    expect(fight.burstHay).toHaveLength(0);
  });

  it('boings off a shop front at the nearest enemy', () => {
    const fight = newFight();
    put(fight, 2, 6.5, flying(0, 14));
    const other = put(fight, 6, 3), events = run(fight, 0.9);
    expect(events).toContainEqual(expect.objectContaining({ kind: 'street', on: 'shop' }));
    expect(events).toContainEqual(expect.objectContaining({ kind: 'crash', foe: other, into: 'foe' }));
  });

  it('rings a post, dazing everyone near', () => {
    const walls: Walls = (x, z, r) => { const dx = x - 105, d = Math.abs(dx); return z < 53 && z > 47 && d < r + 0.1 ? { dx: Math.sign(dx) * (r + 0.1 - d), dz: 0, nx: Math.sign(dx) || -1, nz: 0, on: 'post' } : null; };
    const fight = new Fight(STREET, walls, seededRandom(7));
    put(fight, 3, 0, flying(14, 0));
    const near = put(fight, 6.8, 1.5, { act: 'windup', t: 0.1 }), far = put(fight, 13, 0, { act: 'windup', t: 0.1 }), events = run(fight, 0.25);
    expect(events).toContainEqual(expect.objectContaining({ kind: 'street', on: 'post', caught: 1 }));
    expect([near.act, far.act]).toEqual(['dizzy', 'windup']);
  });
});

describe('a Snap', () => {
  it('warns you, then spits three peas you can step aside from', () => {
    for (const aside of [true, false]) {
      const fight = newFight(), foe = put(fight, 7, 0, { kind: 'snap', act: 'walk', t: 2, keeps: 7, hearts: SNAP.hearts });
      const events = run(fight, 2.2, () => (foe.act === 'spit' && aside ? { moveZ: 1 } : {}));
      expect(kinds(events).indexOf('windup')).toBeLessThan(kinds(events).indexOf('spit'));
      expect(kinds(events).filter((k) => k === 'spit')).toHaveLength(SNAP.peas);
      expect(fight.hero.hearts).toBe(aside ? HEARTS : HEARTS - 1);
    }
  });

  it('gets its own peas back if you bat them', () => {
    const fight = newFight(), foe = put(fight, 6, 0, { kind: 'snap', hearts: SNAP.hearts });
    fight.peas.push({ x: 102.2, z: 50, vx: -10, vz: 0, gone: 0, back: false });
    const events = run(fight, 0.8, (f) => ({ attack: f.time < 0.05, aim: { x: foe.x, z: foe.z } }));
    expect(kinds(events)).toEqual(expect.arrayContaining(['batted', 'burst']));
    expect(fight.hero.hearts).toBe(HEARTS);
  });
});

describe('a Drift', () => {
  const floating = (fight: Fight, more: Partial<Foe> = {}) => put(fight, 1.6, 0, { kind: 'drift', act: 'walk', y: DRIFT.floats, hearts: DRIFT.hearts, t: 0, ...more });

  it('is out of reach until it dives, unless you jump for it', () => {
    for (const jump of [false, true]) {
      const fight = newFight(), foe = floating(fight);
      run(fight, 0.5, (f) => ({ jump, attack: f.time > 0.2, aim: { x: foe.x, z: foe.z } }));
      expect(foe.hearts < DRIFT.hearts).toBe(jump);
    }
  });

  it('dives where you were, and is stuck if you have moved', () => {
    for (const moved of [true, false]) {
      const fight = newFight(), foe = floating(fight, { t: 2 });
      const events = run(fight, DRIFT.windup + DRIFT.dive + 0.1, (f) => (moved && f.time > DRIFT.locks + 0.05 ? { moveZ: 1 } : {}));
      expect(kinds(events)).toEqual(expect.arrayContaining(['windup', 'dive', 'bump']));
      expect(foe.act).toBe('stuck');
      expect(foe.y).toBe(0);
      expect(fight.hero.hearts).toBe(moved ? HEARTS : HEARTS - 1);
      run(fight, DRIFT.stuck + 1);
      expect(foe.y).toBeGreaterThan(1.5);
    }
  });
});

describe('the fight', () => {
  it('sends the first of each new kind in first', () => {
    const random = seededRandom(3);
    expect(lineUp(0, random).every((k) => k === 'roly')).toBe(true);
    expect(lineUp(1, random)[0]).toBe('snap');
    expect(lineUp(2, random)[0]).toBe('drift');
    for (const [i, w] of WAVES.entries()) expect(lineUp(i, random)).toHaveLength(inWave(w));
  });

  it('waits for the town to arrive before anyone comes', () => {
    const fight = newFight();
    fight.waiting = true;
    expect(kinds(run(fight, 5))).not.toContain('wave');
    fight.waiting = false;
    expect(kinds(run(fight, 2))).toContain('wave');
  });

  it.each(['cook', 'farmer'] as const)('is a few waves, with nobody ever off the street and never too many out (%s)', (hero) => {
    const fight = newFight(MOST_ON_PHONES, hero);
    let most = 0;
    // A player who runs at the nearest one, swinging, and can't be hurt.
    const events = run(fight, 240, (f) => {
      most = Math.max(most, f.foes.length);
      f.hero.hearts = HEARTS;
      for (const foe of f.foes) if (foe.act !== 'arrive') expect(Math.abs(foe.x - STREET.x)).toBeLessThanOrEqual(STREET.halfLength);
      const near = f.foes.filter((o) => o.act !== 'arrive').sort((a, b) => Math.hypot(a.x - f.hero.x, a.z - f.hero.z) - Math.hypot(b.x - f.hero.x, b.z - f.hero.z))[0];
      if (!near) { const gift = f.gifts[0]; return gift ? { moveX: gift.x - f.hero.x, moveZ: gift.z - f.hero.z } : {}; }
      const dx = near.x - f.hero.x, dz = near.z - f.hero.z, d = Math.hypot(dx, dz);
      return { moveX: dx / d, moveZ: dz / d, attack: d < 3 && mashing(f), special: Math.floor(f.time) % 2 === 0 };
    });
    expect(fight.won).toBe(true);
    expect(events.filter((e) => e.kind === 'wave').length).toBe(WAVES.length);
    expect(fight.burst).toBe(WAVES.reduce((n, w) => n + inWave(w), 0));
    expect(most).toBeLessThanOrEqual(MOST_ON_PHONES);
  });

  it('has no game over: you are helped up and the same wave comes again', () => {
    const fight = newFight();
    run(fight, 3);
    const wave = fight.wave;
    fight.hero.hearts = 1;
    put(fight, 1.2, 0, { act: 'roll' });
    expect(kinds(run(fight, 0.2))).toContain('down');
    const events = run(fight, 6);
    expect(kinds(events)).toEqual(expect.arrayContaining(['up', 'wave']));
    expect(fight.wave).toBe(wave);
    expect(fight.hero.hearts).toBeGreaterThan(0);
  });
});

describe('the spells', () => {
  const cast = (fight: Fight, seconds: number, more: Partial<Wish> = {}) => run(fight, seconds, (f) => ({ ...more, magic: mashing(f) }));
  /** Nobody else comes. */
  const alone = (hero: HeroKind, walls?: Walls) => { const fight = new Fight(STREET, walls ?? (() => null), seededRandom(7), undefined, hero); fight.waiting = true; return fight; };

  it('send six utensils to six different enemies, one after another, wherever they stand', () => {
    const fight = alone('cook'), foes = Array.from({ length: 8 }, (_, i) => put(fight, Math.cos(i * 0.8) * (4 + i * 0.5), Math.sin(i * 0.8) * (4 + i * 0.5)));
    const events = run(fight, DT * 2, { magic: true });
    expect(kinds(events)).toContain('kitchen');
    const all = run(fight, KITCHEN.leaves + KITCHEN.apart * 6 + KITCHEN.flies);
    expect(all.filter((e) => e.kind === 'serve').map((e) => (e.kind === 'serve' ? e.which : -1))).toEqual([0, 1, 2, 3, 4, 5]);
    // The nearest six, each once: the two furthest are left alone, by the utensils at least.
    expect(foes.slice(0, 6).every((f) => f.hearts <= 0)).toBe(true);
    run(fight, 2);
    expect(fight.kitchen).toBeNull();
  });

  it('keep the utensils left over for whoever turns up, then put them away', () => {
    const fight = alone('cook');
    put(fight, 4, 0);
    run(fight, DT * 2, { magic: true });
    expect(kinds(run(fight, 2)).filter((k) => k === 'serve')).toHaveLength(1);
    const late = put(fight, 0, 6);
    expect(kinds(run(fight, 0.6)).filter((k) => k === 'serve')).toHaveLength(1);
    expect(late.hearts).toBeLessThanOrEqual(0);
    run(fight, KITCHEN.lasts);
    expect(fight.kitchen).toBeNull();
  });

  it('grow wheat that throws everyone in front once, nearest first, and nobody behind', () => {
    const fight = alone('farmer'), near = put(fight, 4, 0.5, { hearts: 9 }), far = put(fight, 11, -1.5, { hearts: 9 }), above = put(fight, 7, 0, { kind: 'drift', y: DRIFT.floats, hearts: 9 }), behind = put(fight, -4, 0);
    const events = run(fight, WHEAT.lands + 2, (f) => ({ magic: f.time < DT * 2, aim: { x: STREET.x + 5, z: STREET.z } })), hits = events.flatMap((e) => (e.kind === 'hit' ? [e.foe] : []));
    expect(hits.filter((f) => f === near)).toHaveLength(1);
    expect(hits.indexOf(near)).toBeLessThan(hits.indexOf(above));
    expect(hits.indexOf(above)).toBeLessThan(hits.indexOf(far));
    expect(far.hearts).toBeLessThan(9);
    expect(behind.hearts).toBe(ROLY.hearts);
    run(fight, WHEAT.lasts);
    expect(fight.wheat).toBeNull();
  });

  it('stop growing at their reach', () => {
    const fight = alone('farmer'), beyond = put(fight, WHEAT.reach + 1.5, 0);
    run(fight, WHEAT.lands + 2, { magic: true });
    expect(beyond.hearts).toBe(ROLY.hearts);
  });

  it('turn the wheat to where it catches the most, near where you point', () => {
    const fight = alone('farmer'), crowd = [-0.5, 0, 0.5].map((z) => put(fight, 8, 3 + z * 2, { hearts: 9 })), one = put(fight, 3, -2.5, { hearts: 9 });
    run(fight, WHEAT.lands + 1.5, (f) => ({ magic: f.time < DT * 2, aim: { x: STREET.x + 5, z: STREET.z } }));
    expect(crowd.every((f) => f.hearts < 9)).toBe(true);
    expect(one.hearts).toBe(9);
  });

  it('are ready again after 20 seconds, and not before', () => {
    expect([KITCHEN.recharge, WHEAT.recharge]).toEqual([20, 20]);
    for (const kind of ['cook', 'farmer'] as const) {
      const fight = alone(kind), casts = (events: FightEvent[]) => kinds(events).filter((k) => k === 'kitchen' || k === 'wheat').length;
      expect(casts(cast(fight, 1))).toBe(1);
      expect(fight.ready.magic).toBeLessThan(0.06);
      expect(casts(cast(fight, 18.3))).toBe(0);
      expect(casts(cast(fight, 1.7))).toBe(1);
    }
  });

  it('cannot be knocked out of the hero, and go on by themselves after a dash', () => {
    for (const kind of ['cook', 'farmer'] as const) {
      const fight = alone(kind);
      run(fight, DT * 2, { magic: true });
      expect(fight.hero.act).toBe('magic');
      put(fight, 1.2, 0, { act: 'roll', lasts: 1, vx: -11, heading: -Math.PI / 2 });
      expect(kinds(run(fight, 0.3))).not.toContain('hurt');
    }
    const fight = alone('cook'), foe = put(fight, 6, 0);
    run(fight, DT * 2, { magic: true });
    run(fight, DT, { dash: true, moveZ: 1 });
    expect(fight.hero.act).toBe('dash');
    run(fight, 1.3);
    expect(foe.hearts).toBeLessThanOrEqual(0);
  });
});
