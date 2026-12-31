/**
 * The football game on Martin Stadium's field on game day: play after play, up and down the
 * painted lines. Only rules, no drawing (that's in fieldPicture.ts). Metres and seconds; x runs
 * along the field and z across it, as on the map.
 */
const YARD = 0.9144;
/** The painted field: its middle, and from there to each goal line and sideline. */
export const FIELD = { x: 1263, z: -90, goal: 50 * YARD, side: 26.65 * YARD } as const;
/** An end zone is this deep. */
const END_ZONE = 10 * YARD;

/** Where a drive has got to. `way` is which way the team with the ball is going (+1 east), `at` how far along that way from the middle, in metres. */
export interface Drive { home: boolean; way: 1 | -1; at: number; down: number; toGo: number }
export type PlayKind = 'run' | 'pass' | 'missed pass';
/** One play: the drive as it starts, what's run, how far it gains, who catches a pass, and how the field looks as it ends. */
export interface Play { from: Drive; kind: PlayKind; gain: number; receiver: number; lane: number; touchdown: boolean; next: Drive }

export function kickOff(home: boolean): Drive { return { home, way: home ? 1 : -1, at: -FIELD.goal + 25 * YARD, down: 1, toGo: 10 * YARD }; }

/** Picks the next play and works out what comes of it. */
export function nextPlay(from: Drive, random: () => number): Play {
  const pass = random() < 0.5, missed = pass && random() < 0.3, left = FIELD.goal - from.at;
  const long = random() < 0.14 ? 1 : 0;
  const gain = missed ? 0 : Math.min(left + 3, (pass ? 5 + random() * 9 + long * 7 : -1 + random() * 8 + long * 8));
  const touchdown = gain >= left;
  const kind: PlayKind = missed ? 'missed pass' : pass ? 'pass' : 'run';
  let next: Drive;
  if (touchdown) next = kickOff(!from.home);
  else if (gain >= from.toGo) next = { ...from, at: from.at + gain, down: 1, toGo: 10 * YARD };
  else if (from.down < 4) next = { ...from, at: from.at + gain, down: from.down + 1, toGo: from.toGo - gain };
  // Out of downs: the other side has it, going the other way.
  else next = { home: !from.home, way: from.way === 1 ? -1 : 1, at: Math.max(-FIELD.goal + 3, -(from.at + gain)), down: 1, toGo: 10 * YARD };
  return { from, kind, gain, receiver: Math.floor(random() * 3), lane: (random() - 0.5) * 14, touchdown, next };
}

/** How long a play runs, and the pile-up (or the dance in the end zone) after it. */
export const PLAY_FOR = 4.6, AFTER = 1.6, DANCE = 5;
const SET = 1.4, SNAP_TO_THROW = 1.9, BALL_FLIES = 1.1, HAND_OFF = 0.6;
/** They jog back into line at no more than this (m/s). */
const JOG = 4.6;

export interface Footballer { x: number; z: number; heading: number; speed: number; /** 0 upright to 1 flat out. */ down: number; crouch: number; cheer: number }
export interface Ball { x: number; y: number; z: number; held: number | null }

/** Behind the line of scrimmage and across it, for the side with the ball: five linemen, the tight end, the quarterback, the running back and three receivers. */
const OFFENCE: readonly (readonly [number, number])[] = [[-0.9, 0], [-1, 1.5], [-1, -1.5], [-1.1, 3], [-1.1, -3], [-1.1, 4.6], [-5, 0], [-5.6, 2], [-1.2, 19], [-1.2, -18.5], [-2.2, 12.5]];
const DEFENCE: readonly (readonly [number, number])[] = [[0.9, 0.8], [0.9, -0.8], [1, 2.6], [1, -2.6], [5, 0], [5.4, 4.6], [5.4, -4.6], [6, 18.5], [6, -18], [12.5, 7], [12.5, -7]];
const QUARTERBACK = 6, RUNNER = 7, RECEIVERS = [8, 9, 10];

type Spot = [number, number];

/** Everyone's spots in line for a drive: the side with the ball first. */
function lineUp(d: Drive): Spot[] {
  return [...OFFENCE, ...DEFENCE].map(([along, across]) => [d.at + along, across]);
}

/** Who has the ball at the end, and where they get to (along the way they're going, and across). */
function carrier(play: Play): { who: number; to: Spot } {
  const who = play.kind === 'run' ? RUNNER : RECEIVERS[play.receiver];
  return { who, to: [play.from.at + play.gain, play.kind === 'run' ? play.lane : OFFENCE[who][1] * 0.75] };
}

/** Where all 22 have got to, `t` seconds after the snap, along and across. */
function during(play: Play, t: number): Spot[] {
  const { who, to } = carrier(play), k = Math.min(1, t / PLAY_FOR), start = lineUp(play.from), at = play.from.at;
  return start.map(([along, across], i) => {
    if (i === who) {
      if (play.kind === 'run') { const go = ease2(Math.max(0, (t - HAND_OFF * 0.5) / (PLAY_FOR - HAND_OFF * 0.5))); return [along + (to[0] - along) * go, across + (to[1] - across) * go + Math.sin(go * Math.PI * 2) * 0.9]; }
      return [along + (to[0] + (play.kind === 'missed pass' ? 9 : 0) - along) * ease2(k), across + (to[1] - across) * k * k];
    }
    if (i === QUARTERBACK) return [along - 2.2 * ease(Math.min(1, t / 1.3)), across + 0.4 * Math.sin(t * 2)];
    if (i < 11) {
      // Receivers run their routes; the rest push forward a step at a time.
      if (RECEIVERS.includes(i)) return [along + 14 * ease2(k), across * (1 - 0.3 * k * k)];
      return [along + (i === RUNNER ? 2.5 : 1.3 * Math.sin(i * 1.7 + 1)) * k, across + 0.5 * Math.sin(t * 2.2 + i) * k];
    }
    const n = i - 11, ring = n * 2.4, close = n >= 4 ? 0.95 + (n % 3) * 0.35 : 0;
    // The line holds on to the line; everyone behind them runs down whoever has the ball.
    if (n < 4) return [along + 1.3 * Math.sin(n * 1.3 + 0.4) * k, across + 0.5 * Math.sin(t * 2.2 + n) * k];
    const goal: Spot = [to[0] + Math.cos(ring) * close + (play.touchdown ? -2 : 0), to[1] + Math.sin(ring) * close], chase = ease2(Math.max(0, (k - 0.15) / 0.85));
    // Only the nearer ones get there.
    const share = n >= 7 && Math.abs(across - to[1]) > 14 ? 0.35 : 1;
    const watching = play.kind === 'run' ? at : at + 3;
    return [along + (watching - at) * 0.3 * k * (1 - chase) + (goal[0] - along) * chase * share, across + (goal[1] - across) * chase * share];
  });
}

/**
 * The game, moved on a little at a time. `players` holds the home side's eleven and then the
 * visitors', and `joy` is how much the home crowd has to shout about, 0 to 1.
 */
export class FieldGame {
  readonly players: Footballer[] = Array.from({ length: 22 }, () => ({ x: FIELD.x, z: FIELD.z, heading: 0, speed: 0, down: 0, crouch: 0, cheer: 0 }));
  readonly ball: Ball = { x: FIELD.x, y: 0.2, z: FIELD.z, held: null };
  joy = 0;
  play: Play;
  private clock = 0;
  /** Where each was when they set off back into line: the home side, then the visitors. */
  private readonly left: Spot[];
  private jogFor = 1;

  constructor(private readonly random: () => number) {
    this.play = nextPlay(kickOff(true), random);
    this.left = this.places(this.play.from, lineUp(this.play.from));
    this.update(0);
  }

  update(dt: number): void {
    this.clock += dt;
    const { play } = this, snap = this.jogFor + SET, end = snap + PLAY_FOR, over = end + (play.touchdown ? DANCE : AFTER);
    if (this.clock >= over) {
      const last = this.places(play.from, during(play, PLAY_FOR));
      this.play = nextPlay(play.next, this.random);
      const to = this.places(this.play.from, lineUp(this.play.from));
      last.forEach((spot, i) => { this.left[i] = spot; });
      this.jogFor = Math.max(3.5, ...last.map(([x, z], i) => Math.hypot(to[i][0] - x, to[i][1] - z) / JOG * 1.5));
      this.clock -= over;
      this.update(0);
      return;
    }
    const t = this.clock, { who } = carrier(play), running = t >= snap;
    const now = running ? this.places(play.from, during(play, Math.min(PLAY_FOR, t - snap))) : this.jogging(t);
    const soon = running ? this.places(play.from, during(play, Math.min(PLAY_FOR, t - snap + 0.05))) : this.jogging(t + 0.05);
    const after = Math.max(0, t - end), withBall = this.number(play.from, who), scorers = play.from.home ? 0 : 11;
    this.players.forEach((p, i) => {
      const offence = (i < 11) === play.from.home, dx = (soon[i][0] - now[i][0]) / 0.05, dz = (soon[i][1] - now[i][1]) / 0.05;
      [p.x, p.z] = now[i];
      p.speed = after > 0 || t >= end - 0.05 ? 0 : Math.hypot(dx, dz);
      const ahead = (offence ? play.from.way : -play.from.way) * (Math.PI / 2);
      const lineman = play.from.home === (i < 11) ? i % 11 < 6 : i % 11 < 4;
      // Runners look where they're going; the line, and anyone near still, looks across the ball.
      p.heading = p.speed > 1.2 && !(running && lineman) ? Math.atan2(dx, dz) : ahead;
      p.crouch = lineman && t > this.jogFor - 0.2 && t < end ? 1 : 0;
      // The tackle: whoever has the ball goes down, and the two on them.
      const tackled = !play.touchdown && play.kind !== 'missed pass' && (i === withBall || (!offence && (i % 11 === 4 || i % 11 === 5)));
      p.down = tackled ? ease(Math.min(1, Math.max(0, t - end + 0.25) / 0.35)) : 0;
      p.cheer = play.touchdown && after > 0 && i >= scorers && i < scorers + 11 ? 1 : 0;
    });
    // Up they get, as they set off back.
    if (!running) { const up = 1 - Math.min(1, t / 0.8); if (up > 0) this.fallen.forEach((i) => { this.players[i].down = ease(up); }); }
    else this.fallen = this.players.flatMap((p, i) => (p.down > 0.5 ? [i] : []));
    this.moveBall(running ? t - snap : -1, after);
    const wants = after > 0 && play.from.home ? (play.touchdown ? 1 : play.gain > 9 ? 0.6 : 0) : 0;
    this.joy += (wants - this.joy) * Math.min(1, dt * (wants > this.joy ? 5 : 0.5));
  }

  private fallen: number[] = [];

  private moveBall(t: number, after: number): void {
    const { play, ball } = this, quarterback = this.number(play.from, QUARTERBACK), { who } = carrier(play);
    const hold = (i: number) => { const p = this.players[i]; ball.held = i; ball.x = p.x; ball.z = p.z; ball.y = 1.05 * (1 - p.down) + 0.2; };
    if (t < 0) { ball.held = null; ball.x = FIELD.x + play.from.at * play.from.way; ball.z = FIELD.z; ball.y = 0.12; return; }
    if (play.kind === 'run') { hold(t < HAND_OFF ? quarterback : this.number(play.from, who)); return; }
    if (t < SNAP_TO_THROW) { hold(quarterback); return; }
    const k = (t - SNAP_TO_THROW) / BALL_FLIES, missed = play.kind === 'missed pass';
    if (k >= 1 && !missed) { hold(this.number(play.from, who)); return; }
    // In the air to where the receiver will be (or a stride too far).
    const threw = this.places(play.from, during(play, SNAP_TO_THROW))[quarterback], to = this.places(play.from, during(play, SNAP_TO_THROW + BALL_FLIES))[this.number(play.from, who)];
    const f = Math.min(1, k), past = missed ? 2.2 * play.from.way : 0;
    ball.held = null;
    ball.x = threw[0] + (to[0] + past - threw[0]) * f;
    ball.z = threw[1] + (to[1] - threw[1]) * f;
    ball.y = missed ? Math.max(0.12, 1.9 * (1 - f) + 0.12 + 12 * f * (1 - f)) : 1.9 + (1.25 - 1.9) * f + 12 * f * (1 - f);
    if (missed && after > 0) ball.y = 0.12;
  }

  private jogging(t: number): Spot[] {
    const to = this.places(this.play.from, lineUp(this.play.from)), k = ease(Math.min(1, t / this.jogFor));
    return to.map(([x, z], i) => [this.left[i][0] + (x - this.left[i][0]) * k, this.left[i][1] + (z - this.left[i][1]) * k]);
  }

  /** Which of the 22 the side with the ball's (or, from 11, the defence's) nth player is. */
  private number(d: Drive, n: number): number { return d.home ? n : (n + 11) % 22; }

  /** Spots along and across for a drive, as places on the map: the home side, then the visitors. */
  private places(d: Drive, spots: Spot[]): Spot[] {
    const out: Spot[] = [];
    spots.forEach(([along, across], n) => {
      out[this.number(d, n)] = [FIELD.x + clamp(along, FIELD.goal + END_ZONE - 0.5) * d.way, FIELD.z + clamp(across, FIELD.side) * d.way];
    });
    return out;
  }
}

function clamp(v: number, most: number): number { return Math.max(-most, Math.min(most, v)); }
function ease(k: number): number { return k * k * (3 - 2 * k); }
/** Off quickly, and nearly at full speed at the end. */
function ease2(k: number): number { return k * (0.4 + k * (1.2 - 0.6 * k)); }
