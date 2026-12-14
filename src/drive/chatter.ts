/**
 * What passengers and people out walking say while you drive: short lines in
 * a speech bubble, full of real Pullman, WSU and Washington things (Chris's
 * pick: "talking passengers", with local references). The riders are made-up
 * locals, not real people. Just the words and when to say them here; drive
 * mode shows the bubbles and plays the babble.
 */

/** Things that happen on a ride that a passenger might talk about. */
export type Moment =
  | 'hello' | 'hurry' | 'jump' | 'crash' | 'smoke' | 'smash' | 'bumpCar'
  | 'scrape' | 'drift' | 'fast' | 'slow' | 'thanks' | 'late';

/** A kind of passenger: who they are, how high their voice is, and what they say. */
export interface Rider {
  kind: string;
  emoji: string;
  /** a few words on who they are */
  who: string;
  /** their voice: 1 is middling, higher is higher */
  pitch: number;
  /** their own lines; for a moment they have none for, they use `EVERYONE`'s. `{to}` is where they're going. */
  says: Partial<Record<Moment, readonly string[]>>;
}

export const RIDERS: readonly Rider[] = [
  {
    kind: 'student', emoji: '🎒', who: 'WSU student', pitch: 1.25,
    says: {
      hello: ['{to}, please! I have a midterm and zero coffee.', '{to}! Go Cougs! Also, hurry.', '{to}, please. I slept through my alarm. Again.'],
      jump: ['Better than sledding down Pioneer Hill!', 'WAZZU!'],
      crash: ['My backpack! My laptop! My ramen!', 'This is going in the Daily Evergreen.'],
      fast: ['Faster than the bus up College Hill!'],
      slow: ['I could walk up College Hill faster than this.'],
      thanks: ['Thanks! Go Cougs!', 'Made it! Ferdinand\'s is on me. Not really, I\'m broke.'],
      late: ['I missed the quiz. At least the Palouse looked nice.'],
    },
  },
  {
    kind: 'farmer', emoji: '🧑‍🌾', who: 'Palouse farmer', pitch: 0.8,
    says: {
      hello: ['{to}, please. Then back to the lentils.', '{to}. Wheat\'s in, so I\'ve got all day. Well, till sundown.'],
      jump: ['Ha! Steeper than the hills out by Colfax!'],
      crash: ['I\'ve had gentler rides in the combine.', 'That\'s nothing. You should feel the wind on the Palouse.'],
      smash: ['Mind the fences! Those keep the cows in!'],
      fast: ['Drives like it\'s harvest and rain\'s coming!'],
      slow: ['My tractor\'s faster than this, and it\'s older than me.'],
      thanks: ['Much obliged. Come out to the Lentil Festival!'],
      late: ['Well. The lentils didn\'t wait, but I did.'],
    },
  },
  {
    kind: 'professor', emoji: '👩‍🏫', who: 'professor', pitch: 1.0,
    says: {
      hello: ['{to}, please. Office hours in Bryan Hall at the top of the hour.', '{to}. And no, this won\'t be on the exam.'],
      jump: ['Fascinating! A textbook ballistic arc.'],
      crash: ['That will cost you participation points.'],
      drift: ['Ah, the coefficient of friction. Lovely.'],
      fast: ['At this rate we\'ll beat the Bryan Hall clock.'],
      slow: ['I\'ve graded faster than this.'],
      thanks: ['Splendid. A plus.'],
      late: ['B minus. Points off for being late.'],
    },
  },
  {
    kind: 'grandma', emoji: '👵', who: 'lifelong Coug', pitch: 1.15,
    says: {
      hello: ['{to}, dear. Then Ferdinand\'s for a cone. I\'ve earned it.', '{to}, please. I\'ve been a Coug since before your parents were born.'],
      jump: ['Oh my! Not since the Cougs went to the Rose Bowl!'],
      crash: ['Careful! There\'s a can of Cougar Gold in my purse!'],
      slow: ['Take your time, dear. A little less of it, though.'],
      thanks: ['Thank you, dear. Go Cougs!'],
      late: ['Well, I hope Ferdinand\'s is still open.'],
    },
  },
  {
    kind: 'fan', emoji: '🏈', who: 'game-day fan', pitch: 1.05,
    says: {
      hello: ['{to}! Kickoff at Martin Stadium is soon!', '{to}! The Ol\' Crimson flag is flying today!'],
      jump: ['TOUCHDOWN!', 'Butch would love that one!'],
      crash: ['Ouch! Flag on the play!'],
      smash: ['DEFENSE!'],
      fast: ['Faster than a Coug on a kick return!'],
      thanks: ['Thanks! Go Cougs! Beat the Huskies!'],
      late: ['We\'ll make the second half. Probably.'],
    },
  },
  {
    kind: 'cyclist', emoji: '🚴', who: 'cyclist with a flat', pitch: 1.1,
    says: {
      hello: ['{to}, please. Flat tire on the Chipman Trail.', '{to}. I was halfway to Moscow when it popped.'],
      jump: ['Bigger than the hill up Terre View!'],
      crash: ['I\'ll take my chances on the bike next time.'],
      fast: ['Ooh, nice draft.'],
      slow: ['I\'d be there by now on two wheels. Well, one and a half.'],
      thanks: ['Thanks! Now to find a new inner tube.'],
    },
  },
  {
    kind: 'vet', emoji: '🐶', who: 'vet student with a puppy', pitch: 1.2,
    says: {
      hello: ['{to}, please. Biscuit just had his checkup at the WSU vet hospital.', '{to}! Biscuit says woof.'],
      jump: ['Woof! He liked that one.'],
      crash: ['It\'s OK, Biscuit! It\'s OK!'],
      scrape: ['Biscuit does NOT like that noise.'],
      thanks: ['Biscuit says thank you!'],
    },
  },
];

/** Lines anyone might say: for moments a rider has nothing of their own for, and now and then instead. */
export const EVERYONE: Record<Moment, readonly string[]> = {
  hello: ['{to}, please!', 'Hi! {to}, if you don\'t mind.'],
  hurry: ['I\'m late! {to}, fast as you can!', '{to}, and step on it! I\'ll make it worth your while!', 'Quick, {to}! I\'ve got to be there before the Bryan Hall clock strikes!'],
  jump: ['Whoaaa!', 'We\'re flying!', 'Can we do that again?'],
  crash: ['Ow!', 'Watch the road!', 'That\'s not a road!'],
  smoke: ['Um, is the engine meant to smoke?', 'I smell burning. Is that us?'],
  smash: ['Was that a mailbox?', 'There goes somebody\'s fence!'],
  bumpCar: ['You hit a car!', 'They\'re honking at us!', 'Say sorry!'],
  scrape: ['That\'s the wall! The WALL!', 'Sparks! Why are there sparks?'],
  drift: ['Sideways! We\'re going sideways!', 'Is this how they drive in Spokane?'],
  fast: ['Wheee!', 'Too fast! Too fast!', 'Is there a speed limit in Pullman?'],
  slow: ['Are we there yet?', 'The gas is the one on the right.'],
  thanks: ['Thanks!', 'Here we are. Thanks!'],
  late: ['Finally!', 'I could\'ve walked. Uphill. Both ways.'],
};

/** What people out walking shout when you whizz close past them. */
export const NEAR_MISS: readonly string[] = [
  'Hey! Watch it!',
  'Slow down! This isn\'t the Apple Cup!',
  'I nearly dropped my Ferdinand\'s cone!',
  'Easy! I just bought this Cougar Gold!',
  'My lentil burger!',
  'You\'ll scare the bears at the Bear Center!',
  'Hey! I\'m walking to class!',
  'That\'s no way to drive in Pullman!',
];

/** What people out walking shout when they have to jump out of your way. */
export const JUMPED_CLEAR: readonly string[] = [
  'Whoa! I\'m walking here!',
  'Eyes on the road, Coug!',
  'That\'s a sidewalk, not a shortcut!',
  'Nearly made me drop my coffee!',
  'Not today, buddy!',
  'Hey! Pedestrians first!',
];

/** What people out walking say, getting up, after a cartoon bump from your car (nobody's hurt). */
export const BUMPED: readonly string[] = [
  'Oof! I\'m okay!',
  'Ow! Who taught you to drive?',
  'I\'m fine! Totally fine!',
  'My hat! Where\'s my hat?',
  'That\'s going in the Daily Evergreen!',
  'Hey! I just got up!',
];

/** What people out walking call out, friendly, as you roll slowly past. */
export const GREETINGS: readonly string[] = [
  'Go Cougs!',
  'Nice ride!',
  'Beautiful day on the Palouse!',
  'Windy enough for you? Welcome to Pullman!',
  'See you at the Lentil Festival!',
  'Wazzu!',
  'Mind the hills!',
  'Have you tried Ferdinand\'s ice cream?',
  'Only eight miles to Moscow!',
];

/** Somewhere a passenger is going, as their lines put it. */
export function fillIn(line: string, to = 'there'): string {
  return line.replaceAll('{to}', to);
}

/** A rider at random. `random` gives numbers from 0 to 1. */
export function pickRider(random: () => number = Math.random): Rider {
  return RIDERS[Math.floor(random() * RIDERS.length) % RIDERS.length];
}

/**
 * A line for a rider at a moment: one of their own, or now and then (or
 * always, if they have none) one anyone might say. Never `avoid` (the last
 * thing they said), if there's anything else to say.
 */
export function lineFor(rider: Rider, moment: Moment, random: () => number = Math.random, to?: string, avoid?: string): string {
  const own = rider.says[moment];
  const pool = own && own.length && (random() < 0.7 || moment === 'hello') ? own : EVERYONE[moment];
  const lines = pool.map((line) => fillIn(line, to));
  const fresh = lines.filter((line) => line !== avoid);
  const from = fresh.length ? fresh : lines;
  return from[Math.floor(random() * from.length) % from.length];
}

/** The shortest gap between a passenger's lines (seconds), so they chat rather than babble. */
export const GAP = 3.5;
/** The shortest gap between two lines about the same thing (seconds). */
export const SAME_AGAIN = 12;
/** Hellos and goodbyes are always said; and so is a first puff of smoke. */
const ALWAYS: ReadonlySet<Moment> = new Set(['hello', 'hurry', 'thanks', 'late', 'smoke']);

/** A passenger riding with you: who they are and what they've said. */
export class Chatter {
  rider: Rider | null = null;
  private lastSaid = -Infinity;
  private readonly lastAbout = new Map<Moment, number>();
  private lastLine = '';

  constructor(private readonly random: () => number = Math.random) {}

  /** Someone gets in. */
  board(rider: Rider = pickRider(this.random)): Rider {
    this.rider = rider;
    this.lastSaid = -Infinity;
    this.lastAbout.clear();
    return rider;
  }

  /** They get out (or the round ends). */
  leave(): void {
    this.rider = null;
  }

  /**
   * What the passenger says about `moment` at `now` (seconds), going to `to`;
   * or null if nobody's riding, or they've spoken too recently.
   */
  say(moment: Moment, now: number, to?: string): string | null {
    const rider = this.rider;
    if (!rider) return null;
    if (!ALWAYS.has(moment)) {
      if (now - this.lastSaid < GAP) return null;
      if (now - (this.lastAbout.get(moment) ?? -Infinity) < SAME_AGAIN) return null;
    }
    const line = lineFor(rider, moment, this.random, to, this.lastLine);
    this.lastSaid = now;
    this.lastAbout.set(moment, now);
    this.lastLine = line;
    return line;
  }
}

/** People out walking: at most one shout this often (seconds)... */
export const SHOUT_EVERY = 6;
/** ...and one friendly greeting this often. */
export const GREET_EVERY = 14;
/** You whizz past someone closer than this (metres)... */
export const NEAR_MISS_WITHIN = 4.5;
/** ...faster than this (m/s, about 20 mph), and they shout. */
export const NEAR_MISS_SPEED = 9;
/** Roll past closer than this (metres), slower than this (m/s), and they may call out hello. */
export const GREET_WITHIN = 8;
export const GREET_SPEED = 5;

/** What someone out walking says as you go past at `speed` (m/s), `away` metres off; null for nothing. */
export function streetShout(away: number, speed: number, random: () => number = Math.random): { line: string; near: boolean } | null {
  const fast = Math.abs(speed);
  if (away < NEAR_MISS_WITHIN && fast > NEAR_MISS_SPEED) return { line: NEAR_MISS[Math.floor(random() * NEAR_MISS.length) % NEAR_MISS.length], near: true };
  if (away < GREET_WITHIN && fast < GREET_SPEED) return { line: GREETINGS[Math.floor(random() * GREETINGS.length) % GREETINGS.length], near: false };
  return null;
}

/**
 * What friends standing about in a circle are chatting about, overheard as you drive slowly past:
 * students in a college town, talking like students. Each conversation is a few lines, passed
 * round the circle one line each (see `gatherings.ts`).
 */
export const GROUP_TALK: readonly (readonly string[])[] = [
  ['Ferdinand\'s after this?', 'Say less 🍦', 'Cougar Gold on a cracker is a whole personality'],
  ['I have an 8am tomorrow', 'Skill issue tbh', 'Rude 😭'],
  ['The walk up to campus is lowkey my cardio', 'Real. My calves are thriving', 'Leg day every day fr'],
  ['Who\'s going to the game Saturday?', 'Me, I\'m so seated', 'Go Cougs!! 🐾'],
  ['This wind is actually unhinged', 'My hair is in Moscow rn', 'Classic Palouse 💀'],
  ['He left me on read for three days', 'Red flag', 'Red flag fr 🚩'],
  ['Terrell open late tonight?', 'Yeah, finals grind era', 'We\'re so cooked', 'Speak for yourself 💅'],
  ['Did you see that sunset over the wheat fields?', 'Literally a screensaver', 'The Palouse ate that ✨'],
  ['Rent\'s due and my vibes are low', 'Felt that in my soul'],
  ['No because that midterm was not it', 'Curve better be generous', 'Manifesting a curve 🙏'],
  ['Butch walked right past me today', 'No way', 'Pics or it didn\'t happen'],
  ['Lowkey Pullman is so cozy', 'Highkey', 'Small town, big vibes'],
  ['My group project partner ghosted', 'It\'s giving solo project', 'Not the group chat being silent 😭'],
  ['Are we doing Moscow tonight?', 'Bro it\'s eight miles', 'Pullman it is'],
  ['I\'m not a morning person', 'You\'re barely an afternoon person', 'Valid tbh'],
  ['The dining hall had a W today', 'Wait what was it', 'Breakfast for dinner 🧇', 'Elite'],
  ['Is it cold or am I just from Seattle?', 'It\'s giving Arctic', 'Wait till January 🥶'],
  ['I\'ve been on the bus for twenty minutes', 'The bus has a mind of its own', 'Main character energy, honestly'],
  ['Study sesh at the CUB?', 'Only if there\'s snacks', 'There\'s always snacks'],
  ['Ok but that lecture was actually fire', 'Who are you', 'Nerd behaviour 🤓', 'Proud of it'],
];

/** What frisbee throwers call out to each other. */
export const FRISBEE_CALLS: readonly string[] = ['Nice catch!', 'Mine!', 'My bad 😭', 'Send it!', 'Ooh, so clean', 'Huck it!', 'Yeet!', 'Whoops, wind!'];
