import { describe, expect, it } from 'vitest';
import { HEROES, CANNONBALL, CLOCK, Fight, type Foe, type FightEvent, inWave, JUMP, NO_WISH, placeBlock, pushOffBlock, ROLY, RUNAWAYS, type Site, SNAP, topUnder, VAT, WAVES, Wheel, WHEEL, type Wish } from '../src/invasion/fight';
import { furnish, PLACES, spotIn } from '../src/invasion/places';
import { readFileSync } from 'node:fs';
import { trunksOf } from '../src/streetLightPoles';
import { seededRandom } from '../src/random';

const STREET = { x: 100, z: 50, alongX: 1, alongZ: 0, halfLength: 20, halfWidth: 9 };
const HEARTS = HEROES.cook.hearts;
const DT = 1 / 60;
const newFight = (site: Site = {}, hero: 'cook' | 'farmer' = 'cook') => new Fight(STREET, () => null, seededRandom(7), undefined, hero, site);
function run(fight: Fight, seconds: number, wish: Partial<Wish> | ((f: Fight) => Partial<Wish>) = {}): FightEvent[] {
  const events: FightEvent[] = [];
  for (let t = 0; t < seconds - 1e-9; t += DT) { fight.waiting = true; fight.step(DT, { ...NO_WISH, ...(typeof wish === 'function' ? wish(fight) : wish) }); events.push(...fight.events); }
  return events;
}
function put(fight: Fight, dx: number, dz: number, more: Partial<Foe> = {}): Foe {
  const foe: Foe = { id: 900 + fight.foes.length, kind: 'roly', x: 100 + dx, z: 50 + dz, y: 0, vx: 0, vz: 0, vy: 0, heading: Math.atan2(-dx, -dz), hearts: ROLY.hearts, act: 'dizzy', t: 0, lasts: 99, side: 1, keeps: 3, tangled: false, rolled: 0, hitBy: 0, from: { x: 0, z: 0 }, to: { x: 0, z: 0 }, ...more };
  fight.foes.push(foe);
  return foe;
}
const kinds = (events: FightEvent[]) => events.map((e) => e.kind);
/** Its long side runs along x, `dx` metres up the street. */
const wagon = (dx: number) => placeBlock('wagon', 0, 100 + dx, 50, Math.PI / 2);
/** Stood on whatever's under them. */
const climb = (fight: Fight) => { const h = fight.hero; h.y = h.floor = topUnder(fight.blocks, h.x, h.z); return h; };

describe('things to climb', () => {
  it('keep you out from the side, and let you up with a jump', () => {
    const fight = newFight({ blocks: wagon(4) }), edge = 104 - 1.95;
    run(fight, 1.5, { moveX: 1 });
    expect(fight.hero.x).toBeCloseTo(edge - 0.4, 1);
    expect(fight.hero.y).toBe(0);
    run(fight, 0.6, { moveX: 1, jump: true });
    expect(fight.hero.y).toBe(1);
    // And off the far end again.
    run(fight, 1.2, { moveX: 1 });
    expect(fight.hero.x).toBeGreaterThan(106.5);
    expect(fight.hero.y).toBe(0);
  });

  it('can all be reached by a jump, a step at a time', () => {
    for (const kind of ['hay', 'crates', 'wagon', 'stall'] as const) {
      const tops = placeBlock(kind, 0, 0, 0, 0).map((b) => b.top), highest = JUMP.speed ** 2 / (2 * JUMP.gravity);
      tops.forEach((top, i) => expect(top - (tops[i - 1] ?? 0)).toBeLessThan(highest - 0.3));
    }
  });

  it('push the short way out, whichever way they are turned', () => {
    const [b] = placeBlock('wagon', 0, 0, 0, 0.7), off = pushOffBlock(b, 0.2 * Math.cos(0.7), -0.2 * Math.sin(0.7), 0.4)!;
    expect(Math.hypot(off.dx, off.dz)).toBeCloseTo(0.4 + b.wide - 0.2, 5);
    expect(pushOffBlock(b, off.dx + 0.2 * Math.cos(0.7), off.dz - 0.2 * Math.sin(0.7), 0.399)).toBeNull();
  });

  it('are out of a rolling Roly\'s reach, but it shakes you off', () => {
    const fight = newFight({ blocks: wagon(0) });
    climb(fight);
    put(fight, 4.5, 0, { act: 'roll', heading: -Math.PI / 2 });
    const events = run(fight, 0.8);
    expect(kinds(events)).toEqual(expect.arrayContaining(['crash', 'shaken']));
    expect(kinds(events)).not.toContain('dodged');
    expect(fight.hero.hearts).toBe(HEARTS);
  });

  it('of hay burst under you, all together, and are stacked again once you are clear', () => {
    const fight = newFight({ blocks: placeBlock('hay', 0, 100, 50, Math.PI / 2) });
    climb(fight);
    put(fight, 5, 0, { act: 'roll', heading: -Math.PI / 2 });
    expect(run(fight, 0.8)).toContainEqual(expect.objectContaining({ kind: 'street', on: 'hay' }));
    expect(fight.hero.y).toBe(0);
    expect(fight.blocks.every((b) => b.gone > 0)).toBe(true);
    fight.foes = [];
    run(fight, 8);
    expect(fight.blocks.every((b) => b.gone > 0)).toBe(true);
    run(fight, 1, { moveZ: 1 });
    expect(fight.blocks.every((b) => b.gone <= 0)).toBe(true);
  });

  it('stop peas aimed at someone behind them, but a Snap aims up at someone on top', () => {
    const spitting: Partial<Foe> = { kind: 'snap', act: 'walk', t: 2, keeps: 7, hearts: SNAP.hearts };
    const behind = newFight({ blocks: placeBlock('crates', 0, 101.6, 50, 0) });
    put(behind, 7.5, 0.55, spitting);
    expect(kinds(run(behind, 2.4))).toContain('splat-pea');
    expect(behind.hero.hearts).toBe(HEARTS);
    const top = newFight({ blocks: wagon(0) });
    climb(top);
    put(top, 7.5, 0, spitting);
    run(top, 2.4);
    expect(top.hero.hearts).toBeLessThan(HEARTS);
  });

  it('are where a Drift dives, if you are up there', () => {
    const fight = newFight({ blocks: wagon(0) });
    climb(fight);
    const foe = put(fight, 1.4, 0, { kind: 'drift', act: 'walk', y: 2.2, t: 2, hearts: 2 });
    run(fight, 1.3);
    expect([foe.act, foe.y]).toEqual(['stuck', 1]);
    expect(fight.hero.hearts).toBe(HEARTS - 1);
  });

  it('make for a cannonball: a jump off one bowls them over, a jump from the street does not', () => {
    for (const high of [true, false]) {
      const fight = newFight({ blocks: high ? wagon(0) : [] });
      climb(fight);
      const near = put(fight, 3.6, 0), events = run(fight, 0.95, (f) => ({ moveX: 1, jump: f.time < 0.05 }));
      const down = events.find((e) => e.kind === 'touchdown');
      expect(down?.kind === 'touchdown' && down.hard).toBe(high);
      expect(near.hearts < ROLY.hearts).toBe(high);
    }
    expect(CANNONBALL.from).toBeGreaterThan(JUMP.speed ** 2 / (2 * JUMP.gravity));
  });

  it('never keep someone who is knocked on to them', () => {
    const fight = newFight({ blocks: wagon(5) }), foe = put(fight, 1, 0, { act: 'flung', y: 1, vy: 6, vx: 11, lasts: 1 });
    run(fight, 3);
    expect(foe.y).toBe(0);
    expect(topUnder(fight.blocks, foe.x, foe.z)).toBe(0);
  });
});

describe('slopes', () => {
  // Down towards +x, one in five.
  const hill = (x: number) => -0.2 * x;

  it('carry a Roly and whoever is knocked further down than up', () => {
    const went = (heading: number, act: 'roll' | 'flung') => {
      const fight = newFight({ ground: hill }), foe = put(fight, 0, 6, { act: act === 'roll' ? 'windup' : 'dizzy', kind: 'roly', t: ROLY.locks - 0.02, heading });
      fight.hero.x = 100 + Math.sin(heading) * (act === 'roll' ? 5 : -1.2); fight.hero.z = 56;
      const events = run(fight, act === 'roll' ? 1.1 : 1.5, (f) => (act === 'roll' ? { moveZ: -1 } : { attack: Math.round(f.time / DT) % 2 === 0, aim: { x: foe.x, z: foe.z } }));
      const burst = events.find((e) => e.kind === 'burst');
      return Math.abs((burst?.kind === 'burst' ? burst.x : foe.x) - 100);
    };
    for (const act of ['roll', 'flung'] as const) expect(went(Math.PI / 2, act), act).toBeGreaterThan(went(-Math.PI / 2, act) * 1.3);
  });

  it('roll a cheese wheel off, and bring it back if it is sent up', () => {
    const down = new Wheel({ x: 90, z: 50 }, 0), up = new Wheel({ x: 105, z: 50 }, 0), fight = newFight({ ground: hill, wheels: [down, up] });
    fight.hero.z = 57;
    down.send(1, 0, 6); up.send(-1, 0, 6);
    run(fight, 0.8);
    expect(down.vx).toBeGreaterThan(6);
    run(fight, 1.2);
    expect(up.vx).toBeGreaterThan(0);
  });
});

describe('a Snap', () => {
  const crates = () => placeBlock('crates', 0, 107, 50, 0);
  const snap: Partial<Foe> = { kind: 'snap', act: 'walk', hearts: SNAP.hearts, keeps: 7, rests: 0 };

  it('climbs the top step of something near, and spits down at you from there', () => {
    const fight = newFight({ blocks: crates() }), foe = put(fight, 8.5, 2.5, { ...snap }), hearts = fight.hero.hearts, events = run(fight, 0.7);
    expect(kinds(events)).toContain('climb');
    expect([foe.y, foe.act, foe.perch]).toEqual([1.3, 'walk', 0]);
    expect(kinds(run(fight, 3))).toContain('spit');
    expect(foe.y).toBe(1.3);
    expect(fight.hero.hearts).toBeLessThan(hearts);
  });

  it('leaves it alone when you are close to it, or another is up there', () => {
    const close = newFight({ blocks: crates() });
    close.hero.x = 105;
    put(close, 8.5, 2.5, { ...snap });
    expect(kinds(run(close, 0.3))).not.toContain('climb');
    const two = newFight({ blocks: crates() });
    put(two, 8.5, 2.5, { ...snap }); put(two, 8.5, -2.5, { ...snap });
    expect(kinds(run(two, 1)).filter((k) => k === 'climb')).toHaveLength(1);
  });

  it('comes down when hay bursts under it, and when crates are rammed', () => {
    for (const kind of ['hay', 'crates'] as const) {
      const fight = newFight({ blocks: placeBlock(kind, 0, 107, 50, 0) });
      const foe = put(fight, 8.5, 2.5, { ...snap, hearts: 5 });
      run(fight, 0.7);
      expect(foe.y).toBeGreaterThan(1);
      put(fight, 3, 0, { act: 'roll', heading: Math.PI / 2 });
      expect(kinds(run(fight, 1.2)), kind).toContain('toppled');
      expect(foe.y).toBeLessThan(0.5);
    }
  });
});

describe('a Roly on a hill', () => {
  it('goes round uphill of you before it charges, and just comes at you on the flat', () => {
    // Up is towards -x; it starts below.
    const rolls = (site: Site) => { const fight = newFight(site), foe = put(fight, 4.5, 0.6, { act: 'walk', id: 901 }); let at = NaN; run(fight, 6, (f) => { if (f.foes[0]?.act === 'windup' && Number.isNaN(at)) at = f.foes[0].x - f.hero.x; return {}; }); void foe; return at; };
    expect(rolls({ ground: (x) => -0.2 * x })).toBeLessThan(0);
    expect(rolls({})).toBeGreaterThan(0);
  });
});

describe('a stall', () => {
  it('bounces you high enough to come down as a cannonball', () => {
    const fight = newFight({ blocks: placeBlock('stall', 0, 103.4, 50, 0) });
    let highest = 0;
    const events = run(fight, 2.6, (f) => { highest = Math.max(highest, f.hero.y); return { moveX: 1, jump: f.time < 0.05 }; });
    expect(kinds(events)).toContain('bounced');
    expect(highest).toBeGreaterThan(3.5);
    expect(events).toContainEqual(expect.objectContaining({ kind: 'touchdown', hard: true }));
  });
});

describe('something coming right through', () => {
  /** In the second wave, with the horn about to go. */
  const about = (runaway: 'wagon' | 'combine', more: Site = {}) => {
    const fight = newFight({ runaway, waves: [WAVES[0], WAVES[0]], ...more });
    fight.wave = 1; (fight as unknown as { rest: number }).rest = 0; fight.runaway!.next = 0.05;
    return fight;
  };

  it('warns first, then bowls over everyone in its way, you too', () => {
    const fight = about('wagon'), foe = put(fight, 5, 0), aside = put(fight, 5, 5);
    const first = run(fight, RUNAWAYS.wagon.warns);
    expect(kinds(first)).toContain('runaway-coming');
    expect(kinds(first)).not.toContain('hurt');
    const then = run(fight, 5);
    expect(kinds(then)).toEqual(expect.arrayContaining(['runaway', 'hurt']));
    expect(kinds(then).filter((k) => k === 'hurt')).toHaveLength(1);
    expect(foe.hearts).toBeLessThanOrEqual(0);
    expect(aside.hearts).toBe(ROLY.hearts);
    expect(fight.runaway!.state).toBe('waiting');
  });

  it.each(['wagon', 'combine'] as const)('can be walked clear of in time (%s)', (kind) => {
    for (const hero of ['cook', 'farmer'] as const) {
      const fight = new Fight(STREET, () => null, seededRandom(7), undefined, hero, { runaway: kind });
      fight.wave = 1; (fight as unknown as { rest: number }).rest = 0; fight.runaway!.next = 0.05;
      // (Half a second to notice.)
      const events = run(fight, 12, (f) => ({ moveZ: f.time > 0.6 && f.runaway!.state !== 'waiting' ? 1 : 0 }));
      expect(kinds(events)).toContain('runaway');
      expect(kinds(events)).not.toContain('hurt');
    }
  });

  it('bursts hay, but keeps clear of what it can’t go through', () => {
    const hay = about('combine', { blocks: placeBlock('hay', 0, 108, 50, 0) });
    run(hay, 9);
    expect(hay.runaway!.met.size).toBeGreaterThan(0);
    const crates = about('combine', { blocks: placeBlock('crates', 0, 108, 50, 0) });
    run(crates, 0.2);
    expect(Math.abs(crates.runaway!.from.z - 50)).toBeGreaterThan(RUNAWAYS.combine.wide);
  });

  it('never comes in the first wave', () => {
    const fight = newFight({ runaway: 'wagon' });
    (fight as unknown as { rest: number }).rest = 0;
    expect(kinds(run(fight, 40))).not.toContain('runaway-coming');
  });
});

describe('a cheese wheel', () => {
  it('is sent off by a bonk, bowls them over, breaks at the end, and comes back', () => {
    const wheel = new Wheel({ x: 101.5, z: 50 }, 0), fight = newFight({ wheels: [wheel] }), foes = [put(fight, 6, 0.2), put(fight, 10, -0.3)];
    const events = run(fight, 4, (f) => ({ attack: f.time < 0.03, aim: { x: 110, z: 50 } }));
    expect(kinds(events).filter((k) => k === 'wheel')).toHaveLength(1);
    expect(kinds(events)).toContain('wheel-broke');
    for (const f of foes) expect(f.hearts).toBeLessThan(ROLY.hearts);
    expect(wheel.state).toBe('gone');
    expect(fight.hero.hearts).toBe(HEARTS);
    run(fight, WHEEL.again);
    expect(wheel.state).toBe('waiting');
  });

  it('is sent off by someone knocked into it, too', () => {
    const wheel = new Wheel({ x: 104, z: 50 }, 0), fight = newFight({ wheels: [wheel] });
    put(fight, 1.5, 0, { act: 'flung', y: 0.6, vy: 3, vx: 13 });
    expect(kinds(run(fight, 0.5))).toContain('wheel');
  });
});

it('knows every real tree on Bryan Hall’s lawn', () => {
  const { trees } = JSON.parse(readFileSync('public/data/trees.json', 'utf8')) as { trees: number[] }, { arena: a, trees: known } = PLACES.campus;
  const inside = trunksOf(trees).filter(({ x, z }) => { const dx = x - a.x, dz = z - a.z; return Math.abs(dx * a.alongX + dz * a.alongZ) < a.halfLength && Math.abs(-dx * a.alongZ + dz * a.alongX) < a.halfWidth; });
  expect(inside).toHaveLength(known!.length);
  for (const [l, w] of known!) { const at = spotIn(a, l, w); expect(inside.some((t) => Math.hypot(t.x - at.x, t.z - at.z) < 0.2)).toBe(true); }
});

describe('the clock tower', () => {
  /** A fight with the clock about to start ticking, the tower 9 metres past the far end. */
  const below = (site: Site = {}, hero: 'cook' | 'farmer' = 'cook') => {
    const fight = newFight({ tower: 9, ...site }, hero);
    fight.wave = 1; (fight as unknown as { rest: number }).rest = 0; fight.clock!.next = 0.05;
    return fight;
  };
  const count = (events: FightEvent[], kind: string) => kinds(events).filter((k) => k === kind).length;
  /** Whether a ring is nearly at the hero. */
  const nearly = (f: Fight) => f.clock!.rings.some(({ r }) => { const gap = Math.hypot(f.hero.x - f.clock!.tower.x, f.hero.z - f.clock!.tower.z) - r; return gap > 0 && gap < 3; });

  it('ticks, then strikes three, and is quiet for a while', () => {
    const fight = below(), early = run(fight, CLOCK.warns), then = run(fight, 9);
    expect(count(early, 'ticking')).toBe(1);
    expect(count(early, 'strikes')).toBe(0);
    expect(count(then, 'strikes')).toBe(CLOCK.strokes);
    expect(count(then, 'hurt')).toBeGreaterThan(0);
    expect(fight.clock!.state).toBe('waiting');
    expect(fight.clock!.next).toBeGreaterThan(8);
  });

  it.each(['cook', 'farmer'] as const)('can be jumped every time (%s)', (hero) => {
    const events = run(below({}, hero), 12, (f) => ({ jump: nearly(f) && Math.round(f.time / DT) % 2 === 0 }));
    expect(count(events, 'strikes')).toBe(CLOCK.strokes);
    expect(count(events, 'hurt')).toBe(0);
    expect(count(events, 'dodged')).toBe(CLOCK.strokes);
  });

  it('does nothing to you up on something', () => {
    const fight = below({ blocks: wagon(0) });
    climb(fight);
    expect(count(run(fight, 12), 'hurt')).toBe(0);
  });

  it('bowls over whoever’s on the ground, away from the tower, and passes under a Drift', () => {
    const fight = below(), foe = put(fight, 8, 3), drift = put(fight, 4, -4, { kind: 'drift', y: 2.2 });
    const thrown = () => { run(fight, DT); return foe.hearts < ROLY.hearts; };
    for (let t = 0; t < 8 && !thrown(); t += DT);
    expect(foe.vx).toBeLessThan(-5);
    expect(drift.hearts).toBe(ROLY.hearts);
  });

  it('never strikes in the first wave', () => {
    const fight = newFight({ tower: 9 });
    (fight as unknown as { rest: number }).rest = 0;
    expect(count(run(fight, 40), 'ticking')).toBe(0);
  });
});

it('has the park’s lawn clear of every real tree', () => {
  const { trees } = JSON.parse(readFileSync('public/data/trees.json', 'utf8')) as { trees: number[] }, { arena: a } = PLACES.park;
  expect(trunksOf(trees).filter(({ x, z }) => { const dx = x - a.x, dz = z - a.z; return Math.abs(dx * a.alongX + dz * a.alongZ) < a.halfLength && Math.abs(-dx * a.alongZ + dz * a.alongX) < a.halfWidth; })).toEqual([]);
});

describe('the vat of chili', () => {
  const count = (events: FightEvent[], kind: string) => kinds(events).filter((k) => k === kind).length;
  /** A fight with a vat 6 metres along, about to rumble. */
  const beside = (hero: 'cook' | 'farmer' = 'cook') => {
    const fight = newFight({ vat: { x: 106, z: 50 } }, hero);
    fight.wave = 1; (fight as unknown as { rest: number }).rest = 0; fight.vat!.next = 0.05;
    return fight;
  };

  it('can’t be walked through', () => {
    const fight = newFight({ vat: { x: 106, z: 50 } });
    run(fight, 2, { moveX: 1 });
    expect(Math.hypot(fight.hero.x - 106, fight.hero.z - 50)).toBeGreaterThan(VAT.r + 0.35);
  });

  it('is the end of anyone knocked into it, however many hearts they have, and has those near slipping', () => {
    const fight = newFight({ vat: { x: 106, z: 50 } }), foe = put(fight, 2.5, 0, { hearts: 9, act: 'flung', y: 0.6, vy: 3, vx: 13 }), near = put(fight, 6, 2.6), far = put(fight, 14, 0);
    const events = run(fight, 0.4);
    expect(count(events, 'in-the-vat')).toBe(1);
    expect(count(events, 'burst')).toBe(1);
    expect(fight.foes).not.toContain(foe);
    expect(near.act).toBe('skid');
    expect(far.act).toBe('dizzy');
  });

  it('takes a Roly that charges straight into it', () => {
    const fight = newFight({ vat: { x: 106, z: 50 } });
    put(fight, 2, 0, { act: 'roll', heading: Math.PI / 2 });
    expect(count(run(fight, 1), 'in-the-vat')).toBe(1);
  });

  it('marks where its dollops will land, well before they do, and leaves room between them', () => {
    const fight = beside(), first = run(fight, VAT.warns), { dollops } = fight.vat!;
    expect(count(first, 'rumbling')).toBe(1);
    expect(count(first, 'dollop')).toBe(0);
    expect(dollops).toHaveLength(VAT.dollops);
    for (const d of dollops) {
      expect(Math.hypot(d.x - 106, d.z - 50)).toBeGreaterThan(VAT.r + VAT.wide);
      for (const o of dollops) if (o !== d) expect(Math.hypot(d.x - o.x, d.z - o.z)).toBeGreaterThan(VAT.wide * 2 + 0.9);
    }
    expect(count(run(fight, 3), 'dollop')).toBe(VAT.dollops);
    run(fight, VAT.lasts);
    expect(fight.vat!.state).toBe('waiting');
    expect(fight.vat!.next).toBeGreaterThan(8);
  });

  it.each(['cook', 'farmer'] as const)('can be walked clear of, and costs one heart if you stay put (%s)', (hero) => {
    // (Away from the nearest dollop, half a second after the marks show.)
    const away = (f: Fight) => { const [d] = [...f.vat!.dollops].sort((p, q) => Math.hypot(p.x - f.hero.x, p.z - f.hero.z) - Math.hypot(q.x - f.hero.x, q.z - f.hero.z)), dx = d ? f.hero.x - d.x : 0, dz = d ? f.hero.z - d.z : 0, off = Math.hypot(dx, dz); return f.vat!.t > 0.5 && d && off < VAT.wide + 0.25 ? { moveX: off > 0.05 ? dx / off : 0, moveZ: off > 0.05 ? dz / off : 1 } : {}; };
    expect(count(run(beside(hero), 6, away), 'hurt')).toBe(0);
    expect(count(run(beside(hero), 6), 'hurt')).toBe(1);
  });

  it('bowls over whoever a dollop lands on, and has anyone who treads in the puddle skidding', () => {
    const fight = beside(), under = put(fight, -8, 3);
    run(fight, VAT.warns + 0.1);
    expect(fight.vat!.dollops.some((d) => Math.hypot(d.x - 92, d.z - 53) < 0.1)).toBe(true);
    run(fight, VAT.flies + VAT.every * 2);
    expect(under.hearts).toBeLessThan(ROLY.hearts);
    fight.foes = [];
    const { x, z } = fight.vat!.dollops[0], late = put(fight, x - 100, z - 50);
    run(fight, DT * 2);
    expect(late.act).toBe('skid');
  });

  it('never boils over in the first wave', () => {
    const fight = newFight({ vat: { x: 106, z: 50 } });
    (fight as unknown as { rest: number }).rest = 0;
    expect(count(run(fight, 40), 'rumbling')).toBe(0);
  });
});

describe.each(Object.values(PLACES))('$name', (place) => {
  it('gets harder wave by wave, and brings in one new kind at a time', () => {
    const { waves } = place;
    for (let i = 1; i < waves.length; i++) { expect(inWave(waves[i])).toBeGreaterThan(inWave(waves[i - 1])); expect(waves[i].attackers).toBeGreaterThanOrEqual(waves[i - 1].attackers); }
    expect(inWave(waves[0])).toBeGreaterThanOrEqual(inWave(WAVES[0]));
  });

  it('keeps everything inside, apart, and clear of where you start', () => {
    const { blocks, wheels, vat } = furnish(place), a = place.arena, start = spotIn(a, 0, 0);
    const inside = (x: number, z: number, spare: number) => { const dx = x - a.x, dz = z - a.z; return Math.abs(dx * a.alongX + dz * a.alongZ) < a.halfLength - spare && Math.abs(-dx * a.alongZ + dz * a.alongX) < a.halfWidth - spare; };
    for (const b of blocks) {
      for (const l of [-1, 1]) for (const w of [-1, 1]) expect(inside(b.x + l * b.long * b.alongX + w * b.wide * b.alongZ, b.z + l * b.long * b.alongZ - w * b.wide * b.alongX, 0.2)).toBe(true);
      expect(pushOffBlock(b, start.x, start.z, 1.6)).toBeNull();
      for (const w of wheels) expect(pushOffBlock(b, w.x, w.z, WHEEL.r + 0.5)).toBeNull();
      // Room to walk between any two.
      for (const o of blocks) if (o.pile !== b.pile) for (const l of [-1, 0, 1]) for (const w of [-1, 0, 1]) expect(pushOffBlock(o, b.x + l * b.long * b.alongX + w * b.wide * b.alongZ, b.z + l * b.long * b.alongZ - w * b.wide * b.alongX, 1)).toBeNull();
    }
    if (vat) {
      expect(inside(vat.x, vat.z, VAT.r + 1.5)).toBe(true);
      for (const s of [...wheels, start]) expect(Math.hypot(s.x - vat.x, s.z - vat.z)).toBeGreaterThan(VAT.r + 2);
      for (const b of blocks) expect(pushOffBlock(b, vat.x, vat.z, VAT.r + 1)).toBeNull();
    }
    for (const w of wheels) { expect(inside(w.x, w.z, 1)).toBe(true); expect(Math.hypot(w.x - start.x, w.z - start.z)).toBeGreaterThan(3); }
  });

  it('stands nothing in its trees, and leaves you clear of them', () => {
    const { blocks, wheels } = furnish(place), a = place.arena;
    for (const t of (place.trees ?? []).map(([l, w]) => spotIn(a, l, w))) {
      for (const b of blocks) expect(pushOffBlock(b, t.x, t.z, 1.6)).toBeNull();
      for (const s of [...wheels, spotIn(a, 0, 0)]) expect(Math.hypot(s.x - t.x, s.z - t.z)).toBeGreaterThan(2);
    }
  });

  it.each(['cook', 'farmer'] as const)('can be won, with nobody ever stuck in anything (%s)', (hero) => {
    const site = furnish(place), a = place.arena, fight = new Fight(a, () => null, seededRandom(4), undefined, hero, { ...site, waves: place.waves, runaway: place.runaway, tower: place.tower, ground: (x, z) => 0.15 * ((x - a.x) * a.alongX + (z - a.z) * a.alongZ) });
    let stuck = 0;
    for (let t = 0; t < 300 && !fight.won; t += DT) {
      const h = fight.hero, foe = fight.foes.filter((f) => f.act !== 'arrive').sort((p, q) => Math.hypot(p.x - h.x, p.z - h.z) - Math.hypot(q.x - h.x, q.z - h.z))[0], to = fight.gifts[0] ?? foe;
      h.hearts = HEARTS;
      const dx = to ? to.x - h.x : 0, dz = to ? to.z - h.z : 0, round = Math.floor(t) % 4 === 0;
      fight.step(DT, { ...NO_WISH, moveX: round ? dz : dx, moveZ: round ? -dx : dz, attack: !!foe && Math.hypot(dx, dz) < 3 && Math.round(t / DT) % 2 === 0, jump: Math.floor(t * 2) % 9 === 0 });
      for (const f of fight.foes) if (f.act === 'walk' && f.kind !== 'drift') for (const b of fight.blocks) if (f.y < b.top - 0.4 && pushOffBlock(b, f.x, f.z, 0.1)) stuck++;
      for (const g of fight.gifts) if (topUnder(fight.blocks, g.x, g.z)) stuck++;
      if (!Number.isFinite(h.x + h.y + h.z)) throw new Error('lost the hero');
    }
    expect(stuck).toBe(0);
    expect(fight.won).toBe(true);
  });
});
