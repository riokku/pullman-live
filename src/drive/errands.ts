import type { MapRoad } from '../data';
import { StreetGraph } from '../plan/streets';
import { closest, type ShapeLine } from '../transit/track';
import { pointOn } from './busRun';
import type { CarKind } from './cars';
import { seededRandom } from '../random';
import { LoadStack, type Pull, type Standing } from './loadStack';
import { MARKS, SchoolBell } from './schoolBell';
import { CHEERS, Spirit } from './spirit';
import { Plough, STRETCHES } from './plough';
import { Queue, SMILES, type OnTheWay } from './queue';

/**
 * Errands: short driving jobs with a story, each something people in Pullman really do. The vehicle
 * is loaded and waiting; follow the line on the road and pull up at the other end. These are the
 * rules; drive mode draws them. The places are real; the jobs and the people are made up.
 */

export type Scene = 'snow' | 'market' | 'game';

export interface Errand {
  id: string;
  emoji: string;
  name: string;
  car: CarKind;
  /** Where the vehicle waits and where to pull up: on the street, at a corner or bend of its line. */
  from: { name: string; x: number; z: number };
  to: { name: string; x: number; z: number };
  /** The middle of the people waiting for it. */
  crowd: { x: number; z: number };
  /** Getting there quicker than this (seconds) earns a point for each second saved, up to `MOST_QUICK`. */
  par: number;
  /** What to do, on the board before you set off. */
  brief: string;
  /** What you look after on the way, and how many you set off with. All of them are worth `LOAD_POINTS`, shared out equally. */
  care: () => Care;
  full: number;
  /** What the town's like for this one, whatever the real day: a snowy morning, the farmers' market on, or a home game. */
  scene?: Scene;
  /** Steep streets tip the load too. */
  hilly?: boolean;
  /** A higher camera, from further back, to see what's behind you. */
  camera?: { back: number; up: number };
  /** Shown beside the count at the top of the board; `emoji` if it isn't said. */
  counts?: string;
  /** Who's waiting at the end. */
  face: string;
  /** Said when the next one is about to go. */
  careful: string;
  /** How it went, with `n` left at the end; "3 things delivered" if it isn't said. */
  result?: (n: number) => string;
  /** Words for `n` things brought, for when you've just lost one, and for the people waiting when you bring that many. */
  things: (n: number) => string;
  lost: (left: number) => string;
  thanks: (left: number) => string;
}

/** Something to look after on the way: a load that sways, the tempers of the drivers behind you, or your passengers' spirits. */
export interface Care {
  /** How many are left. */
  left: number;
  /** How close it is to losing one: 0 all's well, 1 going. */
  readonly wobble: number;
  /** Moves it on `dt` seconds; says whether one was lost. */
  update(dt: number, pull: Pull, you: OnTheWay): boolean;
}

export const LOAD_POINTS = 100;
/** The most points for being quick: a careful driver beats a reckless one. */
export const MOST_QUICK = 50;

const tins = (n: number) => `${n} ${n === 1 ? 'tin' : 'tins'}`;
/** The furniture, bottom of the stack first: the houseplant goes first. */
export const CHEESE_STANDS: Standing = { full: 10, holds: 7, holdsMore: 0.25, alongCounts: 0.5 };
export const FURNITURE = ['sofa', 'big box', 'little box', 'beanbag', 'houseplant'];
export const FURNITURE_STANDS: Standing = { full: FURNITURE.length, holds: 9, holdsMore: 0.8, alongCounts: 1.05 };

/** The farm's load for the market, bottom first. Braking tips it even more than corners do, and losing some hardly steadies the rest. The eggs go first. */
export const PRODUCE = ['potatoes', 'zucchini', 'tomatoes', 'strawberries', 'honey', 'flowers', 'eggs'];
export const PRODUCE_STANDS: Standing = { full: PRODUCE.length, holds: 9, holdsMore: 0.1, alongCounts: 1.1 };

/** The bell goes this long after you set off for class (seconds). */
export const BELL_RINGS = 125;

export const ERRANDS: readonly Errand[] = [
  {
    id: 'cheese', emoji: '🧀', name: 'Cheese run', car: 'pickup',
    from: { name: "Ferdinand's", x: 1709, z: -221.8 },
    to: { name: 'Pine Street Plaza', x: -150, z: 157 },
    crowd: { x: -146, z: 148.4 },
    par: 260,
    brief: 'Take 10 tins of cheese from Ferdinand\'s down to the picnic at Pine Street Plaza. Gently round the corners!',
    // The cab stops the tins tipping forwards.
    full: CHEESE_STANDS.full,
    care: () => new LoadStack(CHEESE_STANDS),
    face: '👵',
    careful: 'Careful, it\'s wobbling!',
    things: tins,
    lost: (left) => (left ? `There goes one! ${tins(left)} left` : 'That was the last tin! Take the bad news to the picnic'),
    thanks: (left) => {
      if (left === 10) return 'Every last tin! You drive like my grandma. That\'s a compliment!';
      if (left >= 7) return 'Look at all that cheese! The picnic is saved!';
      if (left >= 4) return 'Just enough to go round. Were the corners that bad?';
      return left ? `${left === 1 ? 'One tin' : tins(left)}? We\'ll slice it thin.` : 'So... it\'s a cracker picnic, then.';
    },
  },
  {
    id: 'move-in', emoji: '🛋️', name: 'Move-in day', car: 'pickup',
    from: { name: 'downtown', x: -156.7, z: 5.2 },
    to: { name: 'C Street', x: 767.6, z: -493.9 },
    crowd: { x: 761, z: -497 },
    par: 180,
    brief: 'Haul a sofa and everything on it from downtown up College Hill to C Street. Steep streets and hard starts tip it off the back!',
    full: FURNITURE.length,
    care: () => new LoadStack(FURNITURE_STANDS),
    face: '🎒',
    careful: 'Careful, it\'s wobbling!',
    hilly: true,
    things: (n) => `${n} ${n === 1 ? 'thing' : 'things'}`,
    lost: (left) => `There goes the ${FURNITURE[left]}!${left === 1 ? ' Hang on to the sofa' : left ? '' : ' That was everything'}`,
    thanks: (left) => [
      'It\'s fine. I\'ll sleep on the floor. All year.',
      'The sofa made it! Who needs anything else?',
      'A sofa and a box. That\'s basically a home!',
      'Nearly everything! Pizza\'s on me.',
      'I\'ll miss that houseplant. Come in, sit down!',
      'Even the houseplant! Want to help next August too?',
    ][left],
  },
  {
    id: 'harvest', emoji: '🌾', name: 'Harvest', car: 'tractor',
    from: { name: 'the fields', x: -2649.6, z: 577.7 },
    to: { name: 'the old barn', x: -1488.2, z: 215 },
    crowd: { x: -1481, z: 212 },
    par: 205,
    brief: 'Bring the tractor in from the fields on Old Wawawai Road. Cars will pile up behind you: pull right off the road now and then to let them by!',
    full: SMILES,
    care: () => new Queue(seededRandom(Date.now())),
    camera: { back: 23, up: 11 },
    counts: '😊',
    face: '🧑‍🌾',
    careful: 'The driver behind is losing patience: pull off the road!',
    things: (n) => `${n} ${n === 1 ? 'smile' : 'smiles'} left`,
    result: (n) => `${n} ${n === 1 ? 'smile' : 'smiles'} left`,
    lost: (left) => (left ? 'Honk! Pull off the road to let them by' : 'Honk! Nobody behind you is smiling now'),
    thanks: (left) => {
      if (left === SMILES) return 'Not one honk! They\'re still waving back there.';
      if (left >= 7) return 'Home before the rain, and still friends with the neighbors!';
      if (left >= 4) return 'I could hear the honking from here. Come and have some pie.';
      return left ? 'Was that parade all for you?' : 'Next year, let\'s bring it in at midnight.';
    },
  },
  {
    id: 'market', emoji: '🧑‍🌾', name: 'Market day', car: 'pickup', scene: 'market',
    from: { name: 'the old barn', x: -1488.2, z: 215 },
    to: { name: 'the farmers\' market', x: 220.8, z: 83.4 },
    crowd: { x: 221, z: 92.5 },
    par: 245,
    brief: 'Take the farm\'s best from the old barn through downtown to the farmers\' market. The eggs are on top: brake early and gently!',
    full: PRODUCE.length,
    care: () => new LoadStack(PRODUCE_STANDS),
    counts: '📦',
    face: '🧑‍🍳',
    careful: 'Gently! It\'s all sliding!',
    things: (n) => `${n} ${n === 1 ? 'crate' : 'crates'}`,
    lost: (left) => `There ${/s$/.test(PRODUCE[left]) ? 'go' : 'goes'} the ${PRODUCE[left]}!${left === 1 ? ' Just the potatoes now' : left ? '' : ' That was everything'}`,
    thanks: (left) => [
      'An empty truck? I\'ll put up a sign: "Back next week."',
      'Potatoes! Well, everybody likes potatoes.',
      'Two crates. We\'ll spread them out a bit.',
      'I can make a salad out of that!',
      'Strawberries! Hide them from me, quick.',
      'And honey too! No eggs or flowers, though?',
      'Nearly perfect! But who\'s making an omelet on the road?',
      'Not one egg cracked! Pick any stall, it\'s on us.',
    ][left],
  },
  {
    id: 'game', emoji: '🏈', name: 'Game day', car: 'taxi', scene: 'game',
    from: { name: 'downtown', x: -156.7, z: 5.2 },
    to: { name: 'Martin Stadium', x: 1375.5, z: -29.9 },
    crowd: { x: 1365.5, z: -31.5 },
    par: 170,
    brief: 'Get a taxi full of fans up to the stadium, and keep them cheering! They love speed, corners and the horn. They don\'t love bumping into things.',
    full: CHEERS,
    care: () => new Spirit(),
    counts: '🎉',
    face: '🎉',
    careful: 'They\'ve gone quiet! Honk, or take a corner with some style!',
    things: (n) => `${n} ${n === 1 ? 'cheer' : 'cheers'}`,
    result: (n) => `${n} ${n === 1 ? 'cheer' : 'cheers'} left`,
    lost: (left) => (left ? `That cost a cheer! ${left} left` : 'Silence in the back. That was the last cheer'),
    thanks: (left) => {
      if (left === CHEERS) return 'GO COUGS! Can you drive us to every game?';
      if (left >= 7) return 'What a ride! Save some voice for the second half!';
      if (left >= 4) return 'We made it! Somebody wake up my uncle.';
      return left ? 'Well, that was a quiet one. Are we at the library?' : 'Is it over already? It felt like four quarters.';
    },
  },
  {
    id: 'class', emoji: '📚', name: 'Late for class', car: 'taxi',
    from: { name: 'the apartments on Merman Drive', x: 1331.6, z: -1037.2 },
    to: { name: 'Bryan Hall', x: 805.9, z: -82.2 },
    crowd: { x: 798.5, z: -70 },
    par: BELL_RINGS,
    brief: 'A student on Merman Drive has slept in! Get them across to Bryan Hall before the bell. Any way you like, the line is just one.',
    full: MARKS,
    care: () => new SchoolBell(BELL_RINGS),
    counts: '🔔',
    face: '🎒',
    careful: 'The bell\'s about to ring!',
    result: (n) => (n === MARKS ? 'Just in time!' : n ? 'A bit late' : 'Class is over'),
    things: (n) => `${n} ${n === 1 ? 'mark' : 'marks'} for turning up`,
    lost: (left) => (left === MARKS - 1 ? 'There\'s the bell! Every second counts now' : left ? `Late! ${left} ${left === 1 ? 'mark' : 'marks'} left` : 'Too late for any marks. Get them there anyway'),
    thanks: (left) => {
      if (left === MARKS) return 'You made it! Quick, there\'s a seat at the back!';
      if (left >= 5) return 'Tiptoe in. Maybe the professor won\'t notice.';
      return left ? 'You missed the good part. Here, copy my notes.' : 'We\'re all coming OUT. Lunch?';
    },
  },
  {
    id: 'snow-day', emoji: '❄', name: 'Snow day', car: 'pickup', scene: 'snow',
    from: { name: 'downtown', x: -156.7, z: 5.2 },
    to: { name: 'Sunnyside Elementary', x: -831, z: 352 },
    crowd: { x: -831, z: 360.5 },
    par: 185,
    brief: 'It snowed all night! Plough the way up Sunnyside Hill to the school before the first bell. Stay on the line, and under 30 or the snow flies everywhere.',
    full: STRETCHES,
    care: () => new Plough(),
    face: '🎒',
    careful: 'Easy! Keep under 30 or the snow flies over the sidewalks',
    things: (n) => `${n} ${n === 1 ? 'block' : 'blocks'}`,
    result: (n) => `${n} of ${STRETCHES} blocks ploughed`,
    lost: () => 'You left that block snowy! Stay on the line, and under 30',
    thanks: (left) => {
      if (left === STRETCHES) return 'You cleared the WHOLE way? We were hoping for a snow day!';
      if (left >= 7) return 'The bus made it! So did my math test. Thanks a lot.';
      if (left >= 4) return 'We slid the last bit. Can we do it again?';
      return left ? 'The bus is stuck! Snowball fight!' : 'SNOW DAY! You\'re the best plough driver ever!';
    },
  },
];

/** Pull up this near the end (metres), slower than this (m/s). */
export const ARRIVE_WITHIN = 11;
const PULLED_UP = 1.5;
/** You're on the way within this far of its line (metres). */
const ON_THE_WAY = 30;
/** The arrow points this far ahead along the line (metres), so it leads you round the corners. */
const LEADS_BY = 45;

/** The way there by street, for a car: no footpaths or parking-lot aisles, and the right way up one-way streets. */
export function wayThere(roads: readonly MapRoad[], { from, to }: Pick<Errand, 'from' | 'to'>): ShapeLine | null {
  const streets = new StreetGraph(roads.filter((r) => r.k !== 'path' && !r.a), true);
  const found = streets.walkFrom(from.x, from.z, 20_000).routeTo(to.x, to.z);
  if (!Number.isFinite(found.metres)) return null;
  const p: number[] = [], d: number[] = [];
  for (let i = 0; i < found.points.length; i += 2) {
    const x = found.points[i], z = found.points[i + 1], n = d.length;
    const step = n ? Math.hypot(x - p[n * 2 - 2], z - p[n * 2 - 1]) : 0;
    // The line starts and ends on a corner of the street: don't count it twice.
    if (n && step < 0.01) continue;
    p.push(x, z);
    d.push(n ? d[n - 1] + step : 0);
  }
  return { p, d };
}

export type ErrandEvent = { kind: 'lost'; left: number } | { kind: 'arrived'; left: number; quick: number; score: number };

/** One go at an errand, from waiting with the load on to pulling up at the other end. */
export class ErrandRun {
  started = false;
  finished = false;
  /** Seconds since setting off. */
  time = 0;
  /** How far along the line you are, and how far to the right of it (metres). */
  progress = 0;
  across = 0;
  score = 0;
  readonly care: Care;

  constructor(readonly errand: Errand, readonly way: ShapeLine) {
    this.care = errand.care();
  }

  /** The way's whole length (metres). */
  get length(): number {
    return this.way.d[this.way.d.length - 1];
  }

  /** Where the vehicle waits, facing the way it'll go. */
  get start(): { x: number; z: number; heading: number } {
    return pointOn(this.way, 0);
  }

  get end(): { x: number; z: number; heading: number } {
    return pointOn(this.way, this.length);
  }

  /** Metres still to go. */
  get toGo(): number {
    return this.finished ? 0 : Math.max(0, this.length - this.progress);
  }

  /** The most points there are to win. */
  get most(): number {
    return LOAD_POINTS + MOST_QUICK;
  }

  /** Where the arrow points. */
  get lead(): { x: number; z: number } | null {
    return this.finished ? null : pointOn(this.way, Math.min(this.length, this.progress + LEADS_BY));
  }

  update(dt: number, car: { x: number; z: number; speed: number }, pull: Pull): ErrandEvent | null {
    if (!this.started || this.finished) return null;
    this.time += dt;
    // Near where you were; or, if you went another way, wherever you've come back to it further on.
    const near = closest(this.way, car.x, car.z, this.progress - 60, this.progress + 60);
    const found = near && near.offset < ON_THE_WAY ? near : closest(this.way, car.x, car.z, this.progress - 60, Infinity);
    if (found && found.offset < ON_THE_WAY) this.progress = found.distance;
    const on = pointOn(this.way, this.progress);
    this.across = (car.z - on.z) * Math.sin(on.heading) - (car.x - on.x) * Math.cos(on.heading);
    if (this.care.update(dt, pull, { progress: this.progress, across: this.across, speed: car.speed, length: this.length })) return { kind: 'lost', left: this.care.left };
    const { x, z } = this.end;
    if (Math.abs(car.speed) > PULLED_UP || Math.hypot(x - car.x, z - car.z) > ARRIVE_WITHIN) return null;
    this.finished = true;
    const { left } = this.care;
    // Nothing left to bring: no points for bringing it quickly.
    const quick = left === 0 ? 0 : Math.round(Math.min(MOST_QUICK, Math.max(0, this.errand.par - this.time)));
    this.score = Math.round((left / this.errand.full) * LOAD_POINTS) + quick;
    return { kind: 'arrived', left, quick, score: this.score };
  }
}

/** The best score on an errand, kept in this browser only (never sent anywhere). */
export class BestErrand {
  best: number | null = null;
  private readonly key: string;

  constructor(errand: Errand, private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null = browserStorage()) {
    this.key = `pullman-live:errand:${errand.id}`;
    try {
      const saved = Number(storage?.getItem(this.key) ?? NaN);
      if (Number.isInteger(saved) && saved > 0) this.best = saved;
    } catch {
      // Storage blocked: start without a best.
    }
  }

  /** Keeps `score` if it's the best yet; says whether it was. */
  record(score: number): boolean {
    if (score <= (this.best ?? 0)) return false;
    this.best = score;
    try {
      this.storage?.setItem(this.key, String(score));
    } catch {
      // Private browsing or full storage: the best lasts until the page closes.
    }
    return true;
  }
}

export function browserStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** One, two or three stars for a score: ★★☆. */
export function stars(score: number, most: number): string {
  const share = score / most;
  const n = share >= 0.85 ? 3 : share >= 0.6 ? 2 : share >= 0.3 ? 1 : 0;
  return '★'.repeat(n) + '☆'.repeat(3 - n);
}
