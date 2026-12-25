import type { Push } from '../drive/obstacles';
import { LID, Lid } from './lid';

/**
 * The fight's rules (see docs/combat-plan.md): the Cook against the Rolys on one stretch of street.
 * Only positions, times and who's been hit by what; nothing here draws or makes a sound. What
 * happens is told through `events`, which the picture, the sounds and the score all listen to.
 */

/** The hero's dash: always there at once, and nothing touches you in it. */
export const DASH = { time: 0.2, speed: 23, safe: 0.07, charges: 2, recharge: 0.55, gap: 0.05 } as const;
/** The hero's jump: how fast up, how hard down, and how high (metres) is high enough for a rolling Roly to pass under. */
export const JUMP = { speed: 9.8, gravity: 30, clears: 0.55 } as const;
export const RUN_SPEED = 6.6;
export const HEARTS = 5;
/** How long after being hurt nothing else can hurt you. */
const MERCY = 1.1;
/** A press this long before it can be answered still counts. */
const BUFFER = 0.28;

/** One of the three swings: when it lands, when the next may follow, when it's over; how far and how wide it reaches; and what it does. */
export interface Swing { lands: number; until: number; next: number; end: number; reach: number; arc: number; damage: number; knock: number; heavy: boolean }
export const SWINGS: readonly Swing[] = [
  { lands: 0.08, until: 0.16, next: 0.25, end: 0.4, reach: 2.05, arc: 2.7, damage: 1, knock: 5, heavy: false },
  { lands: 0.08, until: 0.16, next: 0.27, end: 0.42, reach: 2.05, arc: 2.7, damage: 1, knock: 5, heavy: false },
  // The full spin: everyone all round goes flying.
  { lands: 0.15, until: 0.36, next: 0.5, end: 0.66, reach: 2.75, arc: 7, damage: 3, knock: 14, heavy: true },
];

/** The Cook's soup: how far ahead it lands and how wide, how long the puddle stays, and how fast anyone who treads in it goes skidding off. */
export const SOUP = { ahead: 2.6, r: 2.5, releases: 0.18, lands: 0.34, end: 0.56, lasts: 5.5, damage: 1, skid: 10.5, recharge: 9 } as const;
/** How a skid slows, off the puddle and on it, and what's too slow to be a skid (m/s). */
const SKID = { drag: 1.5, wet: 0.25, stops: 2.6 } as const;

/** What a neighbour may give you between waves: sweet peas that tangle, coffee for quicker feet, a spring that sends them further. */
export type GiftKind = 'peas' | 'espresso' | 'spring';
export const GIFTS: readonly GiftKind[] = ['peas', 'espresso', 'spring'];
/** One held out to you at a spot on the street, and which way (a unit vector) whoever's holding it stands. */
export interface Gift { kind: GiftKind; x: number; z: number; nx: number; nz: number }
/** How far off they're held out, how far apart, and how close you come to take one (metres). */
const OFFER = { away: 4.4, apart: 2.5, take: 1.1 } as const;
export const PEAS = { tangle: 1.7, spread: 1.7, spreads: 1.3 } as const;
export const ESPRESSO = { charges: 3, recharge: 0.3, run: 1.16 } as const;
export const SPRING = { speed: 1.35, up: 1.2 } as const;

/** Roly, a runaway lentil. `windup` is the warning before it rolls at you: it stops following you at `locks`. */
export const ROLY = { hearts: 3, r: 0.55, walk: 2.5, windup: 0.85, locks: 0.55, roll: 11.5, rollFor: 0.85, dizzy: 0.95, bonked: 1.7 } as const;
/** How far a roll goes: as long as its mark on the street. */
export const ROLL_LENGTH = ROLY.roll * ROLY.rollFor;
const HERO_R = 0.4;
const GRAVITY = 26;
/** Knocked into something at least this fast (m/s), a Roly bursts on it, or knocks it flying too. */
const CRASH = 5;
/** Bursts this soon after the last one count as one chain. */
const CHAIN = 1.3;

/** How many come in each wave, how many are out at once, and how many may be winding up together. */
export interface Wave { rolys: number; most: number; attackers: number }
export const WAVES: readonly Wave[] = [
  { rolys: 5, most: 4, attackers: 1 },
  { rolys: 11, most: 7, attackers: 2 },
  { rolys: 20, most: 13, attackers: 3 },
];
/** On phones, no more than this many out at once. */
export const MOST_ON_PHONES = 9;
const BREATHER = 2.6;
const DOWN_FOR = 2.9;

export type FoeAct = 'arrive' | 'walk' | 'windup' | 'roll' | 'dizzy' | 'stagger' | 'skid' | 'flung';
export interface Foe {
  id: number; x: number; z: number; y: number; vx: number; vz: number; vy: number;
  heading: number; hearts: number; act: FoeAct; t: number;
  /** How long this act lasts, where it isn't always the same. */
  lasts: number;
  /** Which way it circles you, and how far off it likes to keep. */
  side: number; keeps: number;
  /** How far it has rolled, for turning it. */
  rolled: number;
  /** Tied up in sweet peas, while it staggers. */
  tangled: boolean;
  /** Which swing hit it last, so each hits once. */
  hitBy: number;
  from: { x: number; z: number }; to: { x: number; z: number };
}

export type HeroAct = 'free' | 'dash' | 'swing' | 'throw' | 'pour' | 'hurt' | 'down' | 'cheer';
export interface Hero {
  x: number; z: number; vx: number; vz: number; heading: number;
  hearts: number; act: HeroAct; t: number;
  /** Which swing, while swinging. */
  swing: number;
  dashes: number; safe: number;
  /** How high off the street, how fast upwards, and how long since the last landing. */
  y: number; vy: number; landed: number;
}

export type FightEvent =
  | { kind: 'swing'; swing: number }
  | { kind: 'dash'; x: number; z: number }
  | { kind: 'jump'; x: number; z: number }
  | { kind: 'touchdown'; x: number; z: number }
  | { kind: 'hit'; foe: Foe; heavy: boolean; returned: boolean }
  | { kind: 'crash'; foe: Foe; into: 'foe' | 'wall' }
  | { kind: 'burst'; x: number; y: number; z: number; vx: number; vz: number; chain: number }
  | { kind: 'land'; x: number; z: number }
  | { kind: 'throw' }
  | { kind: 'ricochet'; x: number; z: number; count: number }
  | { kind: 'caught' }
  | { kind: 'pour'; x: number; z: number }
  | { kind: 'splat'; x: number; z: number }
  | { kind: 'skid'; foe: Foe }
  | { kind: 'windup'; foe: Foe }
  | { kind: 'roll'; foe: Foe }
  | { kind: 'hurt' }
  | { kind: 'dodged'; over: boolean }
  | { kind: 'wave'; number: number }
  | { kind: 'cleared'; number: number }
  | { kind: 'offer'; gifts: readonly Gift[] }
  | { kind: 'gift'; gift: Gift }
  | { kind: 'down' }
  | { kind: 'up' }
  | { kind: 'won' };

/** What the player's asking for this moment. `aim` is where they point, if they do. */
export interface Wish { moveX: number; moveZ: number; aim: { x: number; z: number } | null; attack: boolean; dash: boolean; jump: boolean; /** The pot lid, and the soup. */ special: boolean; area: boolean }
export const NO_WISH: Wish = { moveX: 0, moveZ: 0, aim: null, attack: false, dash: false, jump: false, special: false, area: false };

/** The stretch of street: its middle, which way it runs (a unit vector), and how far it goes each way. */
export interface Arena { x: number; z: number; alongX: number; alongZ: number; halfLength: number; halfWidth: number }
/** Keeps a circle out of walls, lamp posts and trees: null where it's clear. */
export type Walls = (x: number, z: number, r: number) => Push | null;

/** A puddle of soup on the street, and how long it's been there. */
export interface Puddle { x: number; z: number; t: number }

/** A button pressed a touch early still counts, and holding it down counts once. */
class Press {
  private left = 0;
  private was = false;
  read(on: boolean, dt: number): void { this.left = on && !this.was ? BUFFER : this.left - dt; this.was = on; }
  get wanted(): boolean { return this.left > 0; }
  used(): void { this.left = 0; }
}

export class Fight {
  readonly hero: Hero;
  foes: Foe[] = [];
  readonly lid = new Lid();
  puddle: Puddle | null = null;
  /** What's being held out to you now, and what you've had. */
  gifts: readonly Gift[] = [];
  readonly had = new Set<GiftKind>();
  events: FightEvent[] = [];
  /** 0 to 2, or 3 once it's won. */
  wave = 0;
  won = false;
  /** While it's on, nobody comes: the town's still arriving. */
  waiting = false;
  /** Seconds fought, how many have burst, and the longest chain. */
  time = 0;
  burst = 0;
  bestChain = 0;
  chain = 0;
  private chainLeft = 0;
  private toCome = 0;
  private nextComes = 0;
  private rest = 0;
  private windupGap = 0;
  private nextId = 1;
  private swings = 0;
  private wantsAttack = 0;
  private recharging = 0;
  private readonly dashKey = new Press();
  private readonly jumpKey = new Press();
  private readonly lidKey = new Press();
  private readonly soupKey = new Press();
  private soupIn = 0;
  private soupFlies = 0;
  private thrownAt: Foe | null = null;
  /** Where the soup in the air is going to land. */
  private soupTo = { x: 0, z: 0 };
  /** Whether this jump has already cleared a Roly. */
  private cleared = false;
  private lunge = 0;

  constructor(private readonly arena: Arena, private readonly walls: Walls, private readonly random: () => number, private readonly mostAtOnce = Infinity) {
    this.hero = { x: arena.x, z: arena.z, vx: 0, vz: 0, heading: Math.atan2(arena.alongX, arena.alongZ), hearts: HEARTS, act: 'free', t: 0, swing: 0, dashes: DASH.charges, safe: 0, y: 0, vy: 0, landed: 9 };
    this.rest = 1.6;
  }

  /** How many are still to beat in this wave. */
  private get charges(): number { return this.had.has('espresso') ? ESPRESSO.charges : DASH.charges; }
  private get recharge(): number { return this.had.has('espresso') ? ESPRESSO.recharge : DASH.recharge; }
  private get runs(): number { return RUN_SPEED * (this.had.has('espresso') ? ESPRESSO.run : 1); }
  get left(): number { return this.toCome + this.foes.length; }
  /** Whether a wave is on (not the moment before one, or after the last). */
  get fighting(): boolean { return this.rest <= 0 && !this.won && !this.gifts.length; }

  /** How ready the lid and the soup are, from 0 to 1. */
  get ready(): { special: number; area: number } { return { special: this.lid.ready, area: 1 - this.soupIn / SOUP.recharge }; }

  step(dt: number, wish: Wish): void {
    this.events = [];
    if (dt <= 0) return;
    if (!this.won) this.time += dt;
    this.chainLeft -= dt;
    if (this.chainLeft <= 0) this.chain = 0;
    this.stepHero(dt, wish);
    this.events.push(...this.lid.step(dt, this.hero, this.foes, this.walls, (f, nx, nz) => this.blow(f, nx, nz, LID.damage, LID.knock)));
    this.stepSoup(dt);
    for (const foe of this.foes) this.stepFoe(foe, dt);
    this.foes = this.foes.filter((f) => f.hearts > -100);
    this.keepApart(dt);
    this.direct(dt);
  }

  /* the hero */

  private stepHero(dt: number, wish: Wish): void {
    const h = this.hero;
    h.t += dt;
    h.safe = Math.max(0, h.safe - dt);
    // Presses are remembered for a moment, so one made a touch early still works. Holding attack keeps swinging.
    this.wantsAttack = wish.attack ? BUFFER : this.wantsAttack - dt;
    this.dashKey.read(wish.dash, dt);
    this.jumpKey.read(wish.jump, dt);
    this.lidKey.read(wish.special, dt);
    this.soupKey.read(wish.area, dt);
    this.fall(dt);
    if (h.dashes < this.charges) {
      this.recharging -= dt;
      if (this.recharging <= 0) { h.dashes++; this.recharging = this.recharge; }
    }
    if (h.act === 'down') {
      this.slide(h, dt, 6);
      if (h.t >= DOWN_FOR) this.getUp();
      return;
    }
    const pushed = Math.hypot(wish.moveX, wish.moveZ), mx = pushed > 1 ? wish.moveX / pushed : wish.moveX, mz = pushed > 1 ? wish.moveZ / pushed : wish.moveZ;
    if (this.dashKey.wanted && h.dashes > 0 && !(h.act === 'dash' && h.t < DASH.time + DASH.gap) && h.act !== 'hurt') this.dash(mx, mz, pushed);
    // Like the dash, a jump cuts a swing short. One asked for in a dash comes straight after it.
    if (this.jumpKey.wanted && h.y === 0 && h.act !== 'hurt' && h.act !== 'dash') this.jump();
    // So do the lid and the soup, once each is ready.
    if (h.act === 'free' || h.act === 'cheer' || (h.act === 'swing' && h.t >= SWINGS[h.swing].until)) {
      if (this.lidKey.wanted && this.lid.ready >= 1) this.begin('throw', wish, mx, mz);
      else if (this.soupKey.wanted && this.soupIn <= 0 && h.y === 0) this.begin('pour', wish, mx, mz);
    }
    if (h.act === 'dash') {
      if (h.t < DASH.time) {
        h.vx = Math.sin(h.heading) * DASH.speed;
        h.vz = Math.cos(h.heading) * DASH.speed;
      } else {
        h.act = 'free';
        h.vx *= 0.3; h.vz *= 0.3;
      }
    }
    if (h.act === 'hurt') {
      this.slide(h, dt, 7);
      if (h.t > 0.34) h.act = 'free';
    } else if (h.act === 'swing') this.swinging(dt, mx, mz, wish);
    else if (h.act === 'throw' || h.act === 'pour') this.tossing(dt, mx, mz);
    if (h.act === 'free' || h.act === 'cheer') {
      if (this.wantsAttack > 0) this.swing(0, mx, mz, wish);
      else {
        // (Steering is looser in the air, so a running jump keeps its speed.)
        const quick = 1 - Math.exp(-dt * (h.y > 0 ? 7 : pushed > 0.05 ? 18 : 22));
        h.vx += (mx * this.runs - h.vx) * quick;
        h.vz += (mz * this.runs - h.vz) * quick;
        if (pushed > 0.05) { h.heading = turn(h.heading, Math.atan2(mx, mz), dt * 16); h.act = 'free'; } else if (this.won) h.act = 'cheer';
      }
    }
    h.x += h.vx * dt;
    h.z += h.vz * dt;
    this.contain(h, HERO_R);
  }

  private dash(mx: number, mz: number, pushed: number): void {
    const h = this.hero;
    if (pushed > 0.05) h.heading = Math.atan2(mx, mz);
    h.act = 'dash';
    h.t = 0;
    if (h.dashes === this.charges) this.recharging = this.recharge;
    h.dashes--;
    h.safe = Math.max(h.safe, DASH.time + DASH.safe);
    this.dashKey.used();
    this.events.push({ kind: 'dash', x: h.x, z: h.z });
  }

  private jump(): void {
    const h = this.hero;
    h.act = 'free';
    h.t = 0;
    h.vy = JUMP.speed;
    this.jumpKey.used();
    this.wantsAttack = 0;
    this.cleared = false;
    this.events.push({ kind: 'jump', x: h.x, z: h.z });
  }

  /** Up and down again. A dash in mid-air flies level until it's done. */
  private fall(dt: number): void {
    const h = this.hero;
    h.landed += dt;
    if (h.y === 0 && h.vy === 0) return;
    if (h.act === 'dash') { h.vy = 0; return; }
    h.y += h.vy * dt;
    h.vy -= JUMP.gravity * dt;
    if (h.y > 0) return;
    h.y = h.vy = h.landed = 0;
    this.events.push({ kind: 'touchdown', x: h.x, z: h.z });
  }

  private swing(which: number, mx: number, mz: number, wish: Wish): void {
    const h = this.hero;
    h.act = 'swing';
    h.swing = which;
    h.t = 0;
    this.swings++;
    this.wantsAttack = 0;
    // Towards where you point or push, bent gently to the nearest one that way.
    const want = this.wanted(wish, mx, mz);
    const foe = this.aimedAt(want ?? h.heading, want === null ? Math.PI : 1.15);
    h.heading = foe ? Math.atan2(foe.x - h.x, foe.z - h.z) : want ?? h.heading;
    // And a step in, as far as it takes to reach them.
    const gap = foe ? Math.hypot(foe.x - h.x, foe.z - h.z) - 1.25 : 0.55;
    this.lunge = Math.min(2.1, Math.max(0.12, gap)) / SWINGS[which].until;
    this.events.push({ kind: 'swing', swing: which });
  }

  /** Which way you point or push, if you do. */
  private wanted(wish: Wish, mx: number, mz: number): number | null {
    if (wish.aim) return Math.atan2(wish.aim.x - this.hero.x, wish.aim.z - this.hero.z);
    return Math.hypot(mx, mz) > 0.05 ? Math.atan2(mx, mz) : null;
  }

  /** Winds up to throw the lid or the soup, facing whoever it's for. */
  private begin(act: 'throw' | 'pour', wish: Wish, mx: number, mz: number): void {
    const h = this.hero, want = this.wanted(wish, mx, mz), foe = this.aimedAt(want ?? h.heading, want === null ? Math.PI : 0.8, act === 'throw' ? LID.reach : 6);
    h.act = act;
    h.t = 0;
    h.heading = foe ? Math.atan2(foe.x - h.x, foe.z - h.z) : want ?? h.heading;
    this.thrownAt = foe;
    (act === 'throw' ? this.lidKey : this.soupKey).used();
  }

  private tossing(dt: number, mx: number, mz: number): void {
    const h = this.hero, ease = 1 - Math.exp(-dt * 20), is = h.act === 'throw' ? LID : SOUP, now = h.t >= is.releases && h.t - dt < is.releases;
    h.vx += (mx * RUN_SPEED * 0.35 - h.vx) * ease;
    h.vz += (mz * RUN_SPEED * 0.35 - h.vz) * ease;
    if (now && h.act === 'throw') { this.lid.throw(h.x, h.z, h.heading, this.thrownAt); this.events.push({ kind: 'throw' }); }
    if (now && h.act === 'pour') {
      // Onto whoever it's for if they're close, or a couple of strides ahead.
      const f = this.thrownAt, far = f ? Math.max(1.4, Math.min(SOUP.ahead * 1.5, Math.hypot(f.x - h.x, f.z - h.z))) : SOUP.ahead;
      this.soupTo = { x: h.x + Math.sin(h.heading) * far, z: h.z + Math.cos(h.heading) * far };
      this.soupIn = SOUP.recharge;
      this.soupFlies = SOUP.lands - SOUP.releases;
      this.events.push({ kind: 'pour', ...this.soupTo });
    }
    if (h.t >= is.end) h.act = 'free';
  }

  /** The soup in the air, then on the street, and everyone who treads in it. */
  private stepSoup(dt: number): void {
    this.soupIn = Math.max(0, this.soupIn - dt);
    const landing = this.soupFlies > 0 && this.soupFlies <= dt;
    this.soupFlies -= dt;
    if (landing) { this.puddle = { ...this.soupTo, t: 0 }; this.events.push({ kind: 'splat', ...this.soupTo }); }
    const p = this.puddle;
    if (!p) return;
    p.t += dt;
    if (p.t > SOUP.lasts) { this.puddle = null; return; }
    for (const f of this.foes) {
      if (f.hearts <= 0 || f.y > 0.2 || f.act === 'arrive' || f.act === 'flung' || f.act === 'skid') continue;
      const dx = f.x - p.x, dz = f.z - p.z, far = Math.hypot(dx, dz) || 0.001;
      if (far > SOUP.r) continue;
      if (landing) { f.hearts = Math.max(1, f.hearts - SOUP.damage); this.events.push({ kind: 'hit', foe: f, heavy: false, returned: false }); }
      this.skid(f, landing ? dx / far : f.vx, landing ? dz / far : f.vz);
    }
  }

  /** Feet gone from under it, off it slides. */
  private skid(f: Foe, vx: number, vz: number): void {
    const speed = Math.hypot(vx, vz), nx = speed > 0.3 ? vx / speed : Math.sin(f.heading), nz = speed > 0.3 ? vz / speed : Math.cos(f.heading);
    f.act = 'skid'; f.t = 0;
    f.vx = nx * SOUP.skid; f.vz = nz * SOUP.skid;
    this.events.push({ kind: 'skid', foe: f });
  }

  private wet(f: Foe): boolean { const p = this.puddle; return !!p && Math.hypot(f.x - p.x, f.z - p.z) < SOUP.r; }

  private aimedAt(heading: number, within: number, reach = 4.4): Foe | null {
    const h = this.hero;
    let best: Foe | null = null, least = Infinity;
    for (const f of this.foes) {
      if (f.act === 'arrive' || (f.act === 'flung' && f.hearts <= 0)) continue;
      const far = Math.hypot(f.x - h.x, f.z - h.z), off = Math.abs(between(heading, Math.atan2(f.x - h.x, f.z - h.z)));
      if (far > reach || off > within) continue;
      const cost = far + off * 1.3;
      if (cost < least) { least = cost; best = f; }
    }
    return best;
  }

  private swinging(dt: number, mx: number, mz: number, wish: Wish): void {
    const h = this.hero, s = SWINGS[h.swing];
    const going = h.t < s.until ? this.lunge : 0, ease = 1 - Math.exp(-dt * 26), drift = h.t < s.until ? 0.1 : 0.4;
    h.vx += (Math.sin(h.heading) * going + mx * RUN_SPEED * drift - h.vx) * ease;
    h.vz += (Math.cos(h.heading) * going + mz * RUN_SPEED * drift - h.vz) * ease;
    if (h.t >= s.lands && h.t - dt < s.until) this.strike(s);
    if (h.t >= s.next && this.wantsAttack > 0) this.swing((h.swing + 1) % SWINGS.length, mx, mz, wish);
    else if (h.t >= s.end || (h.t >= s.next && Math.hypot(mx, mz) > 0.05)) h.act = 'free';
  }

  private strike(s: Swing): void {
    const h = this.hero;
    for (const f of this.foes) {
      if (f.hitBy === this.swings || f.act === 'arrive' || f.hearts <= 0) continue;
      const dx = f.x - h.x, dz = f.z - h.z, far = Math.hypot(dx, dz);
      if (far > s.reach + ROLY.r || f.y > 2 || Math.abs(between(h.heading, Math.atan2(dx, dz))) > s.arc / 2) continue;
      f.hitBy = this.swings;
      // Met while it's rolling at you, it's batted straight back.
      const returned = f.act === 'roll';
      const away = far > 0.01 ? Math.atan2(dx, dz) : h.heading, dir = s.heavy ? away : h.heading + between(h.heading, away) * 0.4;
      this.blow(f, Math.sin(dir), Math.cos(dir), s.damage, s.knock, s.heavy, returned);
    }
  }

  /** Lands a blow going `nx`, `nz`: it staggers, or goes flying if that's the end of it or the blow's a heavy one. */
  private blow(f: Foe, nx: number, nz: number, damage: number, knock: number, heavy = false, returned = false): void {
    f.hearts -= returned ? ROLY.hearts : damage;
    const done = f.hearts <= 0;
    this.events.push({ kind: 'hit', foe: f, heavy: heavy || returned || done, returned });
    if (returned) this.fling(f, nx, nz, 19, 4.5);
    else if (heavy || done) this.fling(f, nx, nz, heavy ? knock : 12.5, 6.2);
    else {
      f.act = 'stagger'; f.t = 0; f.lasts = 0.42; f.vx = nx * knock; f.vz = nz * knock;
      if ((f.tangled = this.had.has('peas'))) this.tangle(f);
    }
  }

  /** Sweet peas shoot up round it, and catch hold of whoever's beside it. */
  private tangle(f: Foe): void {
    f.lasts = PEAS.tangle;
    for (const o of this.foes) {
      if (o === f || o.hearts <= 0 || (o.act !== 'walk' && o.act !== 'windup' && o.act !== 'dizzy') || Math.hypot(o.x - f.x, o.z - f.z) > PEAS.spread) continue;
      o.act = 'stagger'; o.t = 0; o.lasts = PEAS.spreads; o.vx = o.vz = 0; o.tangled = true;
    }
  }

  private hurt(fromX: number, fromZ: number): void {
    const h = this.hero;
    if (h.act === 'down' || this.won) return;
    if (h.y > JUMP.clears) {
      if (!this.cleared) { this.cleared = true; this.events.push({ kind: 'dodged', over: true }); }
      return;
    }
    if (h.safe > 0) { if (h.act === 'dash') this.events.push({ kind: 'dodged', over: false }); return; }
    h.hearts--;
    const dx = h.x - fromX, dz = h.z - fromZ, d = Math.hypot(dx, dz) || 1;
    h.vx = (dx / d) * 9; h.vz = (dz / d) * 9;
    h.heading = Math.atan2(-dx, -dz);
    h.t = 0;
    h.safe = MERCY;
    this.events.push({ kind: 'hurt' });
    if (h.hearts > 0) { h.act = 'hurt'; return; }
    h.act = 'down';
    this.events.push({ kind: 'down' });
  }

  /** A neighbour helps you up, and the wave starts again: there's no game over. */
  private getUp(): void {
    const h = this.hero;
    h.act = 'free'; h.t = 0; h.hearts = HEARTS; h.safe = 1.5; h.dashes = this.charges;
    this.foes = [];
    this.puddle = null;
    this.lid.putBack();
    this.toCome = 0;
    this.rest = BREATHER * 0.7;
    this.events.push({ kind: 'up' });
  }

  /* the foes */

  private stepFoe(f: Foe, dt: number): void {
    const h = this.hero, dx = h.x - f.x, dz = h.z - f.z, far = Math.hypot(dx, dz) || 0.001, toHero = Math.atan2(dx, dz);
    f.t += dt;
    switch (f.act) {
      case 'arrive': {
        const u = Math.min(1, f.t / f.lasts);
        f.x = f.from.x + (f.to.x - f.from.x) * u; f.z = f.from.z + (f.to.z - f.from.z) * u;
        f.y = 4 * 2.3 * u * (1 - u);
        f.heading = Math.atan2(f.to.x - f.from.x, f.to.z - f.from.z);
        if (u >= 1) { f.y = 0; f.act = 'walk'; f.t = 0; this.events.push({ kind: 'land', x: f.x, z: f.z }); }
        return;
      }
      case 'walk': {
        const want = h.act === 'down' ? 4 : f.keeps, near = (far - want) / 1.2;
        const inward = Math.max(-0.7, Math.min(1, near)), round = f.side * (1 - Math.min(1, Math.abs(near)) * 0.75);
        const wx = (dx / far) * inward + (dz / far) * round, wz = (dz / far) * inward - (dx / far) * round, ease = 1 - Math.exp(-dt * 7);
        const speed = ROLY.walk * (far > 7 ? 1.7 : 1);
        f.vx += (wx * speed - f.vx) * ease; f.vz += (wz * speed - f.vz) * ease;
        f.heading = turn(f.heading, toHero, dt * 8);
        if (this.mayWindUp(f, far)) { f.act = 'windup'; f.t = 0; this.windupGap = 0.35 + 0.4 * this.random(); this.events.push({ kind: 'windup', foe: f }); }
        break;
      }
      case 'windup':
        f.vx = f.vz = 0;
        if (f.t < ROLY.locks) f.heading = turn(f.heading, toHero, dt * 9);
        if (h.act === 'down') { f.act = 'walk'; f.t = 0; } else if (f.t >= ROLY.windup) { f.act = 'roll'; f.t = 0; this.events.push({ kind: 'roll', foe: f }); }
        break;
      case 'roll':
        f.vx = Math.sin(f.heading) * ROLY.roll; f.vz = Math.cos(f.heading) * ROLY.roll;
        f.rolled += ROLY.roll * dt;
        if (far < ROLY.r + HERO_R + 0.12) {
          const before = h.hearts;
          this.hurt(f.x, f.z);
          if (h.hearts < before) this.dazed(f, ROLY.dizzy);
        }
        if (f.act === 'roll' && f.t >= ROLY.rollFor) this.dazed(f, ROLY.dizzy);
        break;
      case 'dizzy':
        this.slide(f, dt, 5);
        if (f.t >= f.lasts) { f.act = 'walk'; f.t = 0; }
        break;
      case 'stagger':
        this.slide(f, dt, 6);
        if (f.t >= f.lasts) { f.act = 'walk'; f.t = 0; }
        break;
      case 'skid':
        this.slide(f, dt, this.wet(f) ? SKID.wet : SKID.drag);
        this.bowl(f);
        if (Math.hypot(f.vx, f.vz) < SKID.stops) this.dazed(f, 0.9);
        break;
      case 'flung': this.fly(f, dt); if (f.hearts <= -100) return; break;
    }
    f.x += f.vx * dt; f.z += f.vz * dt;
    const wall = this.contain(f, ROLY.r);
    if (!wall) return;
    if (f.act === 'roll') { this.events.push({ kind: 'crash', foe: f, into: 'wall' }); f.vx = wall.nx * 3; f.vz = wall.nz * 3; this.dazed(f, ROLY.bonked); }
    else if (f.act === 'flung' || f.act === 'skid') {
      const into = -(f.vx * wall.nx + f.vz * wall.nz);
      if (into < CRASH) return;
      this.events.push({ kind: 'crash', foe: f, into: 'wall' });
      f.hearts--;
      if (f.hearts <= 0) this.pop(f);
      else if (f.act === 'skid') { f.vx = wall.nx * 3; f.vz = wall.nz * 3; this.dazed(f, ROLY.bonked); }
      else { f.vx += wall.nx * into * 1.6; f.vz += wall.nz * into * 1.6; f.vy = Math.max(f.vy, 3); }
    }
  }

  private mayWindUp(f: Foe, far: number): boolean {
    if (f.t < 0.5 || far > 6.5 || this.windupGap > 0 || this.hero.act === 'down' || this.won) return false;
    const busy = this.foes.reduce((n, o) => n + (o.act === 'windup' || o.act === 'roll' ? 1 : 0), 0);
    return busy < WAVES[Math.min(this.wave, WAVES.length - 1)].attackers;
  }

  private dazed(f: Foe, seconds: number): void { f.act = 'dizzy'; f.t = 0; f.lasts = seconds; }

  private fling(f: Foe, nx: number, nz: number, speed: number, up: number): void {
    const sprung = this.had.has('spring');
    f.act = 'flung'; f.t = 0;
    f.vx = nx * speed * (sprung ? SPRING.speed : 1); f.vz = nz * speed * (sprung ? SPRING.speed : 1); f.vy = up * (sprung ? SPRING.up : 1);
  }

  /** Through the air, knocking down whoever's in the way. */
  private fly(f: Foe, dt: number): void {
    f.y += f.vy * dt; f.vy -= GRAVITY * dt;
    this.bowl(f);
    if (f.y > 0) return;
    f.y = 0;
    if (f.hearts <= 0) { this.pop(f); return; }
    if (f.vy < -5) { f.vy *= -0.35; f.vx *= 0.6; f.vz *= 0.6; this.events.push({ kind: 'land', x: f.x, z: f.z }); return; }
    f.vy = 0;
    this.dazed(f, 0.7);
  }

  /** Bowls over anyone it runs into, fast enough. */
  private bowl(f: Foe): void {
    const speed = Math.hypot(f.vx, f.vz);
    if (speed > CRASH) for (const o of this.foes) {
      if (o === f || o.act === 'arrive' || o.act === 'flung' || o.act === 'skid' || o.hearts <= 0) continue;
      const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz) || 0.001;
      if (d > ROLY.r * 2 + 0.25 || f.y > 1.5) continue;
      o.hearts -= 2;
      this.events.push({ kind: 'crash', foe: o, into: 'foe' });
      // Each goes on a bit slower, off at an angle, like bowling pins.
      const nx = f.vx / speed * 0.6 + dx / d * 0.6, nz = f.vz / speed * 0.6 + dz / d * 0.6, n = Math.hypot(nx, nz) || 1;
      // (A spring's push isn't added again and again down the line.)
      this.fling(o, nx / n, nz / n, (speed * 0.8) / (this.had.has('spring') ? SPRING.speed * 0.9 : 1), 5.2);
      f.vx *= 0.75; f.vz *= 0.75;
    }
  }

  /** Bursts into lentils, and shoves whoever's close. */
  private pop(f: Foe): void {
    if (f.hearts <= -100) return;
    f.hearts = -100;
    this.burst++;
    this.chain++;
    this.chainLeft = CHAIN;
    this.bestChain = Math.max(this.bestChain, this.chain);
    this.events.push({ kind: 'burst', x: f.x, y: f.y + 0.6, z: f.z, vx: f.vx, vz: f.vz, chain: this.chain });
    for (const o of this.foes) {
      if (o === f || o.hearts <= 0 || o.act === 'arrive' || o.act === 'flung') continue;
      const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz) || 0.001;
      if (d > 2.1) continue;
      o.act = 'stagger'; o.t = 0; o.lasts = 0.5; o.tangled = false;
      o.vx = (dx / d) * 6; o.vz = (dz / d) * 6;
    }
  }

  /* everyone */

  private slide(b: { vx: number; vz: number }, dt: number, drag: number): void { const k = Math.exp(-dt * drag); b.vx *= k; b.vz *= k; }

  /** Keeps someone on the street and out of the walls. Returns the way off whatever stopped them. */
  private contain(b: { x: number; z: number }, r: number): { nx: number; nz: number } | null {
    const a = this.arena;
    let hit: { nx: number; nz: number } | null = null;
    const push = this.walls(b.x, b.z, r);
    if (push) { b.x += push.dx; b.z += push.dz; hit = push; }
    const dx = b.x - a.x, dz = b.z - a.z, along = dx * a.alongX + dz * a.alongZ, across = -dx * a.alongZ + dz * a.alongX;
    const l = Math.max(-a.halfLength + r, Math.min(a.halfLength - r, along)), w = Math.max(-a.halfWidth + r, Math.min(a.halfWidth - r, across));
    if (l === along && w === across) return hit;
    b.x = a.x + l * a.alongX - w * a.alongZ;
    b.z = a.z + l * a.alongZ + w * a.alongX;
    const sl = Math.sign(l - along), sw = sl ? 0 : Math.sign(w - across);
    return { nx: sl * a.alongX - sw * a.alongZ, nz: sl * a.alongZ + sw * a.alongX };
  }

  private keepApart(dt: number): void {
    const ease = Math.min(1, dt * 12);
    for (let i = 0; i < this.foes.length; i++) {
      const a = this.foes[i];
      if (loose(a)) continue;
      for (let j = i + 1; j < this.foes.length; j++) {
        const b = this.foes[j];
        if (loose(b)) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.001, over = ROLY.r * 2 + 0.3 - d;
        if (over <= 0) continue;
        const k = (over / 2 / d) * ease;
        a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k;
      }
      // You can't stand inside one either; it gives way.
      const h = this.hero, dx = a.x - h.x, dz = a.z - h.z, d = Math.hypot(dx, dz) || 0.001, over = ROLY.r + HERO_R - d;
      if (over > 0 && h.act !== 'dash' && h.y < JUMP.clears) { a.x += (dx / d) * over * ease; a.z += (dz / d) * over * ease; }
    }
  }

  /** Sends them in, over the bales at either end, and starts each wave. */
  private direct(dt: number): void {
    this.windupGap -= dt;
    if (this.won || this.waiting || this.hero.act === 'down') return;
    if (this.gifts.length) { this.choose(); return; }
    if (this.rest > 0) {
      this.rest -= dt;
      if (this.rest <= 0) { this.toCome = WAVES[this.wave].rolys; this.nextComes = 0; this.events.push({ kind: 'wave', number: this.wave + 1 }); }
      return;
    }
    const wave = WAVES[this.wave];
    this.nextComes -= dt;
    if (this.toCome > 0 && this.nextComes <= 0 && this.foes.length < Math.min(wave.most, this.mostAtOnce)) { this.arrive(); this.toCome--; this.nextComes = 0.16 + 0.3 * this.random(); }
    if (this.toCome > 0 || this.foes.length) return;
    this.events.push({ kind: 'cleared', number: this.wave + 1 });
    this.wave++;
    if (this.wave >= WAVES.length) { this.won = true; this.events.push({ kind: 'won' }); return; }
    this.hero.hearts = Math.min(HEARTS, this.hero.hearts + 1);
    this.rest = BREATHER;
    this.offer();
  }

  /** Neighbours hold out what you haven't had yet, side by side across the street. The next wave waits until you've picked. */
  private offer(): void {
    const a = this.arena, h = this.hero, along = (h.x - a.x) * a.alongX + (h.z - a.z) * a.alongZ, way = along > 0 ? -1 : 1, left = GIFTS.filter((kind) => !this.had.has(kind));
    this.gifts = left.map((kind, i) => {
      const across = (i - (left.length - 1) / 2) * OFFER.apart, l = along + way * OFFER.away;
      return { kind, x: a.x + l * a.alongX - across * a.alongZ, z: a.z + l * a.alongZ + across * a.alongX, nx: way * a.alongX, nz: way * a.alongZ };
    });
    this.events.push({ kind: 'offer', gifts: this.gifts });
  }

  private choose(): void {
    const h = this.hero, gift = this.gifts.find((g) => Math.hypot(g.x - h.x, g.z - h.z) < OFFER.take);
    if (!gift) return;
    this.had.add(gift.kind);
    this.gifts = [];
    h.dashes = this.charges;
    this.events.push({ kind: 'gift', gift });
  }

  private arrive(): void {
    const a = this.arena, end = this.random() < 0.5 ? -1 : 1, across = (this.random() * 2 - 1) * Math.min(5, a.halfWidth - 2);
    const at = (along: number) => ({ x: a.x + along * a.alongX - across * a.alongZ, z: a.z + along * a.alongZ + across * a.alongX });
    const from = at(end * (a.halfLength + 2.6)), to = at(end * (a.halfLength - 2.2 - this.random() * 3));
    this.foes.push({ id: this.nextId++, ...from, y: 0, vx: 0, vz: 0, vy: 0, heading: 0, hearts: ROLY.hearts, act: 'arrive', t: 0, lasts: 0.75, side: this.random() < 0.5 ? -1 : 1, keeps: 3 + this.random() * 1.8, tangled: false, rolled: 0, hitBy: 0, from, to });
  }
}

/** On its way somewhere, and not to be nudged aside. */
const loose = (f: Foe) => f.act === 'arrive' || f.act === 'flung' || f.act === 'roll' || f.act === 'skid';

/** The turn from one heading to another, the short way round. */
export function between(from: number, to: number): number {
  const d = (to - from) % (2 * Math.PI);
  return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d;
}
function turn(from: number, to: number, most: number): number {
  const d = between(from, to);
  return from + Math.max(-most, Math.min(most, d));
}
