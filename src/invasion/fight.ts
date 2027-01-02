import type { Push } from '../drive/obstacles';
import { AWNING, type Block, LEDGE, pushOffBlock, topUnder } from './blocks';
import { Boss, type BossEvent, CLEVER, PALOUSE } from './boss';
import { CLIMB, type CrowdKind, DRIFT, type Foe, FOES, type FoeKind, lineUp, type Pea, PEA, PEA_HIGH, PRESSING, ROLY, SNAP, stout, UPHILL, type Wave, WAVES } from './foes';
import { BARGE, CHARGE, HEROES, type HeroKind, KITCHEN, LADDER, POWER, RIPPLE, type Swing, THUMP, WHEAT, WHIRL } from './heroes';
import { LID, Lid } from './lid';
import { RUN_UP, Runaway, type RunawayKind } from './runaway';
import { Clock, CLOCK } from './clock';
import { Vat, VAT } from './vat';
import { Wheel, WHEEL } from './wheel';

export * from './foes';
export * from './blocks';
export * from './heroes';
export * from './wheel';
export * from './runaway';
export * from './clock';
export * from './vat';
export * from './boss';

/**
 * The fight's rules (see docs/combat-plan.md): the Cook against the harvest on one stretch of street.
 * Only positions, times and who's been hit by what; nothing here draws or makes a sound. What
 * happens is told through `events`, which the picture, the sounds and the score all listen to.
 */

/** The hero's dash: always there at once, about 2.3 m, and nothing touches you in it or for a moment after. */
export const DASH = { time: 0.14, speed: 16.5, safe: 0.13, charges: 2, recharge: 0.55, gap: 0.05 } as const;
/** The hero's jump: how fast up, how hard down, and how high (metres) is high enough for a rolling Roly to pass under. */
export const JUMP = { speed: 9.8, gravity: 30, clears: 0.55 } as const;
/** Landing from this far up (metres, further than a jump from the street) bowls over everyone within `r`: jump off something. */
export const CANNONBALL = { from: 1.95, r: 2.5, damage: 1, knock: 10 } as const;
/** How long after being hurt nothing else can hurt you. */
const MERCY = 1.1;
/** A press this long before it can be answered still counts. */
const BUFFER = 0.28;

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

const HERO_R = 0.4;
const GRAVITY = 26;
/** Knocked into something at least this fast (m/s), a Roly bursts on it, or knocks it flying too. */
const CRASH = 5;
/** Bursts this soon after the last one count as one chain. */
const CHAIN = 1.3;

const BREATHER = 2.6;
const DOWN_FOR = 2.9;

/** The two big moves and the spell. */
export type Toss = 'special' | 'area' | 'magic';
/** When each lets go of what it throws, and when it's over. */
const TOSSES: Record<HeroKind, Record<Toss, readonly [at: number, end: number]>> = {
  cook: { special: [LID.releases, LID.end], area: [SOUP.releases, SOUP.end], magic: [0, KITCHEN.end] },
  farmer: { special: [RIPPLE.lands, RIPPLE.end], area: [WHIRL.releases, WHIRL.end], magic: [WHEAT.lands, WHEAT.end] },
};
export type HeroAct = 'free' | 'dash' | 'swing' | 'charge' | Toss | 'hurt' | 'down' | 'cheer';
export interface Hero {
  kind: HeroKind;
  x: number; z: number; vx: number; vz: number; heading: number;
  hearts: number; act: HeroAct; t: number;
  /** Which swing, while swinging (`POWER` for the powered one). While charging, `t` is how long for. */
  swing: number;
  dashes: number; safe: number;
  /** How high off the street, how fast upwards, and how long since the last landing. */
  y: number; vy: number; landed: number;
  /** How high what's underfoot is: 0 for the street, more on a stack or a wagon. */
  floor: number;
}

export type FightEvent =
  | { kind: 'swing'; swing: number }
  | { kind: 'charge' }
  | { kind: 'charged' }
  | { kind: 'dash'; x: number; z: number }
  | { kind: 'jump'; x: number; z: number }
  | { kind: 'touchdown'; x: number; z: number; /** From high enough to bowl them over. */ hard: boolean }
  | { kind: 'hit'; foe: Foe; heavy: boolean; returned: boolean }
  | { kind: 'crash'; foe: Foe; into: 'foe' | 'wall' }
  | { kind: 'street'; on: Thing; x: number; z: number; caught: number }
  | { kind: 'wheel'; x: number; z: number }
  | { kind: 'wheel-broke'; x: number; z: number }
  | { kind: 'shaken' }
  | { kind: 'bounced'; x: number; z: number; hero: boolean }
  | { kind: 'runaway-coming'; what: RunawayKind }
  | { kind: 'runaway'; what: RunawayKind }
  | { kind: 'ticking' }
  | { kind: 'strikes' }
  | { kind: 'rumbling' }
  | { kind: 'boils' }
  | { kind: 'dollop'; x: number; z: number }
  | { kind: 'in-the-vat'; foe: Foe; caught: number }
  | { kind: 'burst'; of: FoeKind; x: number; y: number; z: number; vx: number; vz: number; chain: number }
  | { kind: 'land'; x: number; z: number }
  | { kind: 'throw' }
  | { kind: 'ricochet'; x: number; z: number; count: number }
  | { kind: 'caught' }
  | { kind: 'pour'; x: number; z: number }
  | { kind: 'splat'; x: number; z: number }
  | { kind: 'skid'; foe: Foe }
  | { kind: 'slam'; x: number; z: number }
  | { kind: 'whirl'; x: number; z: number }
  | { kind: 'whirl-burst'; x: number; z: number; caught: number }
  | { kind: 'kitchen' }
  | { kind: 'serve'; which: number }
  | { kind: 'wheat'; x: number; z: number }
  | { kind: 'barge'; foe: Foe }
  | { kind: 'windup'; foe: Foe }
  | { kind: 'climb'; foe: Foe }
  | { kind: 'toppled'; foe: Foe }
  | { kind: 'roll'; foe: Foe }
  | { kind: 'spit'; foe: Foe }
  | { kind: 'batted'; x: number; z: number }
  | { kind: 'splat-pea'; x: number; z: number }
  | { kind: 'dive'; foe: Foe }
  | { kind: 'bump'; foe: Foe }
  | { kind: 'hurt'; /** Carried straight on swinging. */ steady: boolean }
  | { kind: 'dodged'; over: boolean }
  | { kind: 'wave'; number: number }
  | { kind: 'cleared'; number: number }
  | { kind: 'offer'; gifts: readonly Gift[] }
  | { kind: 'gift'; gift: Gift }
  | { kind: 'down' }
  | { kind: 'up' }
  | { kind: 'boss' }
  | BossEvent
  | { kind: 'won' };

/** What the player's asking for this moment. `aim` is where they point, if they do. */
export interface Wish { moveX: number; moveZ: number; aim: { x: number; z: number } | null; attack: boolean; dash: boolean; jump: boolean; /** The pot lid and the soup, or the slam and the whirlwind. */ special: boolean; area: boolean; /** The flying kitchen, or the amber waves. */ magic: boolean }
export const NO_WISH: Wish = { moveX: 0, moveZ: 0, aim: null, attack: false, dash: false, jump: false, special: false, area: false, magic: false };

/** The stretch of street: its middle, which way it runs (a unit vector), and how far it goes each way. */
export interface Arena { x: number; z: number; alongX: number; alongZ: number; halfLength: number; halfWidth: number; /** Bales down the sides as well as the ends, in place of shop fronts. */ baled?: boolean; /** They come over the sides, too. */ open?: boolean }
/** What makes one place different from another: its slopes, what stands about in it, and who comes. */
export interface Site { /** How high the ground is. */ ground?: (x: number, z: number) => number; blocks?: Block[]; wheels?: Wheel[]; waves?: readonly Wave[]; runaway?: RunawayKind; /** How far beyond the far end a clock tower stands (metres), if there is one. */ tower?: number; /** Where a great vat of chili stands. */ vat?: { x: number; z: number }; /** Whether Old Palouse comes after the last wave. */ boss?: boolean }
/** On a slope: how much further someone's knocked and how much faster a Roly goes for each metre down per metre along, and the least and most that can come to. */
export const SLOPE = { knock: 1.9, roll: 1.7, least: 0.68, most: 1.45 } as const;
/** Keeps a circle out of walls, lamp posts and trees: null where it's clear. */
export type Walls = (x: number, z: number, r: number) => (Push & { on?: Thing }) | null;
/** What someone sent flying can run into on the street. */
export type Thing = 'shop' | 'post' | 'tree' | 'hay' | 'crate' | 'vat';
/** Whatever stopped someone: which way off it, and what it was. */
interface Stop { nx: number; nz: number; on: Thing; block?: Block; wheel?: Wheel }
/** A stack of hay that's burst is out of the way this long (seconds). */
const STACKED_AGAIN = 5;
/** Shop fronts boing them back at the nearest enemy up to `reach` metres off; posts ring, dazing everyone within `r`; bales burst, throwing everyone within `r`, and are put back `again` seconds later. */
export const BOING = { speed: 11.5, up: 5.5, reach: 11 } as const;
export const RINGS = { r: 4, dizzy: 1.4 } as const;
export const HAY = { r: 3.2, damage: 1, knock: 11, again: 2.5 } as const;

/** A puddle of soup on the street, and how long it's been there. */
export interface Puddle { x: number; z: number; t: number }

/** The Cook's utensils in the air, and how long since they were called: those that have left, whom each is for, where that one was last seen, and how long it's been on its way. */
export interface Kitchen { t: number; served: { foe: Foe; x: number; y: number; z: number; t: number }[] }
/** The Farmer's wheat: where it starts and which way it runs, how far the front has got, and how long since. */
export interface Wheat { x: number; z: number; heading: number; front: number; t: number }
/** How wide the wheat is to each side, so far along. */
export const wheatHalf = (along: number) => WHEAT.wide + along * WHEAT.widens;
/** Whether the wheat has come up under someone, and if so how far to its side they are: from -1 to 1 or a little over. */
function inWheat(w: Omit<Wheat, 't'>, f: Foe): { side: number } | null {
  const ax = Math.sin(w.heading), az = Math.cos(w.heading), dx = f.x - w.x, dz = f.z - w.z, along = dx * ax + dz * az, aside = dx * az - dz * ax;
  return along < 0 || along > w.front || Math.abs(aside) > wheatHalf(along) + FOES[f.kind].r ? null : { side: aside / wheatHalf(along) };
}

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
  peas: Pea[] = [];
  /** Bales that have burst, and how long until each is stacked again. */
  burstHay: { x: number; z: number; left: number }[] = [];
  readonly lid = new Lid();
  puddle: Puddle | null = null;
  /** The Farmer's ripple running out along the street, and how far it's got; and his whirlwind, and how long it's turned. */
  ripple: { x: number; z: number; r: number } | null = null;
  whirl: Puddle | null = null;
  /** Whichever spell is under way. */
  kitchen: Kitchen | null = null;
  wheat: Wheat | null = null;
  /** What's being held out to you now, and what you've had. */
  gifts: readonly Gift[] = [];
  readonly had = new Set<GiftKind>();
  events: FightEvent[] = [];
  readonly blocks: Block[];
  readonly wheels: Wheel[];
  readonly waves: readonly Wave[];
  readonly runaway: Runaway | null;
  readonly clock: Clock | null;
  readonly vat: Vat | null;
  private readonly walls: Walls;
  readonly boss: Boss | null;
  /** From 0, or as many as there are once they're all beaten. */
  wave = 0;
  won = false;
  /** While it's on, nobody comes: the town's still arriving. */
  waiting = false;
  /** Seconds fought, how many have burst, and the longest chain. */
  time = 0;
  burst = 0;
  bestChain = 0;
  /** How many times you've been knocked down. */
  falls = 0;
  chain = 0;
  private chainLeft = 0;
  private toCome: CrowdKind[] = [];
  private nextComes = 0;
  private rest = 0;
  private windupGap = 0;
  private nextId = 1;
  private swings = 0;
  /** A press of attack still to be answered, however long the move it was made in. */
  private askedAttack = false;
  private attackWas = false;
  private recharging = 0;
  private readonly dashKey = new Press();
  private readonly jumpKey = new Press();
  private readonly lidKey = new Press();
  private readonly soupKey = new Press();
  private readonly magicKey = new Press();
  private slamIn = 0;
  private areaIn = 0;
  private magicIn = 0;
  private nextServe = 0;
  private soupFlies = 0;
  private thrownAt: Foe | null = null;
  /** Where the soup in the air is going to land. */
  private soupTo = { x: 0, z: 0 };
  /** Who this ripple, this wheat and this dash have already met. */
  private readonly reaped = new Set<number>();
  private readonly rippled = new Set<number>();
  private readonly barged = new Set<number>();
  /** Whether this jump has already cleared a Roly. */
  private cleared = false;
  private lunge = 0;
  /** The highest this jump or fall has been. */
  private peak = 0;
  private readonly ground: (x: number, z: number) => number;
  /** Which wheels this swing has already sent off. */
  private wheeled = 0;

  constructor(private readonly arena: Arena, walls: Walls, private readonly random: () => number, private readonly mostAtOnce = Infinity, kind: HeroKind = 'cook', site: Site = {}) {
    this.ground = site.ground ?? (() => 0);
    this.blocks = site.blocks ?? [];
    this.wheels = site.wheels ?? [];
    this.waves = site.waves ?? WAVES;
    this.runaway = site.runaway ? new Runaway(site.runaway, random) : null;
    const { halfLength: l, halfWidth: w } = arena, off = l + (site.tower ?? 0);
    this.clock = site.tower === undefined ? null : new Clock({ x: arena.x + arena.alongX * off, z: arena.z + arena.alongZ * off }, site.tower, Math.hypot(l + off, w), random);
    const vat = this.vat = site.vat ? new Vat(site.vat.x, site.vat.z, random) : null;
    this.walls = vat ? (x, z, r) => walls(x, z, r) ?? vat.push(x, z, r) : walls;
    this.boss = site.boss ? new Boss() : null;
    this.hero = { kind, x: arena.x, z: arena.z, vx: 0, vz: 0, heading: Math.atan2(arena.alongX, arena.alongZ), hearts: HEROES[kind].hearts, act: 'free', t: 0, swing: 0, dashes: DASH.charges, safe: 0, y: 0, vy: 0, landed: 9, floor: 0 };
    this.rest = 1.6;
  }

  /** How many are still to beat in this wave. */
  private get charges(): number { return this.had.has('espresso') ? ESPRESSO.charges : DASH.charges; }
  private get recharge(): number { return this.had.has('espresso') ? ESPRESSO.recharge : DASH.recharge; }
  private get runs(): number { return HEROES[this.hero.kind].run * (this.had.has('espresso') ? ESPRESSO.run : 1); }
  get mostHearts(): number { return HEROES[this.hero.kind].hearts; }
  /** Feet on something. */
  private get standing(): boolean { return this.hero.y === this.hero.floor && this.hero.vy === 0; }
  get left(): number { return this.toCome.length + this.foes.length; }
  /** Whether the waves are over and it's Old Palouse's turn. */
  get bossTime(): boolean { return !!this.boss && this.wave >= this.waves.length && !this.won; }
  /** Whether a wave is on (not the moment before one, or after the last). */
  get fighting(): boolean { return this.rest <= 0 && !this.won && !this.gifts.length; }

  /** How ready each hero's two big moves and spell are, from 0 to 1. */
  get ready(): Record<Toss, number> {
    const cook = this.hero.kind === 'cook';
    return { special: cook ? this.lid.ready : 1 - this.slamIn / RIPPLE.recharge, area: 1 - this.areaIn / (cook ? SOUP : WHIRL).recharge, magic: 1 - this.magicIn / (cook ? KITCHEN : WHEAT).recharge };
  }
  private get swingsOf(): readonly Swing[] { return HEROES[this.hero.kind].swings; }

  step(dt: number, wish: Wish): void {
    this.events = [];
    if (dt <= 0) return;
    if (!this.won) this.time += dt;
    this.chainLeft -= dt;
    if (this.chainLeft <= 0) this.chain = 0;
    this.stepHero(dt, wish);
    this.events.push(...this.lid.step(dt, this.hero, this.foes, (x, z, r) => this.walls(x, z, r) ?? this.blockAt(x, z, r, this.lid.y + 0.95), (f, nx, nz) => this.blow(f, nx, nz, LID.damage, LID.knock)));
    this.slamIn = Math.max(0, this.slamIn - dt);
    this.areaIn = Math.max(0, this.areaIn - dt);
    this.magicIn = Math.max(0, this.magicIn - dt);
    this.stepSoup(dt);
    this.stepRipple(dt);
    this.stepWhirl(dt);
    this.stepKitchen(dt);
    this.stepWheat(dt);
    if (this.hero.kind === 'farmer' && this.hero.act === 'dash') this.barge();
    this.stepBoss(dt);
    for (const foe of this.foes) if (foe.kind !== 'palouse') this.stepFoe(foe, dt);
    this.stepPeas(dt);
    for (const b of this.burstHay) b.left -= dt;
    this.burstHay = this.burstHay.filter((b) => b.left > 0);
    this.stepBlocks(dt);
    this.stepWheels(dt);
    this.stepRunaway(dt);
    this.stepClock(dt);
    this.stepVat(dt);
    this.foes = this.foes.filter((f) => f.hearts > -100);
    this.keepApart(dt);
    this.direct(dt);
  }

  /* the hero */

  private stepHero(dt: number, wish: Wish): void {
    const h = this.hero;
    h.t += dt;
    h.safe = Math.max(0, h.safe - dt);
    // Every press of attack gets one swing, as soon as the hero's free to. Holding it winds up a powered one.
    if (wish.attack && !this.attackWas) this.askedAttack = true;
    this.attackWas = wish.attack;
    if (h.act === 'down') this.askedAttack = false;
    // The other moves' presses are remembered for a moment, so one made a touch early still works.
    this.dashKey.read(wish.dash, dt);
    this.jumpKey.read(wish.jump, dt);
    this.lidKey.read(wish.special, dt);
    this.soupKey.read(wish.area, dt);
    this.magicKey.read(wish.magic, dt);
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
    if (this.jumpKey.wanted && this.standing && h.act !== 'hurt' && h.act !== 'dash') this.jump();
    // So do the two big moves and the spell, once each is ready.
    if (h.act === 'free' || h.act === 'cheer' || h.act === 'charge' || (h.act === 'swing' && h.t >= this.swingsOf[h.swing].until)) {
      if (this.magicKey.wanted && this.magicIn <= 0 && this.standing) this.begin('magic', wish, mx, mz);
      else if (this.lidKey.wanted && this.ready.special >= 1 && (h.kind === 'cook' || this.standing)) this.begin('special', wish, mx, mz);
      else if (this.soupKey.wanted && this.areaIn <= 0 && this.standing) this.begin('area', wish, mx, mz);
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
    else if (h.act === 'charge') this.charging(dt, mx, mz, wish);
    else if (h.act === 'special' || h.act === 'area' || h.act === 'magic') this.tossing(dt, mx, mz);
    if (h.act === 'free' || h.act === 'cheer') {
      if (this.askedAttack) this.swing(0, mx, mz, wish);
      else if (wish.attack && this.standing) this.windUp();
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
    this.barged.clear();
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
    this.askedAttack = false;
    this.cleared = false;
    this.events.push({ kind: 'jump', x: h.x, z: h.z });
  }

  /** Up and down again. A dash in mid-air flies level until it's done. */
  private fall(dt: number): void {
    const h = this.hero;
    h.landed += dt;
    h.floor = topUnder(this.blocks, h.x, h.z, h.y + LEDGE);
    if (h.y <= h.floor && h.vy <= 0 && h.act !== 'dash' && h.act !== 'down' && this.springy(h.x, h.z, h.floor)) { this.bounce(); return; }
    if (this.standing) { this.peak = h.y; return; }
    if (h.act === 'dash') { h.vy = 0; return; }
    h.y += h.vy * dt;
    h.vy -= JUMP.gravity * dt;
    this.peak = Math.max(this.peak, h.y);
    if (h.vy > 0 || h.y > h.floor) return;
    if (h.act !== 'down' && this.springy(h.x, h.z, h.floor)) { this.bounce(); return; }
    const hard = this.peak - h.floor >= CANNONBALL.from;
    h.y = this.peak = h.floor;
    h.vy = h.landed = 0;
    this.events.push({ kind: 'touchdown', x: h.x, z: h.z, hard });
    if (hard) this.cannonball();
    else if (h.kind === 'farmer') this.shove(h.x, h.z, THUMP.r, THUMP.shove);
  }

  private springy(x: number, z: number, floor: number): boolean { return floor > 0 && this.blocks.some((b) => b.kind === 'stall' && b.top === floor && !!pushOffBlock(b, x, z, 0.13)); }
  /** Off an awning, and up again. */
  private bounce(): void {
    const h = this.hero;
    h.y = this.peak = h.floor;
    h.vy = AWNING.hero;
    this.cleared = false;
    this.events.push({ kind: 'bounced', x: h.x, z: h.z, hero: true });
  }

  /** Down on top of them from something high. */
  private cannonball(): void {
    const h = this.hero;
    for (const f of this.foes) {
      const dx = f.x - h.x, dz = f.z - h.z, far = Math.hypot(dx, dz) || 0.001;
      if (far > CANNONBALL.r + FOES[f.kind].r || f.hearts <= 0 || loose(f) || Math.abs(f.y - h.y) > 1) continue;
      this.blow(f, dx / far, dz / far, CANNONBALL.damage, CANNONBALL.knock, true);
    }
  }

  private windUp(): void {
    this.hero.act = 'charge';
    this.hero.t = 0;
    this.events.push({ kind: 'charge' });
  }

  /** Winding up for as long as the button's held. Let go once it's full for the powered swing; before that, nothing comes of it. */
  private charging(dt: number, mx: number, mz: number, wish: Wish): void {
    const h = this.hero, ease = 1 - Math.exp(-dt * 16), want = this.wanted(wish, mx, mz);
    h.vx += (mx * this.runs * CHARGE.walk - h.vx) * ease;
    h.vz += (mz * this.runs * CHARGE.walk - h.vz) * ease;
    if (want !== null) h.heading = turn(h.heading, want, dt * 14);
    if (h.t >= CHARGE.full && h.t - dt < CHARGE.full) this.events.push({ kind: 'charged' });
    if (wish.attack) return;
    if (h.t >= CHARGE.full) this.swing(POWER, mx, mz, wish);
    else h.act = 'free';
  }

  private swing(which: number, mx: number, mz: number, wish: Wish): void {
    const h = this.hero;
    h.act = 'swing';
    h.swing = which;
    h.t = 0;
    this.swings++;
    this.askedAttack = false;
    // Towards where you point or push, bent gently to the nearest one that way.
    const want = this.wanted(wish, mx, mz);
    const foe = this.aimedAt(want ?? h.heading, want === null ? Math.PI : 1.15);
    h.heading = foe ? Math.atan2(foe.x - h.x, foe.z - h.z) : want ?? h.heading;
    // And a step in, as far as it takes to reach them.
    const gap = foe ? Math.hypot(foe.x - h.x, foe.z - h.z) - 1.25 - stout(foe.kind) : 0.55;
    this.lunge = Math.min(2.1, Math.max(0.12, gap)) / this.swingsOf[which].until;
    this.events.push({ kind: 'swing', swing: which });
  }

  /** Which way you point or push, if you do. */
  private wanted(wish: Wish, mx: number, mz: number): number | null {
    if (wish.aim) return Math.atan2(wish.aim.x - this.hero.x, wish.aim.z - this.hero.z);
    return Math.hypot(mx, mz) > 0.05 ? Math.atan2(mx, mz) : null;
  }

  /** Winds up to throw the lid or the soup, or cast a spell, facing whoever it's for. */
  private begin(act: Toss, wish: Wish, mx: number, mz: number): void {
    const h = this.hero, want = this.wanted(wish, mx, mz), foe = this.aimedAt(want ?? h.heading, want === null ? Math.PI : 0.8, act === 'special' ? LID.reach : act === 'magic' ? WHEAT.reach : 6);
    h.act = act;
    h.t = 0;
    h.heading = foe ? Math.atan2(foe.x - h.x, foe.z - h.z) : want ?? h.heading;
    if (act === 'magic' && h.kind === 'farmer') h.heading = this.fullest(want ?? h.heading, want === null ? Math.PI : 0.6);
    this.thrownAt = foe;
    ({ special: this.lidKey, area: this.soupKey, magic: this.magicKey })[act].used();
  }

  private tossing(dt: number, mx: number, mz: number): void {
    const h = this.hero, act = h.act as Toss, ease = 1 - Math.exp(-dt * 20), farmer = h.kind === 'farmer', drift = this.runs * (farmer ? 0.15 : 0.35);
    const [at, end] = TOSSES[h.kind][act], now = h.t >= at && h.t - dt < at;
    h.vx += (mx * drift - h.vx) * ease;
    h.vz += (mz * drift - h.vz) * ease;
    if (now && act === 'magic') this.cast();
    else if (now && farmer) this.release(act === 'special');
    else if (now && act === 'special') { this.lid.throw(h.x, h.z, h.heading, this.thrownAt); this.events.push({ kind: 'throw' }); }
    else if (now) {
      // Onto whoever it's for if they're close, or a couple of strides ahead.
      const f = this.thrownAt, far = f ? Math.max(1.4, Math.min(SOUP.ahead * 1.5, Math.hypot(f.x - h.x, f.z - h.z))) : SOUP.ahead;
      this.soupTo = { x: h.x + Math.sin(h.heading) * far, z: h.z + Math.cos(h.heading) * far };
      this.areaIn = SOUP.recharge;
      this.soupFlies = SOUP.lands - SOUP.releases;
      this.events.push({ kind: 'pour', ...this.soupTo });
    }
    if (h.t >= end) h.act = 'free';
  }

  /** The Farmer's hammer comes down, or lets the whirlwind go. */
  private release(slam: boolean): void {
    const h = this.hero, ahead = slam ? 1.3 : WHIRL.ahead, x = h.x + Math.sin(h.heading) * ahead, z = h.z + Math.cos(h.heading) * ahead;
    if (slam) { this.slamIn = RIPPLE.recharge; this.rippled.clear(); this.ripple = { x, z, r: 0.4 }; } else { this.areaIn = WHIRL.recharge; this.whirl = { x, z, t: 0 }; }
    this.events.push({ kind: slam ? 'slam' : 'whirl', x, z });
  }

  /** The spell begins. From here it goes on by itself, whatever the hero does next. */
  private cast(): void {
    const h = this.hero;
    if (h.kind === 'cook') {
      this.magicIn = KITCHEN.recharge;
      this.kitchen = { t: 0, served: [] };
      this.nextServe = KITCHEN.leaves;
      this.events.push({ kind: 'kitchen' });
      return;
    }
    this.magicIn = WHEAT.recharge;
    this.reaped.clear();
    this.wheat = { x: h.x, z: h.z, heading: h.heading, front: WHEAT.from, t: 0 };
    this.events.push({ kind: 'wheat', x: h.x + Math.sin(h.heading) * WHEAT.from, z: h.z + Math.cos(h.heading) * WHEAT.from });
  }

  /** One utensil after another picks the nearest enemy nobody's gone to yet, and goes. */
  private stepKitchen(dt: number): void {
    const k = this.kitchen, h = this.hero;
    if (!k) return;
    k.t += dt;
    for (const s of k.served) {
      const landing = s.t < KITCHEN.flies && s.t + dt >= KITCHEN.flies, here = s.foe.hearts > 0;
      s.t += dt;
      if (here && s.t < KITCHEN.flies + dt) { s.x = s.foe.x; s.y = s.foe.y; s.z = s.foe.z; }
      if (!landing || !here) continue;
      const dx = s.x - h.x, dz = s.z - h.z, far = Math.hypot(dx, dz) || 0.001;
      this.blow(s.foe, dx / far, dz / far, KITCHEN.damage, KITCHEN.knock, true);
    }
    if (k.t >= this.nextServe && k.t < KITCHEN.lasts && k.served.length < KITCHEN.count) {
      const foe = this.unserved(k);
      if (foe) { k.served.push({ foe, x: foe.x, y: foe.y, z: foe.z, t: 0 }); this.nextServe = k.t + KITCHEN.apart; this.events.push({ kind: 'serve', which: k.served.length - 1 }); }
    }
    const busy = k.served.length < KITCHEN.count ? k.t < KITCHEN.lasts + KITCHEN.bows : false;
    if (!busy && k.served.every((s) => s.t > KITCHEN.flies + KITCHEN.bows)) this.kitchen = null;
  }

  /** The way, no more than `within` off `heading`, that the wheat would come up under the most of them. */
  private fullest(heading: number, within: number): number {
    const h = this.hero, up = this.foes.filter((f) => f.hearts > 0 && f.act !== 'arrive');
    let best = heading, most = 0;
    for (const f of up) {
      const way = Math.atan2(f.x - h.x, f.z - h.z), off = Math.abs(between(heading, way));
      if (off > within) continue;
      // (Of two as good, the nearer to where you're pointing.)
      const caught = up.filter((o) => inWheat({ x: h.x, z: h.z, heading: way, front: WHEAT.reach }, o)).length - off * 0.1;
      if (caught > most) { most = caught; best = way; }
    }
    return best;
  }

  private unserved(k: Kitchen): Foe | null {
    const h = this.hero;
    let best: Foe | null = null, least: number = KITCHEN.reach;
    for (const f of this.foes) {
      const far = Math.hypot(f.x - h.x, f.z - h.z);
      if (far >= least || f.hearts <= 0 || f.act === 'arrive' || (f.kind !== 'palouse' && k.served.some((s) => s.foe === f))) continue;
      least = far; best = f;
    }
    return best;
  }

  /** The wheat bursts up further and further out, throwing each it comes up under. */
  private stepWheat(dt: number): void {
    const w = this.wheat;
    if (!w) return;
    w.t += dt;
    if (w.front < WHEAT.reach) {
      w.front = Math.min(WHEAT.reach, w.front + WHEAT.speed * dt);
      for (const f of this.foes) {
        if (this.reaped.has(f.id) || f.hearts <= 0 || f.act === 'arrive') continue;
        const met = inWheat(w, f);
        if (!met) continue;
        this.reaped.add(f.id);
        const out = w.heading + 0.5 * met.side;
        this.blow(f, Math.sin(out), Math.cos(out), WHEAT.damage, WHEAT.knock, true);
        f.vy = WHEAT.up;
      }
    }
    if (w.t >= WHEAT.lasts) this.wheat = null;
  }

  /** The street lifts under everyone as the ripple goes by. */
  private stepRipple(dt: number): void {
    const w = this.ripple;
    if (!w) return;
    w.r += RIPPLE.speed * dt;
    for (const f of this.foes) {
      if (this.rippled.has(f.id) || f.hearts <= 0 || f.y > 1 || f.act === 'arrive' || f.act === 'flung' || f.act === 'whirled') continue;
      const dx = f.x - w.x, dz = f.z - w.z, far = Math.hypot(dx, dz) || 0.001;
      if (far > w.r) continue;
      this.rippled.add(f.id);
      this.blow(f, dx / far, dz / far, RIPPLE.damage, RIPPLE.knock, true);
      f.vy = RIPPLE.up;
    }
    if (w.r >= RIPPLE.reach) this.ripple = null;
  }

  /** Round and round they go, in towards the middle, until it bursts and flings them all ways. */
  private stepWhirl(dt: number): void {
    const w = this.whirl;
    if (!w) return;
    w.t += dt;
    const done = w.t >= WHIRL.lasts, caught = this.foes.filter((f) => f.act === 'whirled');
    if (!done) {
      for (const f of this.foes) if (f.hearts > 0 && f.act !== 'arrive' && f.act !== 'flung' && f.act !== 'whirled' && f.kind !== 'palouse' && Math.hypot(f.x - w.x, f.z - w.z) < WHIRL.pulls) { f.act = 'whirled'; f.t = 0; }
      return;
    }
    this.whirl = null;
    this.events.push({ kind: 'whirl-burst', x: w.x, z: w.z, caught: caught.length });
    // (Old Palouse is far too big to go round, but he feels it.)
    for (const f of this.foes) if (f.kind === 'palouse' && f.hearts > 0 && Math.hypot(f.x - w.x, f.z - w.z) < WHIRL.pulls) this.blow(f, 0, 0, WHIRL.damage * 2, 0, true);
    for (const f of caught) { const d = Math.hypot(f.x - w.x, f.z - w.z) || 0.001; this.blow(f, (f.x - w.x) / d, (f.z - w.z) / d, WHIRL.damage, WHIRL.knock, true); }
  }

  private spun(f: Foe, dt: number): void {
    const w = this.whirl;
    if (!w) { this.fling(f, 0, 0, 0, 0); return; }
    const dx = f.x - w.x, dz = f.z - w.z, far = Math.hypot(dx, dz) || 0.001, wants = 0.9 + 0.35 * (f.id % 3), nx = dx / far, nz = dz / far, round = 5 + 4 * Math.min(1, f.t * 2), ease = 1 - Math.exp(-dt * 9);
    f.vx += (-nx * (far - wants) * 9 + nz * round - f.vx) * ease;
    f.vz += (-nz * (far - wants) * 9 - nx * round - f.vz) * ease;
    f.y += (0.5 + 0.55 * (f.id % 4) + 0.2 * Math.sin(f.t * 5 + f.id) - f.y) * (1 - Math.exp(-dt * 3));
  }

  /** His shoulder goes through them like a door. */
  private barge(): void {
    const h = this.hero;
    for (const f of this.foes) {
      if (this.barged.has(f.id) || f.hearts <= 0 || f.act === 'arrive' || f.act === 'flung' || f.act === 'whirled' || Math.abs(f.y - h.y) > 1.3 || Math.hypot(f.x - h.x, f.z - h.z) > BARGE.r + ROLY.r + stout(f.kind)) continue;
      this.barged.add(f.id);
      const out = h.heading + Math.sign(between(h.heading, Math.atan2(f.x - h.x, f.z - h.z)) || 1) * 0.55;
      this.events.push({ kind: 'barge', foe: f });
      this.blow(f, Math.sin(out), Math.cos(out), BARGE.damage, BARGE.knock, true);
    }
  }

  /** Pushes everyone close by back a step. */
  private shove(x: number, z: number, r: number, speed: number, but?: Foe): void {
    for (const o of this.foes) {
      if (o === but || o.kind === 'palouse' || o.hearts <= 0 || o.y > 1 || o.act === 'arrive' || o.act === 'flung' || o.act === 'whirled' || o.act === 'stuck') continue;
      const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 0.001;
      if (d > r) continue;
      o.act = 'stagger'; o.t = 0; o.lasts = 0.5; o.tangled = false;
      o.vx = (dx / d) * speed; o.vz = (dz / d) * speed;
    }
  }

  /** The soup in the air, then on the street, and everyone who treads in it. */
  private stepSoup(dt: number): void {
    const landing = this.soupFlies > 0 && this.soupFlies <= dt;
    this.soupFlies -= dt;
    if (landing) { this.puddle = { ...this.soupTo, t: 0 }; this.events.push({ kind: 'splat', ...this.soupTo }); }
    const p = this.puddle;
    if (!p) return;
    p.t += dt;
    if (p.t > SOUP.lasts) { this.puddle = null; return; }
    for (const f of this.foes) {
      if (f.hearts <= 0 || f.y > 0.2 || f.kind === 'drift' || f.act === 'arrive' || f.act === 'flung' || f.act === 'whirled' || f.act === 'skid') continue;
      const dx = f.x - p.x, dz = f.z - p.z, far = Math.hypot(dx, dz) || 0.001;
      if (far > SOUP.r) continue;
      if (landing) { f.hearts = Math.max(1, f.hearts - SOUP.damage); this.events.push({ kind: 'hit', foe: f, heavy: false, returned: false }); }
      if (f.kind === 'palouse') { if (landing) this.boss?.struck((e) => this.events.push(e)); continue; }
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

  private wet(f: Foe): boolean { const p = this.puddle; if (this.vat?.wet(f.x, f.z)) return true; return !!p && Math.hypot(f.x - p.x, f.z - p.z) < SOUP.r; }

  /** The nearest to the way you face, close enough. */
  private aimedAt(heading: number, within: number, reach = 4.4): Foe | null {
    const h = this.hero;
    let best: Foe | null = null, least = Infinity;
    for (const f of this.foes) {
      if (f.act === 'arrive' || (f.act === 'flung' && f.hearts <= 0)) continue;
      const far = Math.max(0, Math.hypot(f.x - h.x, f.z - h.z) - stout(f.kind)), off = Math.abs(between(heading, Math.atan2(f.x - h.x, f.z - h.z)));
      if (far > reach || off > within) continue;
      const cost = far + off * 1.3;
      if (cost < least) { least = cost; best = f; }
    }
    return best;
  }

  private swinging(dt: number, mx: number, mz: number, wish: Wish): void {
    const h = this.hero, s = this.swingsOf[h.swing];
    const going = h.t < s.until && !(s.steer && Math.hypot(mx, mz) > 0.05) ? this.lunge : 0, ease = 1 - Math.exp(-dt * 26), drift = h.t < s.until ? s.steer ?? 0.1 : 0.4;
    h.vx += (Math.sin(h.heading) * going + mx * this.runs * drift - h.vx) * ease;
    h.vz += (Math.cos(h.heading) * going + mz * this.runs * drift - h.vz) * ease;
    if (h.t >= s.lands && h.t - dt < s.until) this.strike(s);
    if (h.t >= s.next && this.askedAttack) this.swing(h.swing < LADDER ? (h.swing + 1) % LADDER : 0, mx, mz, wish);
    else if (h.t >= s.next && wish.attack && this.standing) this.windUp();
    else if (h.t >= s.end || (h.t >= s.next && Math.hypot(mx, mz) > 0.05)) h.act = 'free';
  }

  private strike(s: Swing): void {
    const h = this.hero;
    for (const f of this.foes) {
      if (f.hitBy === this.swings || f.act === 'arrive' || f.hearts <= 0) continue;
      const dx = f.x - h.x, dz = f.z - h.z, far = Math.hypot(dx, dz);
      // (One that floats is out of reach, unless you jump for it.)
      if (far > s.reach + ROLY.r + stout(f.kind) || f.y - h.y > 1.7 || Math.abs(between(h.heading, Math.atan2(dx, dz))) > s.arc / 2) continue;
      f.hitBy = this.swings;
      // Met while it's rolling or diving at you, it's batted straight back.
      const returned = f.act === 'roll' || f.act === 'dive';
      const away = far > 0.01 ? Math.atan2(dx, dz) : h.heading, dir = s.heavy ? away : h.heading + between(h.heading, away) * 0.4;
      this.blow(f, Math.sin(dir), Math.cos(dir), s.damage, s.knock, s.heavy, returned);
    }
    if (this.wheeled !== this.swings) for (const w of this.wheels) {
      const dx = w.x - h.x, dz = w.z - h.z, far = Math.hypot(dx, dz);
      if (w.state !== 'waiting' || far > s.reach + WHEEL.r || h.y > 1.8 || Math.abs(between(h.heading, Math.atan2(dx, dz))) > s.arc / 2) continue;
      this.wheeled = this.swings;
      // The way you're facing, as near as makes no odds.
      const way = h.heading + between(h.heading, Math.atan2(dx, dz)) * 0.3;
      this.sendWheel(w, Math.sin(way), Math.cos(way), s.heavy ? WHEEL.heavy : WHEEL.push);
    }
    for (const p of this.peas) {
      const dx = p.x - h.x, dz = p.z - h.z;
      if (p.back || Math.hypot(dx, dz) > s.reach + 0.5 || Math.abs(between(h.heading, Math.atan2(dx, dz))) > s.arc / 2) continue;
      // Back at whoever's nearest to the way you're facing, a Snap if there is one.
      const to = this.aimedAt(h.heading, 1, PEA.reach), way = to ? Math.atan2(to.x - p.x, to.z - p.z) : h.heading;
      const y = p.y ?? PEA_HIGH, away = to ? Math.max(1, Math.hypot(to.x - p.x, to.z - p.z)) : 8;
      Object.assign(p, { back: true, gone: 0, y, climb: ((to?.y ?? 0) + PEA_HIGH - y) / away, vx: Math.sin(way) * PEA.home, vz: Math.cos(way) * PEA.home });
      this.events.push({ kind: 'batted', x: p.x, z: p.z });
    }
  }

  /** Lands a blow going `nx`, `nz`: it staggers, or goes flying if that's the end of it or the blow's a heavy one. */
  private blow(f: Foe, nx: number, nz: number, damage: number, knock: number, heavy = false, returned = false): void {
    if (f.kind === 'palouse') { this.dent(f, damage, heavy); return; }
    // (Stuck by the nose, a Drift can't ride a blow.)
    f.hearts -= returned ? f.hearts : damage * (f.act === 'stuck' ? 2 : 1);
    const done = f.hearts <= 0;
    this.events.push({ kind: 'hit', foe: f, heavy: heavy || returned || done, returned });
    if (returned) this.fling(f, nx, nz, 19, 4.5);
    else if (heavy || done) this.fling(f, nx, nz, heavy ? knock : 12.5, 6.2);
    else {
      f.act = 'stagger'; f.t = 0; f.lasts = 0.42; f.vx = nx * knock; f.vz = nz * knock;
      if ((f.tangled = this.had.has('peas'))) this.tangle(f);
    }
  }

  /** Old Palouse doesn't stagger or fly, he only gets crosser. Lying on his front, he feels it twice as much. */
  private dent(f: Foe, damage: number, heavy: boolean): void {
    if (f.act === 'beaten' || f.act === 'roar') return;
    f.hearts -= damage * (f.act === 'stuck' ? 2 : 1);
    this.events.push({ kind: 'hit', foe: f, heavy, returned: false });
    this.boss?.struck((e) => this.events.push(e));
  }

  private stepBoss(dt: number): void {
    const { boss, hero } = this, f = boss?.foe;
    if (!boss) return;
    boss.step(dt, {
      hero, random: this.random, others: this.foes.reduce((n, o) => n + (o.kind !== 'palouse' && o.hearts > 0 ? 1 : 0), 0),
      hurt: (x, z, level) => this.hurt(x, z, level),
      tell: (event) => this.events.push(event),
      sneeze: (from, many) => { for (let i = 0; i < Math.min(many, this.mostAtOnce - this.foes.length); i++) this.sneezed(from, i - (many - 1) / 2); },
      roomBy: (x, z) => { const b = { x, z, y: 9 }; for (let i = 0; i < 3; i++) this.contain(b, PALOUSE.r); return b; },
      flatten: (x, z, r) => {
        for (const b of this.blocks) if (b.kind === 'hay' && b.gone <= 0 && pushOffBlock(b, x, z, r)) { for (const o of this.blocks) if (o.pile === b.pile) o.gone = STACKED_AGAIN; this.events.push({ kind: 'street', on: 'hay', x: b.x, z: b.z, caught: 0 }); }
        for (const o of this.foes) { const dx = o.x - x, dz = o.z - z, far = Math.hypot(dx, dz) || 0.001; if (o.kind !== 'palouse' && o.hearts > 0 && !loose(o) && far < r + 0.4) this.blow(o, dx / far, dz / far, 1, 10, true); }
      },
    });
    if (!f || f.act === 'arrive' || f.act === 'flop') return;
    if (f.act === 'beaten') {
      // He keels over slowly, and everyone else goes with him.
      for (const o of this.foes) if (o !== f && o.act !== 'arrive') this.pop(o);
      if (f.t >= PALOUSE.falls) this.pop(f);
      return;
    }
    f.x += f.vx * dt; f.z += f.vz * dt;
    this.contain(f, PALOUSE.r);
  }

  /** Out of his nose, over his head and down in front of him. */
  private sneezed(f: Foe, aside: number): void {
    let to = { x: f.x, z: f.z };
    for (let i = 0; i < 8; i++) {
      const way = f.heading + aside * 0.55 + (this.random() - 0.5) * 0.3 * (i + 1), far = 5 + this.random() * 2.5 - i * 0.3;
      to = { x: f.x + Math.sin(way) * far, z: f.z + Math.cos(way) * far };
      if (this.clear(to.x, to.z, 0.7)) break;
    }
    this.edge(to, 0.7);
    this.comeIn('roly', { x: f.x + Math.sin(f.heading) * PALOUSE.r, z: f.z + Math.cos(f.heading) * PALOUSE.r }, to);
  }

  /** Sweet peas shoot up round it, and catch hold of whoever's beside it. */
  private tangle(f: Foe): void {
    f.lasts = PEAS.tangle;
    for (const o of this.foes) {
      if (o === f || o.kind === 'palouse' || o.hearts <= 0 || (o.act !== 'walk' && o.act !== 'windup' && o.act !== 'dizzy') || Math.hypot(o.x - f.x, o.z - f.z) > PEAS.spread) continue;
      o.act = 'stagger'; o.t = 0; o.lasts = PEAS.spreads; o.vx = o.vz = 0; o.tangled = true;
    }
  }

  /** `level` is how high up it's happening. */
  private hurt(fromX: number, fromZ: number, level = 0): void {
    const h = this.hero;
    if (h.act === 'down' || h.act === 'magic' || this.won || this.boss?.beaten || this.gifts.length) return;
    if (h.y - level < -1) return;
    if (h.y - level > JUMP.clears) {
      if (!this.cleared && !this.standing) { this.cleared = true; this.events.push({ kind: 'dodged', over: true }); }
      return;
    }
    if (h.safe > 0) { if (h.act === 'dash') this.events.push({ kind: 'dodged', over: false }); return; }
    h.hearts--;
    h.safe = MERCY;
    const steady = HEROES[h.kind].steady && h.hearts > 0 && (h.act === 'swing' || h.act === 'special' || h.act === 'area');
    this.events.push({ kind: 'hurt', steady });
    if (steady) return;
    const dx = h.x - fromX, dz = h.z - fromZ, d = Math.hypot(dx, dz) || 1;
    h.vx = (dx / d) * 9; h.vz = (dz / d) * 9;
    h.heading = Math.atan2(-dx, -dz);
    h.t = 0;
    if (h.hearts > 0) { h.act = 'hurt'; return; }
    h.act = 'down';
    this.falls++;
    this.events.push({ kind: 'down' });
  }

  /** A neighbour helps you up, and the wave starts again: there's no game over. */
  private getUp(): void {
    const h = this.hero;
    h.act = 'free'; h.t = 0; h.hearts = this.mostHearts; h.safe = 1.5; h.dashes = this.charges;
    // (Beaten while you were sat down, Old Palouse stays beaten.)
    if (this.boss?.beaten) { this.events.push({ kind: 'up' }); return; }
    this.foes = this.peas = this.burstHay = [];
    this.puddle = this.ripple = this.whirl = this.kitchen = this.wheat = null;
    this.lid.putBack();
    for (const b of this.blocks) b.gone = 0;
    for (const w of this.wheels) w.putBack();
    this.runaway?.putBack();
    this.clock?.putBack();
    this.vat?.putBack();
    this.boss?.leave();
    this.toCome = [];
    this.rest = BREATHER * 0.7;
    this.events.push({ kind: 'up' });
  }

  /* the foes */

  /** Peas in the air: they burst on you, on walls, or once batted back on whoever they meet. */
  private stepPeas(dt: number): void {
    const h = this.hero;
    for (const p of this.peas) {
      const speed = Math.hypot(p.vx, p.vz);
      p.x += p.vx * dt; p.z += p.vz * dt;
      p.gone += speed * dt;
      const high = p.y = Math.max(0.5, (p.y ?? PEA_HIGH) + (p.climb ?? 0) * speed * dt);
      const met = p.back ? this.foes.find((f) => f.hearts > 0 && f.act !== 'arrive' && f.act !== 'flung' && Math.hypot(f.x - p.x, f.z - p.z) < FOES[f.kind].r + PEA.r + 0.1) : undefined;
      if (met) this.blow(met, p.vx / speed, p.vz / speed, PEA.damage, 7);
      const hero = !p.back && Math.hypot(h.x - p.x, h.z - p.z) < HERO_R + PEA.r, before = h.hearts;
      if (hero) this.hurt(p.x - p.vx, p.z - p.vz, high - PEA_HIGH);
      if (!met && h.hearts === before && p.gone < PEA.reach && !this.walls(p.x, p.z, PEA.r) && !this.blockAt(p.x, p.z, PEA.r, high)) continue;
      p.gone = Infinity;
      this.events.push({ kind: 'splat-pea', x: p.x, z: p.z });
    }
    this.peas = this.peas.filter((p) => p.gone < Infinity);
  }

  private spit(f: Foe): void {
    const way = f.heading + (f.rolled - (SNAP.peas - 1) / 2) * SNAP.fan * f.side;
    this.peas.push({ x: f.x + Math.sin(way) * 0.6, z: f.z + Math.cos(way) * 0.6, vx: Math.sin(way) * PEA.speed, vz: Math.cos(way) * PEA.speed, gone: 0, back: false, y: f.y + PEA_HIGH, climb: (this.hero.floor - f.y) / Math.max(1.5, Math.hypot(this.hero.x - f.x, this.hero.z - f.z)) });
    f.rolled++;
    this.events.push({ kind: 'spit', foe: f });
  }

  /** Down on its nose, catching you if you're still there. */
  private bump(f: Foe, far: number): void {
    f.act = 'stuck'; f.t = f.vx = f.vz = 0; f.y = f.onto ?? 0;
    this.events.push({ kind: 'bump', foe: f });
    if (far < DRIFT.bump + HERO_R) this.hurt(f.x, f.z, f.y);
  }

  private stepFoe(f: Foe, dt: number): void {
    const h = this.hero, dx = h.x - f.x, dz = h.z - f.z, far = Math.hypot(dx, dz) || 0.001, toHero = Math.atan2(dx, dz);
    f.t += dt;
    switch (f.act) {
      case 'arrive': {
        const u = Math.min(1, f.t / f.lasts);
        f.x = f.from.x + (f.to.x - f.from.x) * u; f.z = f.from.z + (f.to.z - f.from.z) * u;
        f.y = 4 * 2.3 * u * (1 - u);
        f.heading = Math.atan2(f.to.x - f.from.x, f.to.z - f.from.z);
        if (u >= 1) { f.y = Math.max(0, f.y); f.act = 'walk'; f.t = 0; this.events.push({ kind: 'land', x: f.x, z: f.z }); }
        return;
      }
      case 'walk': {
        if (f.kind === 'snap' && this.upThere(f, dt, far, toHero)) break;
        const want = h.act === 'down' ? 4 : f.keeps, near = (far - want) / 1.2;
        const inward = Math.max(-0.7, Math.min(1, near)), steep = f.kind === 'roly' ? this.fromUphill(f) : null, round = steep === null ? f.side * (1 - Math.min(1, Math.abs(near)) * 0.75) : Math.max(-1, Math.min(1, steep * 1.6));
        const wx = (dx / far) * inward + (dz / far) * round, wz = (dz / far) * inward - (dx / far) * round, ease = 1 - Math.exp(-dt * 7);
        const speed = FOES[f.kind].walk * (far > f.keeps + 3.5 ? 1.7 : steep !== null && Math.abs(steep) > UPHILL.behind ? UPHILL.hurry : 1);
        if (f.kind === 'drift') f.y += (DRIFT.floats - f.y) * (1 - Math.exp(-dt * 3.5));
        f.vx += (wx * speed - f.vx) * ease; f.vz += (wz * speed - f.vz) * ease;
        f.heading = turn(f.heading, toHero, dt * 8);
        if ((steep === null || Math.abs(steep) < UPHILL.behind || f.t > UPHILL.patience) && this.mayWindUp(f, far)) this.windUpFoe(f);
        break;
      }
      case 'climb': {
        const u = Math.min(1, f.t / f.lasts), up = f.onto ?? 0;
        f.x = f.from.x + (f.to.x - f.from.x) * u; f.z = f.from.z + (f.to.z - f.from.z) * u;
        f.y = up * u + 4 * 0.8 * u * (1 - u);
        f.heading = turn(f.heading, toHero, dt * 6);
        if (u >= 1) { f.y = up; f.act = 'walk'; f.t = 0.5; }
        return;
      }
      case 'windup': {
        const is = FOES[f.kind];
        f.vx = f.vz = 0;
        if (f.t < is.locks) { f.heading = turn(f.heading, toHero, dt * 9); f.to = { x: h.x, z: h.z }; f.onto = h.floor; f.pace = this.onSlope(f.x, f.z, Math.sin(f.heading), Math.cos(f.heading), SLOPE.roll); }
        if (h.act === 'down') { f.act = 'walk'; f.t = 0; } else if (f.t >= is.windup) this.attack(f);
        break;
      }
      case 'spit':
        if (f.rolled < SNAP.peas && f.t >= f.rolled * SNAP.apart) this.spit(f);
        if (f.t >= SNAP.spit) { f.act = 'walk'; f.t = 0; }
        break;
      case 'dive': {
        const u = Math.min(1, f.t / DRIFT.dive);
        f.x = f.from.x + (f.to.x - f.from.x) * u; f.z = f.from.z + (f.to.z - f.from.z) * u;
        f.y = f.vy + ((f.onto ?? 0) - f.vy) * u * u;
        if (u >= 1) this.bump(f, Math.hypot(h.x - f.x, h.z - f.z));
        return;
      }
      case 'stuck':
        // (On a stack that's burst since, it drops to the street.)
        if (f.y > 0) f.y = Math.max(topUnder(this.blocks, f.x, f.z, f.y + 0.05), f.y - 6 * dt);
        if (f.t >= DRIFT.stuck) { f.act = 'walk'; f.t = 0; }
        break;
      case 'roll':
        f.vx = Math.sin(f.heading) * ROLY.roll * (f.pace ?? 1); f.vz = Math.cos(f.heading) * ROLY.roll * (f.pace ?? 1);
        f.rolled += ROLY.roll * (f.pace ?? 1) * dt;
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
        // (Vines pull down one that floats.)
        if (f.tangled) f.y *= Math.exp(-dt * 7);
        if (f.t >= f.lasts) { f.act = 'walk'; f.t = 0; }
        break;
      case 'skid':
        this.slide(f, dt, this.wet(f) ? SKID.wet : SKID.drag);
        this.bowl(f);
        if (Math.hypot(f.vx, f.vz) < SKID.stops) this.dazed(f, 0.9);
        break;
      case 'whirled': this.spun(f, dt); break;
      case 'flung': this.fly(f, dt); if (f.hearts <= -100) return; break;
    }
    f.x += f.vx * dt; f.z += f.vz * dt;
    this.keepUp(f, dt);
    const wall = this.contain(f, FOES[f.kind].r);
    if (!wall) return;
    if (f.act === 'roll') { this.events.push({ kind: 'crash', foe: f, into: 'wall' }); this.setOff(f, wall); if (wall.wheel || f.hearts <= -100) return; f.vx = wall.nx * 3; f.vz = wall.nz * 3; this.dazed(f, ROLY.bonked); }
    else if (f.act === 'flung' || f.act === 'skid') {
      const into = -(f.vx * wall.nx + f.vz * wall.nz);
      if (into < CRASH) return;
      this.events.push({ kind: 'crash', foe: f, into: 'wall' });
      this.setOff(f, wall);
      if (f.hearts <= -100) return;
      if (f.act === 'flung' && wall.on === 'shop' && this.boing(f, wall)) return;
      f.hearts--;
      if (f.hearts <= 0) this.pop(f);
      else if (f.act === 'skid') { f.vx = wall.nx * 3; f.vz = wall.nz * 3; this.dazed(f, ROLY.bonked); }
      else { f.vx += wall.nx * into * 1.6; f.vz += wall.nz * into * 1.6; f.vy = Math.max(f.vy, 3); }
    }
  }

  /** The street joins in: posts ring, bales burst, and shop fronts give like a mattress. */
  private setOff(f: Foe, { on, block, wheel }: Stop): void {
    if (wheel) { const speed = Math.hypot(f.vx, f.vz) || 1; this.sendWheel(wheel, f.vx / speed, f.vz / speed, WHEEL.push); return; }
    if (on === 'vat') { this.intoTheVat(f); return; }
    if (block) { this.joltHero(block, f); this.joltFoes(block, f); }
    if (block && on === 'hay') { for (const b of this.blocks) if (b.pile === block.pile) b.gone = STACKED_AGAIN; }
    if (on === 'hay' && this.burstHay.some((b) => Math.hypot(b.x - f.x, b.z - f.z) < 2)) return;
    const near = on === 'shop' || on === 'crate' || on === 'tree' ? [] : this.foes.filter((o) => o !== f && o.hearts > 0 && !loose(o) && o.y < 1.2 && Math.hypot(o.x - f.x, o.z - f.z) < (on === 'hay' ? HAY.r : RINGS.r));
    if (on === 'hay' && !block) this.burstHay.push({ x: f.x, z: f.z, left: HAY.again });
    for (const o of near) {
      const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz) || 0.001;
      if (on === 'hay') this.blow(o, dx / d, dz / d, HAY.damage, HAY.knock, true); else { o.vx = o.vz = 0; this.dazed(o, RINGS.dizzy); }
    }
    // (Last, so its word isn't lost under theirs.)
    this.events.push({ kind: 'street', on, x: f.x, z: f.z, caught: near.length });
  }

  /** Something you're standing on is rammed. Hay goes from under you; anything else throws you off, though it doesn't hurt. */
  private joltHero(block: Block, f: Foe): void {
    const h = this.hero;
    if (block.kind === 'hay' || !this.standing || h.floor === 0 || h.act === 'magic' || h.act === 'down' || !this.blocks.some((b) => b.pile === block.pile && b.top === h.floor && pushOffBlock(b, h.x, h.z, 0.12))) return;
    const speed = Math.hypot(f.vx, f.vz) || 1;
    h.act = 'hurt'; h.t = 0;
    h.vx = (f.vx / speed) * 7; h.vz = (f.vz / speed) * 7; h.vy = 5.5;
    this.events.push({ kind: 'shaken' });
  }

  /** Anyone else up there is knocked off the far side. */
  private joltFoes(block: Block, by: Foe): void {
    const speed = Math.hypot(by.vx, by.vz) || 1;
    for (const o of this.foes) if (o.perch === block.pile && o !== by && o.hearts > 0) { this.events.push({ kind: 'toppled', foe: o }); this.blow(o, by.vx / speed, by.vz / speed, 1, 7, true); }
  }

  private stepBlocks(dt: number): void {
    const inTheWay = (pile: number) => this.blocks.some((o) => o.pile === pile && [this.hero, ...this.foes].some((b) => b.y < o.top && pushOffBlock({ ...o, gone: 0 }, b.x, b.z, HERO_R)));
    // (Never stacked again on top of anyone.)
    for (const b of this.blocks) if (b.gone > 0) { b.gone -= dt; if (b.gone <= 0 && inTheWay(b.pile)) b.gone = 0.05; }
  }

  private sendWheel(w: Wheel, nx: number, nz: number, speed: number): void {
    w.send(nx, nz, speed);
    this.events.push({ kind: 'wheel', x: w.x, z: w.z });
  }

  /** The cheese wheels on their way, bowling over whoever they meet, until something stops them. */
  private stepWheels(dt: number): void {
    const h = this.hero;
    for (const w of this.wheels) {
      if (w.state === 'gone') { w.t += dt; if (w.t >= WHEEL.again && Math.hypot(h.x - w.home.x, h.z - w.home.z) > WHEEL.r + 1) w.putBack(); continue; }
      if (w.state === 'waiting') continue;
      const down = this.down(w.x, w.z), going = w.roll(dt, down.x, down.z), speed = Math.hypot(w.vx, w.vz) || 1;
      if (speed > WHEEL.stops) for (const f of this.foes) {
        const dx = f.x - w.x, dz = f.z - w.z, far = Math.hypot(dx, dz) || 0.001;
        if (w.met.has(f.id) || f.hearts <= 0 || f.act === 'arrive' || f.y > 1.5 || far > WHEEL.r + FOES[f.kind].r) continue;
        w.met.add(f.id);
        const nx = (w.vx / speed) * 0.7 + (dx / far) * 0.5, nz = (w.vz / speed) * 0.7 + (dz / far) * 0.5, n = Math.hypot(nx, nz) || 1;
        this.blow(f, nx / n, nz / n, f.kind === 'palouse' ? CLEVER.wheel : WHEEL.damage, WHEEL.knock, true);
        // It's he that stops it.
        if (f.kind === 'palouse') { this.events.push({ kind: 'wheel-broke', x: w.x, z: w.z }); w.break(); break; }
      }
      if (w.state !== 'rolling') continue;
      const stop = this.edge(w, 0.5) ?? this.wallAt(w.x, w.z, 0.5) ?? this.blockAt(w.x, w.z, 0.5, 0);
      if (going && !stop) continue;
      const block = stop && 'block' in stop ? (stop as Stop).block : null;
      if (block?.kind === 'hay') for (const b of this.blocks) if (b.pile === block.pile) b.gone = STACKED_AGAIN;
      this.events.push({ kind: 'wheel-broke', x: w.x, z: w.z });
      w.break();
    }
  }

  /** What comes right through: from the second wave on, now and then, at wherever you are when the horn goes. */
  private stepRunaway(dt: number): void {
    const r = this.runaway, h = this.hero;
    if (!r) return;
    if (r.state === 'waiting') {
      if (this.wave > 0 && this.fighting && h.act !== 'down' && (r.next -= dt) <= 0) this.sendRunaway(r);
      return;
    }
    const was = r.state, before = r.gone;
    r.step(dt);
    if (was === 'warning') { if (r.state === 'crossing') this.events.push({ kind: 'runaway', what: r.kind }); return; }
    // Out through the bales at each end.
    for (const at of [RUN_UP, r.length - RUN_UP]) if (before + r.is.long < at && r.gone + r.is.long >= at) {
      const s = Math.sin(r.heading), c = Math.cos(r.heading), x = r.from.x + s * at, z = r.from.z + c * at;
      for (let w = -r.is.wide; w <= r.is.wide + 0.01; w += r.is.wide) this.burstHay.push({ x: x + c * w, z: z - s * w, left: HAY.again + 1 });
      this.events.push({ kind: 'street', on: 'hay', x, z, caught: 0 });
    }
    for (const b of this.blocks) if (b.kind === 'hay' && b.gone <= 0 && [-1, 0, 1].some((k) => r.touches(b.x + b.alongX * b.long * k, b.z + b.alongZ * b.long * k, b.wide * 0.7))) {
      for (const o of this.blocks) if (o.pile === b.pile) o.gone = STACKED_AGAIN;
      this.events.push({ kind: 'street', on: 'hay', x: b.x, z: b.z, caught: 0 });
    }
    for (const w of this.wheels) if (w.state === 'waiting' && r.touches(w.x, w.z, 0.5)) this.sendWheel(w, Math.sin(r.heading), Math.cos(r.heading), WHEEL.fastest);
    /** Off to whichever side they're on, and along with it. */
    const off = (x: number, z: number) => { const side = Math.sign(r.beside(x, z).aside) || 1, a = r.heading + side * 0.9; return { nx: Math.sin(a), nz: Math.cos(a), side }; };
    for (const f of this.foes) {
      if (r.met.has(f) || f.hearts <= 0 || f.act === 'arrive' || f.act === 'climb' || f.y > r.is.top || !r.touches(f.x, f.z, FOES[f.kind].r)) continue;
      r.met.add(f);
      const { nx, nz } = off(f.x, f.z);
      this.blow(f, nx, nz, f.kind === 'palouse' ? CLEVER.runaway : r.is.damage, r.is.knock, true);
    }
    // (A little forgiving at the edges.)
    if (r.met.has(h) || !r.touches(h.x, h.z, HERO_R - 0.15)) return;
    r.met.add(h);
    if (h.y > r.is.top) { this.events.push({ kind: 'dodged', over: true }); return; }
    const { side } = off(h.x, h.z), had = h.hearts;
    this.hurt(h.x - Math.cos(r.heading) * side, h.z + Math.sin(r.heading) * side, h.y);
    // Clear of its wheels, however steady you are.
    if (h.hearts < had) { h.vx = Math.cos(r.heading) * side * 12; h.vz = -Math.sin(r.heading) * side * 12; if (h.act !== 'down') { h.act = 'hurt'; h.t = 0; } }
  }

  /** The clock tower: from the second wave on, now and then. */
  private stepClock(dt: number): void {
    const c = this.clock, h = this.hero;
    if (!c) return;
    if (c.state === 'waiting') {
      if (this.wave > 0 && this.fighting && h.act !== 'down' && (c.next -= dt) <= 0) { c.tick(); this.events.push({ kind: 'ticking' }); }
      return;
    }
    if (c.step(dt)) this.events.push({ kind: 'strikes' });
    for (const f of this.foes) {
      if (f.hearts <= 0 || f.y > CLOCK.high || f.act === 'arrive' || f.act === 'climb' || !c.passes(f.x, f.z)) continue;
      const dx = f.x - c.tower.x, dz = f.z - c.tower.z, d = Math.hypot(dx, dz) || 1;
      this.blow(f, dx / d, dz / d, f.kind === 'palouse' ? CLOCK.boss : CLOCK.damage, CLOCK.knock, true);
    }
    if (c.passes(h.x, h.z)) this.hurt(c.tower.x, c.tower.z);
  }

  /** In it goes, and out slops enough to have everyone near slipping about. */
  private intoTheVat(f: Foe): void {
    const { x, z } = this.vat!;
    f.x = x; f.z = z; f.y = Math.max(f.y, VAT.high);
    this.pop(f);
    const near = this.foes.filter((o) => this.slips(o) && Math.hypot(o.x - x, o.z - z) < VAT.slop);
    for (const o of near) this.skid(o, o.x - x, o.z - z);
    this.events.push({ kind: 'in-the-vat', foe: f, caught: near.length });
  }

  /** Whether chili underfoot would have it off its feet. */
  private slips(f: Foe): boolean { return f.hearts > 0 && f.y <= 0.2 && f.kind !== 'drift' && f.kind !== 'palouse' && f.act !== 'arrive' && f.act !== 'climb' && f.act !== 'flung' && f.act !== 'whirled' && f.act !== 'skid'; }

  /** The vat boiling over: from the second wave on, now and then. */
  private stepVat(dt: number): void {
    const v = this.vat, h = this.hero;
    if (!v) return;
    if (v.state === 'waiting') {
      if (this.wave > 0 && this.fighting && h.act !== 'down' && (v.next -= dt) <= 0) { v.rumble(this.dollopSpots()); this.events.push({ kind: 'rumbling' }); }
      return;
    }
    const before = v.state, landed = v.step(dt);
    if (before === 'rumbling' && v.state === 'boiling') this.events.push({ kind: 'boils' });
    for (const { x, z } of landed) {
      this.events.push({ kind: 'dollop', x, z });
      for (const f of this.foes) {
        const dx = f.x - x, dz = f.z - z, far = Math.hypot(dx, dz) || 0.001;
        if (f.hearts <= 0 || f.y > 0.6 || f.act === 'arrive' || f.act === 'climb' || far > VAT.wide + FOES[f.kind].r * 0.5) continue;
        this.blow(f, dx / far, dz / far, f.kind === 'palouse' ? VAT.boss : VAT.damage, 8, true);
      }
      if (Math.hypot(h.x - x, h.z - z) < VAT.wide) this.hurt(x, z);
    }
    for (const f of this.foes) if (this.slips(f) && v.wet(f.x, f.z)) this.skid(f, f.vx, f.vz);
  }

  /** Where the dollops will land: one on you, one or two on whoever's about, and the rest anywhere, all with room between them to stand. */
  private dollopSpots(): { x: number; z: number }[] {
    const v = this.vat!, a = this.arena, spots = [{ x: this.hero.x, z: this.hero.z }];
    const anywhere = () => { const l = (this.random() * 2 - 1) * (a.halfLength - 2), w = (this.random() * 2 - 1) * (a.halfWidth - 2); return { x: a.x + l * a.alongX - w * a.alongZ, z: a.z + l * a.alongZ + w * a.alongX }; };
    const fits = (s: { x: number; z: number }) => Math.hypot(s.x - v.x, s.z - v.z) > VAT.r + VAT.wide && spots.every((o) => Math.hypot(s.x - o.x, s.z - o.z) > VAT.wide * 2 + 1);
    for (const f of this.foes) if (spots.length < 3 && f.hearts > 0 && f.kind !== 'drift' && f.act !== 'arrive' && fits(f)) spots.push({ x: f.x, z: f.z });
    for (let i = 0; i < 60 && spots.length < VAT.dollops; i++) { const s = anywhere(); if (fits(s) && this.clear(s.x, s.z, 0.5)) spots.push(s); }
    return spots;
  }

  private sendRunaway(r: Runaway): void {
    const a = this.arena, h = this.hero, widest = a.halfWidth - r.is.wide - 0.6, at = -(h.x - a.x) * a.alongZ + (h.z - a.z) * a.alongX;
    // Clear of anything it can't go through (hay's no trouble).
    const free = (w: number) => this.blocks.every((b) => b.kind === 'hay' || Math.abs(-(b.x - a.x) * a.alongZ + (b.z - a.z) * a.alongX - w) > r.is.wide + Math.abs(b.long * (b.alongX * -a.alongZ + b.alongZ * a.alongX)) + Math.abs(b.wide * (b.alongX * a.alongX + b.alongZ * a.alongZ)) + 0.15);
    const lanes = Array.from({ length: 41 }, (_, i) => (i / 20 - 1) * widest).filter(free).sort((p, q) => Math.abs(p - at) - Math.abs(q - at));
    if (!lanes.length) { r.putBack(); return; }
    // A wagon only runs downhill; a combine comes from either end.
    const way = r.kind === 'wagon' || this.random() < 0.5 ? 1 : -1, l = -way * (a.halfLength + RUN_UP), w = lanes[0];
    r.warn({ x: a.x + l * a.alongX - w * a.alongZ, z: a.z + l * a.alongZ + w * a.alongX }, Math.atan2(way * a.alongX, way * a.alongZ), 2 * (a.halfLength + RUN_UP));
    this.events.push({ kind: 'runaway-coming', what: r.kind });
  }

  /** Which way is down, as far as it drops for each metre. */
  private down(x: number, z: number): { x: number; z: number } {
    const g = this.ground, d = 0.9;
    return { x: (g(x - d, z) - g(x + d, z)) / (2 * d), z: (g(x, z - d) - g(x, z + d)) / (2 * d) };
  }

  /** How much more (downhill) or less (up) a push that way comes to. */
  private onSlope(x: number, z: number, nx: number, nz: number, much: number): number {
    const down = this.down(x, z);
    return Math.max(SLOPE.least, Math.min(SLOPE.most, 1 + much * (down.x * nx + down.z * nz)));
  }

  /** Off a shop front and back across the street, at whoever's nearest. (With nobody left to bowl over, a beaten one just pops there.) */
  private boing(f: Foe, wall: { nx: number; nz: number }): boolean {
    let nx = wall.nx, nz = wall.nz, best: number = BOING.reach;
    for (const o of this.foes) {
      const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz) || 0.001;
      if (o === f || o.hearts <= 0 || loose(o) || d > best || (dx * wall.nx + dz * wall.nz) / d < 0.15) continue;
      best = d; nx = dx / d; nz = dz / d;
    }
    if (best === BOING.reach && f.hearts <= 0) return false;
    f.vx = nx * BOING.speed; f.vz = nz * BOING.speed; f.vy = BOING.up; f.t = 0;
    return true;
  }

  private windUpFoe(f: Foe): void {
    f.act = 'windup'; f.t = f.rolled = 0;
    this.windupGap = (0.35 + 0.4 * this.random()) * PRESSING[Math.min(this.wave, PRESSING.length - 1)];
    this.events.push({ kind: 'windup', foe: f });
  }

  /** On a hill, how far round you a Roly has to go to be straight uphill of you (radians, whichever way's shorter). Null on the flat, and for one in three, that can't be bothered. */
  private fromUphill(f: Foe): number | null {
    const h = this.hero, down = this.down(h.x, h.z);
    if (f.id % 3 === 0 || Math.hypot(down.x, down.z) < UPHILL.steep) return null;
    return between(Math.atan2(-down.x, -down.z), Math.atan2(f.x - h.x, f.z - h.z));
  }

  /** A Snap and the things about it: up on one it stays put and spits; near a free one it climbs. True if that's all it's doing now. */
  private upThere(f: Foe, dt: number, far: number, toHero: number): boolean {
    f.rests = (f.rests ?? CLIMB.every * (0.3 + 0.7 * this.random())) - dt;
    if (f.y > 0 && f.perch !== undefined) {
      f.vx = f.vz = 0;
      f.heading = turn(f.heading, toHero, dt * 8);
      if (this.mayWindUp(f, far)) this.windUpFoe(f);
      return true;
    }
    if (f.rests > 0 || far < CLIMB.close || this.hero.act === 'down') return false;
    f.rests = 0.5;
    let best: Block | null = null, least: number = CLIMB.within;
    for (const b of this.blocks) {
      const away = Math.hypot(b.x - f.x, b.z - f.z), fromHero = Math.hypot(b.x - this.hero.x, b.z - this.hero.z);
      // (Only the top step of one that nobody's on.)
      if (away > least || b.gone > 0 || fromHero < CLIMB.close || fromHero > CLIMB.far || this.blocks.some((o) => o.pile === b.pile && o.top > b.top) || this.foes.some((o) => o.perch === b.pile)) continue;
      least = away; best = b;
    }
    if (!best) return false;
    f.act = 'climb'; f.t = f.vx = f.vz = 0; f.lasts = CLIMB.hop; f.perch = best.pile; f.onto = best.top;
    f.from = { x: f.x, z: f.z }; f.to = { x: best.x, z: best.z };
    this.events.push({ kind: 'climb', foe: f });
    return true;
  }

  /** What it's standing on has gone, or been left behind: down it comes. */
  private keepUp(f: Foe, dt: number): void {
    if (f.kind !== 'snap' || f.act === 'climb' || f.act === 'arrive' || f.act === 'whirled' || f.act === 'flung') { if (f.act === 'flung' || f.act === 'whirled') this.leave(f); return; }
    if (f.y <= 0) return;
    const under = topUnder(this.blocks, f.x, f.z, f.y + 0.05);
    if (under >= f.y) return;
    f.y = Math.max(under, f.y - 7 * dt);
    if (f.perch === undefined) return;
    this.leave(f);
    this.dazed(f, CLIMB.dizzy);
    this.events.push({ kind: 'toppled', foe: f });
  }
  private leave(f: Foe): void { if (f.perch !== undefined) { f.perch = undefined; f.rests = CLIMB.every; } }

  private attack(f: Foe): void {
    f.t = 0;
    if (f.kind === 'roly') { f.act = 'roll'; this.events.push({ kind: 'roll', foe: f }); }
    else if (f.kind === 'snap') { f.act = 'spit'; f.rolled = 0; }
    // (It falls from as high as it had got.)
    else { f.act = 'dive'; f.vy = f.y; f.from = { x: f.x, z: f.z }; this.events.push({ kind: 'dive', foe: f }); }
  }

  private mayWindUp(f: Foe, far: number): boolean {
    if (f.t < (f.kind === 'roly' ? 0.5 : 1.1) || far > FOES[f.kind].near || far < FOES[f.kind].from || this.windupGap > 0 || this.hero.act === 'down' || this.won) return false;
    const busy = this.foes.reduce((n, o) => n + (o.act === 'windup' || o.act === 'roll' || o.act === 'spit' || o.act === 'dive' ? 1 : 0), 0);
    return busy < this.waves[Math.min(this.wave, this.waves.length - 1)].attackers;
  }

  private dazed(f: Foe, seconds: number): void {
    if (f.kind === 'palouse') return;
    f.act = 'dizzy'; f.t = 0; f.lasts = seconds; }

  private fling(f: Foe, nx: number, nz: number, speed: number, up: number): void {
    const sprung = this.had.has('spring');
    speed *= this.onSlope(f.x, f.z, nx, nz, SLOPE.knock);
    f.act = 'flung'; f.t = 0;
    f.vx = nx * speed * (sprung ? SPRING.speed : 1); f.vz = nz * speed * (sprung ? SPRING.speed : 1); f.vy = up * (sprung ? SPRING.up : 1);
  }

  /** Through the air, knocking down whoever's in the way. */
  private fly(f: Foe, dt: number): void {
    f.y += f.vy * dt; f.vy -= GRAVITY * dt;
    this.bowl(f);
    // Off the top of a stack with a bounce, towards its nearest edge.
    const on = f.vy < 0 ? topUnder(this.blocks, f.x, f.z, f.y + LEDGE) : 0;
    if (on > 0 && f.y <= on) {
      if (f.hearts <= 0) { this.pop(f); return; }
      const off = this.blockAt(f.x, f.z, 0.1, 0);
      const spring = this.springy(f.x, f.z, on);
      f.y = on; f.vy = spring ? AWNING.foe : 4.5;
      if (spring) this.events.push({ kind: 'bounced', x: f.x, z: f.z, hero: false });
      if (off) { f.vx = off.nx * 4.5; f.vz = off.nz * 4.5; }
      this.events.push({ kind: 'land', x: f.x, z: f.z });
      return;
    }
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
      if (o === f || o.act === 'arrive' || o.act === 'flung' || o.act === 'whirled' || o.act === 'skid' || o.hearts <= 0) continue;
      const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz) || 0.001;
      if (d > ROLY.r * 2 + 0.25 + stout(o.kind) || Math.abs(f.y - o.y) > (o.kind === 'palouse' ? PALOUSE.tall : 1.5)) continue;
      if (o.kind === 'palouse') {
        // Into his tummy and back out again.
        const nx = -dx / d, nz = -dz / d, into = -(f.vx * nx + f.vz * nz);
        if (into <= 0) continue;
        this.events.push({ kind: 'crash', foe: o, into: 'foe' });
        this.blow(o, -nx, -nz, CLEVER.foe, 0, true);
        f.vx += nx * into * 1.5; f.vz += nz * into * 1.5;
        continue;
      }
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
    this.events.push({ kind: 'burst', of: f.kind, x: f.x, y: f.y + 0.6, z: f.z, vx: f.vx, vz: f.vz, chain: this.chain });
    this.shove(f.x, f.z, 2.1, 6, f);
  }

  /* everyone */

  private slide(b: { vx: number; vz: number }, dt: number, drag: number): void { const k = Math.exp(-dt * drag); b.vx *= k; b.vz *= k; }

  private wallAt(x: number, z: number, r: number): (Push & { on: Thing }) | null { const push = this.walls(x, z, r); return push && { ...push, on: push.on ?? 'shop' }; }

  /** Whichever block a circle this high is up against, that it isn't above. */
  private blockAt(x: number, z: number, r: number, y: number): (Push & { on: Thing; block: Block }) | null {
    for (const block of this.blocks) {
      const push = y < block.top - LEDGE ? pushOffBlock(block, x, z, r) : null;
      if (push) return { ...push, on: block.kind === 'hay' ? 'hay' : 'crate', block };
    }
    return null;
  }

  /** Keeps someone on the street, out of the walls and off whatever stands about. Returns the way off whatever stopped them. */
  private contain(b: { x: number; z: number; y: number }, r: number): Stop | null {
    let hit: Stop | null = null;
    const push = this.wallAt(b.x, b.z, r) ?? this.blockAt(b.x, b.z, r, b.y);
    if (push) { b.x += push.dx; b.z += push.dz; hit = push; }
    // (A stack's two steps can both be in the way.)
    const second = push && 'block' in push ? this.blockAt(b.x, b.z, r - 0.01, b.y) : null;
    if (second) { b.x += second.dx; b.z += second.dz; }
    for (const wheel of this.wheels) {
      if (wheel.state !== 'waiting' || b.y > 1.1) continue;
      const dx = b.x - wheel.x, dz = b.z - wheel.z, far = Math.hypot(dx, dz) || 0.001, deep = r + 0.45 - far;
      if (deep > 0) { b.x += (dx / far) * deep; b.z += (dz / far) * deep; hit = { nx: dx / far, nz: dz / far, on: 'crate', wheel }; }
    }
    return this.edge(b, r) ?? hit;
  }

  /** Back inside the ends and sides. */
  private edge(b: { x: number; z: number }, r: number): { nx: number; nz: number; on: Thing } | null {
    const a = this.arena, dx = b.x - a.x, dz = b.z - a.z, along = dx * a.alongX + dz * a.alongZ, across = -dx * a.alongZ + dz * a.alongX;
    const l = Math.max(-a.halfLength + r, Math.min(a.halfLength - r, along)), w = Math.max(-a.halfWidth + r, Math.min(a.halfWidth - r, across));
    if (l === along && w === across) return null;
    b.x = a.x + l * a.alongX - w * a.alongZ;
    b.z = a.z + l * a.alongZ + w * a.alongX;
    const sl = Math.sign(l - along), sw = sl ? 0 : Math.sign(w - across);
    // (Bales across both ends, and down the sides or awnings there.)
    return { nx: sl * a.alongX - sw * a.alongZ, nz: sl * a.alongZ + sw * a.alongX, on: sl || a.baled ? 'hay' : 'shop' };
  }

  private keepApart(dt: number): void {
    const ease = Math.min(1, dt * 12);
    for (let i = 0; i < this.foes.length; i++) {
      const a = this.foes[i];
      if (loose(a) || a.perch !== undefined) continue;
      for (let j = i + 1; j < this.foes.length; j++) {
        const b = this.foes[j];
        if (loose(b) || b.perch !== undefined) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.001, over = ROLY.r * 2 + 0.3 + stout(a.kind) + stout(b.kind) - d;
        if (over <= 0) continue;
        // (Nobody shifts Old Palouse.)
        const k = (over / d) * ease, give = a.kind === 'palouse' ? 0 : b.kind === 'palouse' ? 1 : 0.5;
        a.x -= dx * k * give; a.z -= dz * k * give; b.x += dx * k * (1 - give); b.z += dz * k * (1 - give);
      }
      // You can't stand inside one either; it gives way.
      const h = this.hero, dx = a.x - h.x, dz = a.z - h.z, d = Math.hypot(dx, dz) || 0.001, over = FOES[a.kind].r + HERO_R - d;
      if (a.kind === 'palouse') { if (over > 0 && h.act !== 'dash' && h.y < PALOUSE.tall - 0.6 && a.y < 1) { h.x -= (dx / d) * over * ease; h.z -= (dz / d) * over * ease; this.contain(h, HERO_R); } continue; }
      if (over > 0 && h.act !== 'dash' && h.y < JUMP.clears && a.y < 1) { a.x += (dx / d) * over * ease; a.z += (dz / d) * over * ease; }
    }
  }

  /** Sends them in, over the bales at either end, and starts each wave. */
  private direct(dt: number): void {
    this.windupGap -= dt;
    if (this.won || this.waiting || this.hero.act === 'down') return;
    if (this.gifts.length) { this.choose(); return; }
    if (this.boss?.beaten) { if (!this.foes.length) { this.peas = []; this.won = true; this.events.push({ kind: 'won' }); } return; }
    if (this.rest > 0) {
      this.rest -= dt;
      if (this.rest <= 0 && this.bossTime) { this.enter(); return; }
      if (this.rest <= 0) { this.toCome = lineUp(this.wave, this.random, this.waves); this.nextComes = 0; this.events.push({ kind: 'wave', number: this.wave + 1 }); }
      return;
    }
    if (this.bossTime) return;
    const wave = this.waves[this.wave];
    this.nextComes -= dt;
    if (this.toCome.length && this.nextComes <= 0 && this.foes.length < Math.min(wave.most, this.mostAtOnce)) { this.arrive(this.toCome.shift()!); this.nextComes = 0.16 + 0.3 * this.random(); }
    if (this.toCome.length || this.foes.length) return;
    this.peas = [];
    this.events.push({ kind: 'cleared', number: this.wave + 1 });
    this.wave++;
    // A moment to get your breath back, and all your hearts, before the biggest of them.
    if (this.bossTime) { this.hero.hearts = this.mostHearts; this.rest = BREATHER; return; }
    if (this.wave >= this.waves.length) { this.won = true; this.events.push({ kind: 'won' }); return; }
    this.hero.hearts = Math.min(this.mostHearts, this.hero.hearts + 1);
    this.rest = BREATHER;
    this.offer();
  }

  /** Over the bales at the far end from you, to somewhere with room for him. */
  private enter(): void {
    const a = this.arena, h = this.hero, along = (h.x - a.x) * a.alongX + (h.z - a.z) * a.alongZ, end = along > 0 ? -1 : 1;
    const at = (l: number, w: number) => ({ x: a.x + l * a.alongX - w * a.alongZ, z: a.z + l * a.alongZ + w * a.alongX });
    const spots = [6, 8, 4, 10, 12].flatMap((off) => [0, 2.2, -2.2].map((w) => ({ w, l: end * (a.halfLength - off) }))), spot = spots.find(({ l, w }) => { const p = at(l, w); return this.clear(p.x, p.z, PALOUSE.r); }) ?? spots[0];
    const f = this.comeIn('palouse', at(end * (a.halfLength + 5), spot.w), at(spot.l, spot.w));
    f.hearts = this.boss!.hearts; f.lasts = PALOUSE.lands;
    this.boss!.enter(f);
    this.events.push({ kind: 'boss' });
  }

  /** Neighbours hold out what you haven't had yet, side by side across the street. The next wave waits until you've picked. */
  private offer(): void {
    const a = this.arena, h = this.hero, along = (h.x - a.x) * a.alongX + (h.z - a.z) * a.alongZ, way = along > 0 ? -1 : 1, left = GIFTS.filter((kind) => !this.had.has(kind));
    const at = (by: number, way: number): Gift[] => left.map((kind, i) => {
      const across = (i - (left.length - 1) / 2) * OFFER.apart, l = along + way * by;
      return { kind, x: a.x + l * a.alongX - across * a.alongZ, z: a.z + l * a.alongZ + across * a.alongX, nx: way * a.alongX, nz: way * a.alongZ };
    });
    // Where nothing's in the way, or as near as can be.
    const spots = [OFFER.away, OFFER.away + 1.6, OFFER.away + 3.2, OFFER.away + 4.8, OFFER.away - 1.4].flatMap((by) => [at(by, way), at(by, -way)]);
    this.gifts = spots.find((gifts) => gifts.every((g) => this.clear(g.x, g.z, 0.9))) ?? spots[0];
    this.events.push({ kind: 'offer', gifts: this.gifts });
  }

  /** Whether there's room for someone there. */
  private clear(x: number, z: number, r: number): boolean {
    return !this.edge({ x, z }, r) && !this.walls(x, z, r) && !this.blockAt(x, z, r, 0) && !this.wheels.some((w) => Math.hypot(w.home.x - x, w.home.z - z) < r + WHEEL.r);
  }

  private choose(): void {
    const h = this.hero, gift = this.gifts.find((g) => Math.hypot(g.x - h.x, g.z - h.z) < OFFER.take);
    if (!gift) return;
    this.had.add(gift.kind);
    this.gifts = [];
    h.dashes = this.charges;
    this.events.push({ kind: 'gift', gift });
  }

  /** Over the bales at one end, or on an open hilltop from any side, to a spot a few strides in. */
  private wayIn(): { from: { x: number; z: number }; to: { x: number; z: number } } {
    const a = this.arena, end = this.random() < 0.5 ? -1 : 1, side = a.open && this.random() < 0.5, half = side ? a.halfWidth : a.halfLength;
    const aside = (this.random() * 2 - 1) * (side ? a.halfLength - 3 : Math.min(5, a.halfWidth - 2)), far = half - 2.2 - this.random() * 3;
    const at = (out: number) => { const l = side ? aside : out, w = side ? out : aside; return { x: a.x + l * a.alongX - w * a.alongZ, z: a.z + l * a.alongZ + w * a.alongX }; };
    return { from: at(end * (half + 2.6)), to: at(end * far) };
  }

  private arrive(kind: CrowdKind): void {
    let way = this.wayIn();
    for (let i = 0; i < 12 && !this.clear(way.to.x, way.to.z, 0.7); i++) way = this.wayIn();
    this.comeIn(kind, way.from, way.to);
  }

  private comeIn(kind: FoeKind, from: { x: number; z: number }, to: { x: number; z: number }): Foe {
    const f: Foe = { id: this.nextId++, kind, ...from, y: 0, vx: 0, vz: 0, vy: 0, heading: 0, hearts: FOES[kind].hearts, act: 'arrive', t: 0, lasts: 0.75, side: this.random() < 0.5 ? -1 : 1, keeps: (kind === 'snap' ? 7 : 3) + this.random() * 1.8, tangled: false, rolled: 0, hitBy: 0, from, to };
    this.foes.push(f);
    return f;
  }
}

/** On its way somewhere, and not to be nudged aside. */
const loose = (f: Foe) => f.act === 'arrive' || f.act === 'climb' || f.act === 'flung' || f.act === 'roll' || f.act === 'dive' || f.act === 'stuck' || f.act === 'whirled' || f.act === 'skid';

/** The turn from one heading to another, the short way round. */
export function between(from: number, to: number): number {
  const d = (to - from) % (2 * Math.PI);
  return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d;
}
function turn(from: number, to: number, most: number): number {
  const d = between(from, to);
  return from + Math.max(-most, Math.min(most, d));
}
