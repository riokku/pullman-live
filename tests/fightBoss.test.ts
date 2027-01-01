import { describe, expect, it } from 'vitest';
import { CLEVER, Fight, type FightEvent, FLOP, HEROES, type HeroKind, NO_WISH, PALOUSE, placeBlock, type Site, SNEEZE, STOMP, type Wish } from '../src/invasion/fight';
import { furnish, PLACES } from '../src/invasion/places';
import { seededRandom } from '../src/random';

const STREET = { x: 100, z: 50, alongX: 1, alongZ: 0, halfLength: 20, halfWidth: 9 };
const DT = 1 / 60;
const kinds = (events: FightEvent[]) => events.map((e) => e.kind);
function run(fight: Fight, seconds: number, wish: (f: Fight) => Partial<Wish> = () => ({})): FightEvent[] {
  const events: FightEvent[] = [];
  for (let t = 0; t < seconds - 1e-9; t += DT) { fight.step(DT, { ...NO_WISH, ...wish(fight) }); events.push(...fight.events); }
  return events;
}
/** Past the waves, with Old Palouse stood so far up the street and nothing on his mind. */
function facing(away = 5, site: Site = {}, hero: HeroKind = 'cook') {
  const fight = new Fight(STREET, () => null, seededRandom(7), undefined, hero, { boss: true, ...site });
  fight.wave = fight.waves.length;
  (fight as unknown as { rest: number }).rest = 0.01;
  const events = run(fight, 0.1), boss = fight.boss!, foe = boss.foe!;
  Object.assign(foe, { x: 100 + away, z: 50, y: 0, act: 'walk', t: 0, heading: -Math.PI / 2 });
  return { fight, boss, foe, events };
}
/** Has him start a move now. */
const about = (b: ReturnType<typeof facing>, move: 'stomp' | 'flop' | 'sneeze') => { b.boss.move = move; Object.assign(b.foe, { act: 'windup', t: 0, to: { x: 100, z: 50 } }); };
const bonk = (f: Fight, damage: number) => (f as unknown as { blow: (...a: unknown[]) => void }).blow(f.boss!.foe, 1, 0, damage, 5);

describe('Old Palouse', () => {
  it('comes after the last wave, once you have all your hearts back', () => {
    const fight = new Fight(STREET, () => null, seededRandom(3), undefined, 'cook', { boss: true, waves: [{ roly: 1, snap: 0, drift: 0, most: 1, attackers: 1 }] });
    fight.hero.hearts = 1;
    const events = run(fight, 12, (f) => { for (const o of f.foes) if (o.kind === 'roly' && o.act === 'walk') o.hearts = -100; return {}; });
    expect(kinds(events)).toEqual(expect.arrayContaining(['cleared', 'boss', 'boss-lands']));
    expect(kinds(events)).not.toContain('won');
    expect(kinds(events)).not.toContain('offer');
    expect(fight.boss!.foe).not.toBeNull();
    expect(events.findIndex((e) => e.kind === 'hurt')).toSatisfy((i: number) => i < 0 || i > events.findIndex((e) => e.kind === 'boss'));
  });

  it('leaves a fight without him as it was', () => {
    const fight = new Fight(STREET, () => null, seededRandom(3), undefined, 'cook', { waves: [{ roly: 1, snap: 0, drift: 0, most: 1, attackers: 1 }] });
    expect(kinds(run(fight, 6, (f) => { for (const o of f.foes) o.hearts = -100; return {}; }))).toContain('won');
  });

  it('sends out a ring you can jump, and that hurts if you don’t', () => {
    const still = facing(), jumps = facing();
    about(still, 'stomp'); about(jumps, 'stomp');
    expect(kinds(run(still.fight, 2))).toContain('hurt');
    const events = run(jumps.fight, 2, (f) => { const s = f.boss!.shocks[0]; return { jump: !!s && Math.hypot(f.hero.x - s.x, f.hero.z - s.z) - s.r < 1.5 }; });
    expect(events).toContainEqual({ kind: 'dodged', over: true });
    expect(kinds(events)).not.toContain('hurt');
  });

  it('stomps once more each time he gets crosser', () => {
    for (const temper of [0, 1, 2]) {
      const b = facing(12);
      b.boss.temper = temper;
      about(b, 'stomp');
      expect(kinds(run(b.fight, 1.2 + temper * STOMP.apart)).filter((k) => k === 'boss-stomps')).toHaveLength(temper + 1);
    }
  });

  it.each(['cook', 'farmer'] as const)('can be walked out from under, even when he’s furious (%s)', (hero) => {
    const b = facing(5, {}, hero), start = HEROES[hero].hearts;
    b.boss.temper = 2;
    about(b, 'flop');
    // From the moment he stops following you.
    const events = run(b.fight, 2, () => ({ moveZ: b.foe.act === 'flop' || (b.foe.act === 'windup' && b.foe.t >= b.boss.winds * FLOP.locks) ? 1 : 0 }));
    expect(kinds(events)).toContain('boss-flops');
    expect(b.fight.hero.hearts).toBe(start);
  });

  it('lands on you if you stay put, even up on a wagon, and flattens hay', () => {
    const b = facing(5);
    about(b, 'flop');
    expect(kinds(run(b.fight, 2))).toEqual(expect.arrayContaining(['boss-flops', 'hurt']));
    const up = facing(6, { blocks: [...placeBlock('wagon', 0, 100, 50, 0), ...placeBlock('hay', 1, 100, 53, Math.PI / 2)] });
    up.fight.hero.y = up.fight.hero.floor = 1;
    about(up, 'flop');
    expect(kinds(run(up.fight, 2))).toContain('hurt');
    expect(up.fight.blocks.filter((x) => x.kind === 'hay').every((x) => x.gone > 0)).toBe(true);
  });

  it('feels it twice as much when he’s stuck on his front', () => {
    const { fight, foe } = facing();
    bonk(fight, 2);
    expect(foe.hearts).toBe(PALOUSE.hearts - 2);
    foe.act = 'stuck';
    bonk(fight, 2);
    expect(foe.hearts).toBe(PALOUSE.hearts - 6);
  });

  it('sneezes out Rolys, and feels one knocked back into him', () => {
    const b = facing(6);
    about(b, 'sneeze');
    run(b.fight, 1.4);
    const rolys = b.fight.foes.filter((f) => f.kind === 'roly');
    expect(rolys).toHaveLength(SNEEZE.rolys);
    const before = b.foe.hearts, [roly] = rolys;
    b.fight.foes = [b.foe, roly];
    Object.assign(b.foe, { act: 'stomp', t: 0, vx: 0, vz: 0 });
    Object.assign(roly, { x: b.foe.x - 3.2, z: b.foe.z, y: 0.4, act: 'flung', t: 0, vx: 14, vz: 0, vy: 3, hearts: 1 });
    run(b.fight, 0.3);
    expect(b.foe.hearts).toBe(before - CLEVER.foe);
    expect(roly.vx).toBeLessThan(0);
  });

  it('is never thrown about, whatever hits him', () => {
    for (const hero of ['cook', 'farmer'] as const) {
      const { fight, foe, boss } = facing(3.2, {}, hero), allowed = ['arrive', 'walk', 'windup', 'roar', 'stomp', 'flop', 'stuck', 'sneeze'];
      let least = Infinity;
      run(fight, 14, (f) => { expect(allowed).toContain(foe.act); least = Math.min(least, boss.left); f.hero.hearts = 5; const n = Math.floor(f.time * 60); return { attack: n % 2 === 0, special: n % 40 === 0, area: n % 50 === 0, magic: n % 60 === 0 }; });
      expect(least).toBeLessThan(0.9);
    }
  });

  it('gets crosser at each third, and starts from there if you have to sit down', () => {
    const { fight, foe, boss } = facing();
    bonk(fight, PALOUSE.hearts / 3 + 1);
    expect(boss.temper).toBe(1);
    expect(foe.act).toBe('roar');
    fight.hero.hearts = 1; fight.hero.safe = 0;
    (fight as unknown as { hurt: (x: number, z: number) => void }).hurt(101, 50);
    expect(fight.hero.act).toBe('down');
    const events = run(fight, 8);
    expect(kinds(events)).toEqual(expect.arrayContaining(['up', 'boss']));
    expect(boss.foe!.hearts).toBeCloseTo((PALOUSE.hearts * 2) / 3);
  });

  it('keels over in the end, and that’s the fight won', () => {
    const { fight, boss } = facing();
    boss.temper = 2;
    bonk(fight, PALOUSE.hearts);
    expect(kinds(fight.events)).toContain('boss-beaten');
    const events = run(fight, PALOUSE.falls + 0.5);
    expect(kinds(events)).toEqual(expect.arrayContaining(['burst', 'won']));
    expect(kinds(events)).not.toContain('hurt');
    expect(fight.won).toBe(true);
  });

  it('stays beaten if you were sat down at the time', () => {
    const { fight, boss } = facing();
    boss.temper = 2;
    fight.hero.hearts = 1;
    (fight as unknown as { hurt: (x: number, z: number) => void }).hurt(101, 50);
    expect(fight.hero.act).toBe('down');
    bonk(fight, PALOUSE.hearts);
    const events = run(fight, 7);
    expect(kinds(events)).toContain('won');
    expect(kinds(events)).not.toContain('boss');
  });

  it('has room to land, and never gets stuck, in every place', () => {
    for (const place of Object.values(PLACES)) {
      const fight = new Fight(place.arena, () => null, seededRandom(5), undefined, 'cook', { boss: true, waves: place.waves, ...furnish(place) });
      fight.wave = fight.waves.length;
      let flops = 0;
      run(fight, 40, (f) => {
        f.hero.hearts = 5;
        flops += f.events.filter((e) => e.kind === 'boss-flops').length;
        const foe = f.boss!.foe;
        if (foe && foe.act !== 'arrive') { const dx = foe.x - place.arena.x, dz = foe.z - place.arena.z, { alongX, alongZ } = place.arena; expect(Math.abs(dx * alongX + dz * alongZ)).toBeLessThan(place.arena.halfLength); expect(Math.abs(-dx * alongZ + dz * alongX)).toBeLessThan(place.arena.halfWidth); }
        return { moveX: Math.sin(f.time), moveZ: Math.cos(f.time * 0.7) };
      });
      expect(flops).toBeGreaterThan(1);
    }
  });
});
