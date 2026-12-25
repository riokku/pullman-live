import { describe, expect, it } from 'vitest';
import { type Arena, DASH, ESPRESSO, Fight, type Foe, type FightEvent, type GiftKind, GIFTS, HEARTS, JUMP, MOST_ON_PHONES, NO_WISH, PEAS, ROLY, SOUP, SWINGS, WAVES, type Wish } from '../src/invasion/fight';
import { LID } from '../src/invasion/lid';
import { seededRandom } from '../src/random';

const STREET: Arena = { x: 100, z: 50, alongX: 1, alongZ: 0, halfLength: 20, halfWidth: 9 };
const DT = 1 / 60;

function newFight(most?: number): Fight { return new Fight(STREET, () => null, seededRandom(7), most); }
/** Runs for a while, giving back everything that happened. */
function run(fight: Fight, seconds: number, wish: Partial<Wish> | ((f: Fight) => Partial<Wish>) = {}): FightEvent[] {
  const events: FightEvent[] = [];
  for (let t = 0; t < seconds - 1e-9; t += DT) { fight.step(DT, { ...NO_WISH, ...(typeof wish === 'function' ? wish(fight) : wish) }); events.push(...fight.events); }
  return events;
}
/** A Roly standing `dx`, `dz` from the hero, with no wave going on. */
function put(fight: Fight, dx: number, dz: number, more: Partial<Foe> = {}): Foe {
  const { x, z } = fight.hero;
  const foe: Foe = { id: 900 + fight.foes.length, x: x + dx, z: z + dz, y: 0, vx: 0, vz: 0, vy: 0, heading: Math.atan2(-dx, -dz), hearts: ROLY.hearts, act: 'dizzy', t: 0, lasts: 99, side: 1, keeps: 3, tangled: false, rolled: 0, hitBy: 0, from: { x: 0, z: 0 }, to: { x: 0, z: 0 }, ...more };
  fight.foes.push(foe);
  return foe;
}
const kinds = (events: FightEvent[]) => events.map((e) => e.kind);

describe('the dash', () => {
  it('goes the way you push, and comes back quickly', () => {
    const fight = newFight(), from = fight.hero.x;
    run(fight, DASH.time, { moveX: 1, dash: true });
    expect(fight.hero.x - from).toBeGreaterThan(DASH.speed * DASH.time * 0.85);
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
    const events = run(fight, 1.4, { attack: true });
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
    for (let i = 0; i < 90 && back.hearts === 9; i++) { front.x = back.x = fight.hero.x; front.z = fight.hero.z + 1.4; back.z = fight.hero.z - 1.6; run(fight, DT, { attack: true, aim: { x: front.x, z: front.z } }); }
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
  const cleared = () => { const fight = newFight(); run(fight, 1.7); while (fight.fighting) { fight.foes = []; run(fight, DT); (fight as unknown as { toCome: number }).toCome = 0; } return fight; };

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

describe('the fight', () => {
  it('waits for the town to arrive before anyone comes', () => {
    const fight = newFight();
    fight.waiting = true;
    expect(kinds(run(fight, 5))).not.toContain('wave');
    fight.waiting = false;
    expect(kinds(run(fight, 2))).toContain('wave');
  });

  it('is three waves, with nobody ever off the street and never too many out', () => {
    const fight = newFight(MOST_ON_PHONES);
    let most = 0;
    // A player who runs at the nearest one, swinging, and can't be hurt.
    const events = run(fight, 240, (f) => {
      most = Math.max(most, f.foes.length);
      f.hero.hearts = HEARTS;
      for (const foe of f.foes) if (foe.act !== 'arrive') expect(Math.abs(foe.x - STREET.x)).toBeLessThanOrEqual(STREET.halfLength);
      const near = f.foes.filter((o) => o.act !== 'arrive').sort((a, b) => Math.hypot(a.x - f.hero.x, a.z - f.hero.z) - Math.hypot(b.x - f.hero.x, b.z - f.hero.z))[0];
      if (!near) { const gift = f.gifts[0]; return gift ? { moveX: gift.x - f.hero.x, moveZ: gift.z - f.hero.z } : {}; }
      const dx = near.x - f.hero.x, dz = near.z - f.hero.z, d = Math.hypot(dx, dz);
      return { moveX: dx / d, moveZ: dz / d, attack: d < 3 };
    });
    expect(fight.won).toBe(true);
    expect(events.filter((e) => e.kind === 'wave').length).toBe(WAVES.length);
    expect(fight.burst).toBe(WAVES.reduce((n, w) => n + w.rolys, 0));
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
