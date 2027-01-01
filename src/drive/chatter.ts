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
      hello: [
        '{to}, please! I have a midterm and zero coffee.', '{to}! Go Cougs! Also, hurry.', '{to}, please. I slept through my alarm. Again.',
        '{to}, please! My lab partner is already texting in all caps.', '{to}! I owe someone notes and I haven\'t taken any.',
        '{to}, please. I\'m running on two hours of sleep and a granola bar.', '{to}! My study group started without me. Rude.',
        '{to}, please! I left my clicker in my other jacket.', '{to}. Please be quick, my phone\'s on two percent.',
      ],
      jump: [
        'Better than sledding down Pioneer Hill!', 'WAZZU!',
        'That was more exciting than my whole semester!', 'I felt that in my student loans!',
        'Okay, that\'s going on my story.', 'Higher than my GPA! Kidding. Mostly.',
      ],
      crash: [
        'My backpack! My laptop! My ramen!', 'This is going in the Daily Evergreen.',
        'My textbook cost more than this car!', 'Not the iced coffee! Anything but the iced coffee!',
        'My essay is on that laptop and it is NOT backed up!', 'I paid for this ride with my laundry money!',
      ],
      fast: ['Faster than the bus up College Hill!', 'Faster than my professor\'s slides!', 'This is faster than the Wi-Fi in my dorm!'],
      slow: ['I could walk up College Hill faster than this.', 'My lecture will be over by the time we get there.', 'Is this the scenic route? Because I\'ve seen it.'],
      thanks: [
        'Thanks! Go Cougs!', 'Made it! Ferdinand\'s is on me. Not really, I\'m broke.',
        'Thank you! I\'ll name my first startup after you.', 'Legend! Five stars, no notes.',
        'Thanks! Time to pretend I did the reading.', 'Made it! Now I just need a nap and a miracle.',
      ],
      late: ['I missed the quiz. At least the Palouse looked nice.', 'Well, there goes my attendance grade.', 'I\'ll just tell them the wind blew me off course.'],
    },
  },
  {
    kind: 'farmer', emoji: '🧑‍🌾', who: 'Palouse farmer', pitch: 0.8,
    says: {
      hello: [
        '{to}, please. Then back to the lentils.', '{to}. Wheat\'s in, so I\'ve got all day. Well, till sundown.',
        '{to}, please. Need a part for the combine and the store closes at five.', '{to}. Truck\'s in the shop, so here I am.',
        '{to}, please. Then home before the cows notice I\'m gone.', '{to}. Mind the hills, they\'re steeper than they look.',
      ],
      jump: ['Ha! Steeper than the hills out by Colfax!', 'Haven\'t been that high since I fixed the grain bin roof!', 'Whoa there! That\'s a Palouse roller coaster!'],
      crash: [
        'I\'ve had gentler rides in the combine.', 'That\'s nothing. You should feel the wind on the Palouse.',
        'Rougher than a gravel road in March.', 'My hat stayed on. That\'s what matters.',
        'Shook me harder than a hailstorm in July.', 'Felt like hitting a rut on the back forty.',
      ],
      smash: ['Mind the fences! Those keep the cows in!', 'Somebody\'s going to be mending that for a week!', 'That\'s a fence post, not a suggestion!'],
      fast: ['Drives like it\'s harvest and rain\'s coming!', 'Haven\'t gone this fast since the county fair!', 'Easy! I\'ve got seed packets in my pocket!'],
      slow: ['My tractor\'s faster than this, and it\'s older than me.', 'Wheat grows faster than this.', 'I\'ve seen snails pass a combine quicker.'],
      thanks: ['Much obliged. Come out to the Lentil Festival!', 'Thank you kindly. Wave if you see my truck.', 'Appreciate it. Drop by and I\'ll show you the lentils.'],
      late: ['Well. The lentils didn\'t wait, but I did.', 'Store\'s closed. Guess I\'ll fix it with baling wire.', 'Late? Out here, late is just tomorrow morning.'],
    },
  },
  {
    kind: 'professor', emoji: '👩‍🏫', who: 'professor', pitch: 1.0,
    says: {
      hello: [
        '{to}, please. Office hours in Bryan Hall at the top of the hour.', '{to}. And no, this won\'t be on the exam.',
        '{to}, please. I have ninety papers to grade and one red pen.', '{to}. I\'m giving a guest lecture and I\'ve lost my notes.',
        '{to}, please. Faculty meeting. Pray for me.', '{to}. Drive carefully, I\'m carrying the only copy of the final.',
      ],
      jump: ['Fascinating! A textbook ballistic arc.', 'Remarkable! I must tell the physics department.', 'Newton would be very proud of you.'],
      crash: ['That will cost you participation points.', 'Let\'s call that an experiment that did not go to plan.', 'I\'ll be citing this in my next paper. As a warning.'],
      drift: ['Ah, the coefficient of friction. Lovely.', 'An elegant demonstration of angular momentum.', 'I may use this in my lecture on inertia.'],
      fast: ['At this rate we\'ll beat the Bryan Hall clock.', 'This exceeds my expected value considerably.', 'Speed equals distance over time. A lot of distance.'],
      slow: ['I\'ve graded faster than this.', 'Tenure came quicker than this ride.', 'I could write a whole syllabus in this time.'],
      thanks: ['Splendid. A plus.', 'Thank you. Extra credit for you.', 'Excellent work. I\'ll write you a reference.'],
      late: ['B minus. Points off for being late.', 'Hmm. I\'ll have to start class with a pop quiz.', 'Late, but I\'ll accept it. Once.'],
    },
  },
  {
    kind: 'grandma', emoji: '👵', who: 'lifelong Coug', pitch: 1.15,
    says: {
      hello: [
        '{to}, dear. Then Ferdinand\'s for a cone. I\'ve earned it.', '{to}, please. I\'ve been a Coug since before your parents were born.',
        '{to}, dear. My bridge club waits for no one.', '{to}, please. I brought cookies if you drive nicely.',
        '{to}, dear. I\'m meeting my grandson. He\'s a sophomore, you know.', '{to}, please. And mind my hip on the corners.',
      ],
      jump: ['Oh my! Not since the Cougs went to the Rose Bowl!', 'Goodness! My knitting went everywhere!', 'Whee! Do it again, dear. Don\'t tell my doctor.'],
      crash: ['Careful! There\'s a can of Cougar Gold in my purse!', 'Oh dear, my cookies are crumbs now.', 'I\'ve been through worse. I drove a Buick in the seventies.'],
      slow: ['Take your time, dear. A little less of it, though.', 'At this speed I\'ll be a great-grandma by the time we arrive.', 'My cat is quicker than this, and she\'s fourteen.'],
      thanks: ['Thank you, dear. Go Cougs!', 'Bless you, dear. Have a cookie.', 'Thank you! I\'ll tell all the girls at bridge about you.'],
      late: ['Well, I hope Ferdinand\'s is still open.', 'Oh well. At my age you learn to be patient.', 'Late again. My grandson will tease me.'],
    },
  },
  {
    kind: 'fan', emoji: '🏈', who: 'game-day fan', pitch: 1.05,
    says: {
      hello: [
        '{to}! Kickoff at Martin Stadium is soon!', '{to}! The Ol\' Crimson flag is flying today!',
        '{to}! I\'ve had this crimson face paint on since six a.m.!', '{to}! My tailgate buddies saved me a burger!',
        '{to}! It\'s game day, baby! Go Cougs!', '{to}! I can hear the band from here!',
      ],
      jump: ['TOUCHDOWN!', 'Butch would love that one!', 'That\'s a Hail Mary!', 'Field goal is GOOD!', 'Up and over! Just like our defense!', 'Somebody get that on the Jumbotron!'],
      crash: ['Ouch! Flag on the play!', 'That\'s a personal foul!', 'Roughing the passenger! Fifteen yards!'],
      smash: ['DEFENSE!', 'SACKED!', 'What a hit! Crimson and gray all day!'],
      fast: ['Faster than a Coug on a kick return!', 'Breakaway! Nobody\'s catching us!', 'Go go go! Hurry-up offense!'],
      thanks: ['Thanks! Go Cougs! Beat the Huskies!', 'Thanks! Save me a seat in the student section!', 'Appreciate it! GO! COUGS!'],
      late: ['We\'ll make the second half. Probably.', 'Did we miss kickoff? Don\'t tell me the score!', 'Late, but the Cougs always need us in the fourth quarter.'],
    },
  },
  {
    kind: 'cyclist', emoji: '🚴', who: 'cyclist with a flat', pitch: 1.1,
    says: {
      hello: [
        '{to}, please. Flat tire on the Chipman Trail.', '{to}. I was halfway to Moscow when it popped.',
        '{to}, please. Is there room for my bike? It\'s very light.', '{to}. Headwind the whole way, then a thorn. Classic.',
        '{to}, please. My legs say no, my bike says no, so here I am.', '{to}. Mind the spandex, it\'s been a long day.',
      ],
      jump: ['Bigger than the hill up Terre View!', 'Sick! I\'ve been trying to bunny-hop like that for years!', 'That\'s a whole mountain stage!'],
      crash: ['I\'ll take my chances on the bike next time.', 'At least on a bike you only fall over.', 'My helmet\'s in the back. Can I wear it now?'],
      fast: ['Ooh, nice draft.', 'This is my new personal record!', 'Faster than the descent down Kamiak Butte!'],
      slow: ['I\'d be there by now on two wheels. Well, one and a half.', 'I could pedal backwards faster than this.', 'A tailwind would help. Do cars get tailwinds?'],
      thanks: ['Thanks! Now to find a new inner tube.', 'Thank you! Saved me a long walk.', 'Thanks! Next time, I\'ll pack a spare.'],
    },
  },
  {
    kind: 'vet', emoji: '🐶', who: 'vet student with a puppy', pitch: 1.2,
    says: {
      hello: [
        '{to}, please. Biscuit just had his checkup at the WSU vet hospital.', '{to}! Biscuit says woof.',
        '{to}, please. Biscuit got a gold star from the vet today.', '{to}! Don\'t mind the fur, he sheds when he\'s happy.',
        '{to}, please. Biscuit wants to see the Bear Center.', '{to}! Biscuit loves car rides. He\'s already wagging.',
      ],
      jump: ['Woof! He liked that one.', 'Biscuit\'s ears just flew straight up!', 'He\'s barking for an encore!'],
      crash: ['It\'s OK, Biscuit! It\'s OK!', 'Biscuit\'s fine. I\'m less fine.', 'He spilled his treats. He\'s eating them off the floor.'],
      scrape: ['Biscuit does NOT like that noise.', 'He\'s growling at the wall now.', 'Biscuit is hiding under the seat.'],
      thanks: ['Biscuit says thank you!', 'He licked the seat. That means five stars.', 'Thanks! Biscuit wants to ride with you again.'],
    },
  },
];

/** Lines anyone might say: for moments a rider has nothing of their own for, and now and then instead. */
export const EVERYONE: Record<Moment, readonly string[]> = {
  hello: [
    '{to}, please!', 'Hi! {to}, if you don\'t mind.',
    'Hey! {to}, thanks!', '{to}, when you\'re ready.',
    'Morning! {to}, please.', '{to}! I\'ll buckle up.',
  ],
  hurry: [
    'I\'m late! {to}, fast as you can!', '{to}, and step on it! I\'ll make it worth your while!', 'Quick, {to}! I\'ve got to be there before the Bryan Hall clock strikes!',
    '{to}! I have five minutes and a dream!', 'Hurry! {to}! My meeting started already!', '{to}, quick! Pretend it\'s the last lap!',
    '{to}! As fast as Pullman allows!', 'Floor it! {to}! I can\'t be late again!', '{to}, please, and don\'t spare the horses!',
  ],
  jump: [
    'Whoaaa!', 'We\'re flying!', 'Can we do that again?',
    'My stomach is still up there!', 'Did we just fly over the Palouse?', 'Airtime!',
    'I saw Moscow from up there!', 'Okay, that was awesome.', 'Is this car part plane?',
  ],
  crash: [
    'Ow!', 'Watch the road!', 'That\'s not a road!',
    'Yikes!', 'Was that on purpose?', 'Please keep the wheels on the ground!',
    'My teeth rattled!', 'I think I bit my tongue!', 'That one left a mark!',
  ],
  smoke: [
    'Um, is the engine meant to smoke?', 'I smell burning. Is that us?',
    'Should we pull over? There\'s smoke!', 'Is that steam or trouble?',
    'Something smells like burnt toast.', 'The car is sighing. That can\'t be good.',
  ],
  smash: [
    'Was that a mailbox?', 'There goes somebody\'s fence!',
    'Did we just take out a bench?', 'Oops! That was someone\'s garden!',
    'Who put that there? Oh, it was always there.', 'That\'s going to need a new paint job!',
  ],
  bumpCar: [
    'You hit a car!', 'They\'re honking at us!', 'Say sorry!',
    'Wave! Wave and look sorry!', 'Did you even see them?', 'Oh no, they look mad.',
    'That\'s a whole fender bender!', 'Should we swap insurance?', 'Keep driving! No, stop! No, keep driving!',
  ],
  scrape: [
    'That\'s the wall! The WALL!', 'Sparks! Why are there sparks?',
    'Too close! Too close!', 'I can hear the paint coming off!',
    'Ouch, the side of the car!', 'We just high-fived a wall!',
  ],
  drift: [
    'Sideways! We\'re going sideways!', 'Is this how they drive in Spokane?',
    'Whoa, we\'re sliding!', 'Very stylish. Very scary.',
    'Who taught you to drive, a hockey puck?', 'The back of the car is winning!',
  ],
  fast: [
    'Wheee!', 'Too fast! Too fast!', 'Is there a speed limit in Pullman?',
    'The trees are a blur!', 'My hair is going backwards!', 'Hold on to your hats!',
    'Is this a car or a rocket?', 'I can feel my cheeks flapping!', 'Faster than the Palouse wind!',
  ],
  slow: [
    'Are we there yet?', 'The gas is the one on the right.',
    'Did we stop moving?', 'A tumbleweed just passed us.',
    'I could knit a scarf at this speed.', 'Wake me up when we\'re there.',
  ],
  thanks: [
    'Thanks!', 'Here we are. Thanks!',
    'Thanks for the lift!', 'Perfect, thank you!',
    'Cheers, driver!', 'Thanks! Have a good one!',
  ],
  late: [
    'Finally!', 'I could\'ve walked. Uphill. Both ways.',
    'Better late than never, I guess.', 'Well, we got here eventually.',
    'I\'ll just tell them traffic was bad.', 'Fashionably late, at least.',
  ],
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
  'Whoa! Too close!',
  'You nearly gave me a heart attack!',
  'This is a college town, not a racetrack!',
  'Hey! My notes went everywhere!',
  'Slow down! Kids walk here!',
  'Yikes! You missed me by an inch!',
  'Easy on the gas, speed racer!',
  'Hey! I\'m carrying soup here!',
  'Nope! Not today!',
  'Go drive that fast in Spokane!',
  'My life flashed before my eyes!',
  'You almost hit my dog! Well, I don\'t have a dog. But still!',
  'This is a crosswalk, buddy!',
  'Slow down! The hills aren\'t going anywhere!',
  'I just washed this jacket!',
  'Hey! Mind the walkers!',
];

/** What people out walking shout when they have to jump out of your way. */
export const JUMPED_CLEAR: readonly string[] = [
  'Whoa! I\'m walking here!',
  'Eyes on the road, Coug!',
  'That\'s a sidewalk, not a shortcut!',
  'Nearly made me drop my coffee!',
  'Not today, buddy!',
  'Hey! Pedestrians first!',
  'Ha! Missed me!',
  'Too slow! I\'ve got cat reflexes!',
  'Did you see that jump? Ten out of ten!',
  'Who gave you a license?',
  'I didn\'t sign up for parkour today!',
  'Hey! I almost dropped my phone!',
  'Watch where you\'re going!',
  'That\'s why I do leg day!',
  'You owe me a new pair of shoes!',
  'Rude! I was mid-sentence!',
  'Saved by my lightning-fast feet!',
  'Not cool! Not cool at all!',
];

/** What people out walking say when you honk at them. */
export const HONKED: readonly string[] = [
  'Beep beep to you too!',
  'Okay, okay, I see you!',
  'Was that for me?',
  'Rude! I\'m on the sidewalk!',
  'Honk if you love Pullman!',
  'Go Cougs! Honk honk!',
  'Who honks in Pullman? Chill!',
  'Did a goose just drive by?',
  'Aaah! My soul left my body!',
  'Not the honk! Not on finals week!',
  'I literally jumped out of my shoes!',
  'Love the enthusiasm, hate the volume!',
  'Hi to you too, I guess?',
  'That horn is giving clown car!',
  'Jumpscare in broad daylight!',
  'Honk again and I\'m telling Butch!',
];

/** What people out walking say, getting up, after a cartoon bump from your car (nobody's hurt). */
export const BUMPED: readonly string[] = [
  'Oof! I\'m okay!',
  'Ow! Who taught you to drive?',
  'I\'m fine! Totally fine!',
  'My hat! Where\'s my hat?',
  'That\'s going in the Daily Evergreen!',
  'Hey! I just got up!',
  'I can see stars! And it\'s daytime!',
  'Did anyone get that on video?',
  'I bounced! I actually bounced!',
  'Wheee! Wait, that wasn\'t fun!',
  'I\'m good! I\'m good! Which way is up?',
  'My coffee! I saved my coffee!',
  'Okay, ow. Mostly okay. Mostly ow.',
  'I flew! Like a bird! A grumpy bird!',
  'Ten points for distance, zero for style!',
  'I meant to do that. Totally meant to.',
  'Oof! Nothing a Ferdinand\'s cone won\'t fix!',
  'Hey! I\'m not a bowling pin!',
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
  'Howdy!',
  'Lovely car!',
  'Drive safe!',
  'Great day for a drive!',
  'Hi there! Enjoy the hills!',
  'Love the color!',
  'Go Cougs! Beat the Huskies!',
  'Cougar Gold is on sale, you know!',
  'Have a good one!',
  'Don\'t forget to wave at Butch!',
  'Nice and slow, that\'s the way!',
  'Watch out for the wind on Grand!',
  'Welcome to Pullman!',
  'The sunset\'s gorgeous tonight!',
  'Hey neighbor!',
  'Stop by the farmers market!',
  'The wheat looks great this year!',
  'Crimson and gray!',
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

/** What people say to the Cook or the Farmer when one walks by or waves. */
export const HELLOS: Readonly<Record<'cook' | 'farmer', readonly string[]>> = {
  cook: [
    'Hey, it\'s the Cook!', 'Something smells good!', 'What\'s for dinner?', 'Is that lentil soup?', 'Best apron in Pullman!',
    'Save me a bowl!', 'Go Cougs!', 'Got any Cougar Gold for that?',
  ],
  farmer: [
    'Howdy, neighbor!', 'How\'s the wheat looking?', 'Think it\'ll rain?', 'That\'s a lot of hay!', 'Good harvest this year?',
    'Say hi to the cows!', 'Go Cougs!', 'Nice hat!',
  ],
};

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
  ['I bought a Cougar Gold tin as a snack', 'A whole tin??', 'It\'s called self care'],
  ['Who stole my seat in the library', 'It was me, I\'m sorry', 'Betrayal 😤'],
  ['The squirrels here are so bold', 'One took my bagel yesterday', 'They run this campus fr 🐿️'],
  ['My roommate microwaved fish again', 'Evict immediately', 'Crime scene behavior'],
  ['I walked up Stadium Way in the snow', 'Respect', 'You\'re built different ❄️'],
  ['Did you finish the reading?', 'Define finish', 'So no', 'So no 😅'],
  ['I\'m switching majors again', 'That\'s your third time', 'Fourth, actually', 'Iconic'],
  ['The Bryan Hall clock is so pretty at night', 'Romantic era unlocked', 'Stop 😭'],
  ['Free pizza at the CUB today', 'Say no more', 'I\'m already walking 🍕'],
  ['My phone died during the exam', 'Was that a bad thing?', 'Honestly no'],
  ['I just saw a hawk on the Mall', 'Majestic', 'Nature is healing 🦅'],
  ['Hot take: Pullman fall is the best season', 'Not a hot take', 'Facts 🍂'],
  ['I need a nap and a hug', 'Here, hug', 'Nap\'s on you though'],
  ['Who\'s down for Kamiak Butte this weekend?', 'Me if it\'s not windy', 'It\'s always windy', 'Me anyway'],
  ['The Rec Center was packed today', 'New year, new me crowd', 'It\'s December 💀'],
  ['I put my hoodie on inside out all day', 'Fashion statement', 'Trendsetter honestly'],
  ['Mom sent a care package', 'Did she send snacks', 'So many snacks', 'I\'m coming over'],
  ['I tripped in front of my crush', 'Iconic', 'Meet cute energy', 'I want to move to Moscow'],
  ['Laundry room is full again', 'The struggle', 'Wear it twice, no one knows'],
  ['Did you hear the band practicing?', 'From three blocks away', 'Bops though 🎺'],
  ['I tried to cook pasta and set off the alarm', 'Chef', 'Gordon Ramsay is shaking'],
  ['It\'s snowing! First snow!', 'Snowball fight at Terrell?', 'Bet ❄️'],
  ['My TA said great question', 'Main character moment', 'Peak academia'],
  ['Spring break plans?', 'Sleeping', 'Elite plan', 'Same 😴'],
  ['I\'m on my fifth coffee', 'Your heart rate tho', 'I can hear colors'],
  ['That hill nearly took me out', 'Which one', 'All of them honestly'],
  ['Wanna get Mexican food after?', 'Always', 'Chips and salsa, my love language'],
  ['I left my umbrella at home', 'It\'s the Palouse, it\'ll just blow away', 'True ☂️'],
  ['Group chat is popping off', 'What happened', 'Someone sent a cat video', 'Wholesome'],
  ['My professor knows my name now', 'Is that good?', 'Unclear tbh'],
  ['I want to adopt a dog so bad', 'Your lease says no', 'My heart says yes 🐶'],
  ['Basketball game at Beasley tonight?', 'Obviously', 'Wear crimson!'],
  ['I finally got a parking spot', 'Where?', 'Half a mile away', 'Still a W'],
  ['Wheat fields look like the ocean', 'Palouse ocean', 'No sharks though 🌾'],
  ['Did the bus just skip our stop?', 'It saw us and kept going', 'Personal attack'],
  ['I\'m so ready for winter break', 'Same', 'Home cooking era 🥘'],
  ['This sweater is from the bookstore', 'Crimson suits you', 'Thanks, I\'m a Coug'],
  ['Midterms are a social construct', 'Tell that to my professor', 'Tried, failed'],
  ['Someone just waved at me but I don\'t know them', 'Wave back anyway', 'Pullman friendly ✌️'],
  ['Late night at Ferdinand\'s?', 'They close early', 'Tragic', 'Tomorrow then 🍦'],
];

/** What people playing catch at a tailgate call out. */
export const FOOTBALL_CALLS: readonly string[] = [
  'Go long!', 'Touchdown!', 'I was open!', 'Go Cougs!', 'Right in the numbers!', 'Butterfingers!', 'Hail Mary!', 'Spiral!',
  'Put me in, coach!', 'Watch the potato salad!', 'Not the grill!', 'Two hands!', 'Palouse wind, man', 'Again, again!',
];

/** What frisbee throwers call out to each other. */
export const FRISBEE_CALLS: readonly string[] = [
  'Nice catch!', 'Mine!', 'My bad 😭', 'Send it!', 'Ooh, so clean', 'Huck it!', 'Yeet!', 'Whoops, wind!',
  'Got it!', 'Over here!', 'Big throw!', 'Clean!', 'Too high!', 'Coming your way!', 'Let\'s gooo!', 'Flick it!',
  'Ooh, a curve!', 'Catch of the year!', 'Heads up!', 'Smooth!', 'That one\'s yours!', 'Palouse wind, man', 'Do it again!', 'Ayy!',
];
