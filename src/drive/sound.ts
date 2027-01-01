/**
 * Drive mode's sounds, all made in the browser (no sound files): a soft,
 * toy-like engine hum that rises with speed (each car has its own: the
 * tractor putt-putts, the hatchback buzzes), a rush of wind at speed, a tyre squeal in a drift, a
 * thud when you bump into something, a crunch, clang or thunk when you knock
 * something over, chimes for pick-ups and drop-offs, ticks when time is
 * nearly up and a "time's up" tune. Sound is on unless you mute it; the
 * choice is kept on this device only.
 */

import type { CarKind } from './cars';
import type { PropKind } from './smashables';

const MUTED_KEY = 'pullman.drive.muted';
/** Overall loudness: kept gentle. */
const MASTER = 0.6;

/** How a car's engine sounds. */
export interface EngineVoice {
  /** pitch when idling (Hz) */
  idle: number;
  /** how far the pitch climbs from idle to top speed (Hz)... */
  climb: number;
  /** ...plus this much within each gear, dropping back at each gear change (Hz) */
  gearRise: number;
  /** where the gears change, as shares of top speed (none: one long climb) */
  shifts: readonly number[];
  /** how much of a brighter, buzzier tone is mixed in (0 to 1) */
  buzz: number;
  /** how bright the engine sounds: how far its filter opens (Hz) */
  bright: number;
  /** a putt-putt in the engine, 0 for a smooth hum up to 1 for a tractor */
  chug: number;
  /** how loud, compared with the taxi */
  loud: number;
}

/** Each car's engine. The taxi sounds like the original car. */
export const ENGINES: Record<CarKind, EngineVoice> = {
  taxi: { idle: 48, climb: 40, gearRise: 22, shifts: [0.45], buzz: 0.35, bright: 700, chug: 0, loud: 1 },
  hatchback: { idle: 62, climb: 55, gearRise: 34, shifts: [0.28, 0.55, 0.8], buzz: 0.6, bright: 1100, chug: 0, loud: 0.9 },
  pickup: { idle: 36, climb: 30, gearRise: 18, shifts: [0.5], buzz: 0.2, bright: 450, chug: 0.3, loud: 1.1 },
  bus: { idle: 32, climb: 24, gearRise: 20, shifts: [0.25, 0.5, 0.75], buzz: 0.25, bright: 420, chug: 0.2, loud: 1.1 },
  tractor: { idle: 30, climb: 16, gearRise: 0, shifts: [], buzz: 0.15, bright: 380, chug: 0.75, loud: 1.15 },
};

export interface EngineNote {
  /** Hz */
  pitch: number;
  /** 0 to 1 */
  volume: number;
  /** putt-putts per second */
  chugRate: number;
}

/** Which gear a car is in at a speed (m/s): 1 up to its number of gears, and how far up that gear it's revved (0 to 1). */
export interface Gear {
  gear: number;
  revs: number;
}

/**
 * The gear the engine sound is in at a speed (m/s), for a car that tops out at `topSpeed`, and
 * how far through it: the rev counter climbs within each gear and drops back at each change,
 * just as the engine's note does. Reversing counts as first gear.
 */
export function gearAt(speed: number, voice: EngineVoice, topSpeed: number): Gear {
  const pace = Math.min(1, Math.abs(speed) / topSpeed);
  const edges = [0, ...voice.shifts, 1];
  const top = Math.max(1, edges.findIndex((edge) => edge >= pace));
  const lo = edges[top - 1], hi = edges[top];
  return { gear: top, revs: hi > lo ? (pace - lo) / (hi - lo) : 0 };
}

/**
 * The engine's note at a speed (m/s), with the pedal down or not, for a car
 * that tops out at `topSpeed`: it revs through its gears as it gets up to
 * its own top speed, so the slow tractor still sounds flat out at 25 mph.
 */
export function engineNote(speed: number, pedal: number, voice: EngineVoice = ENGINES.taxi, topSpeed = 24.5): EngineNote {
  const pace = Math.min(1, Math.abs(speed) / topSpeed);
  // Up through the gears, like a toy car: the pitch climbs, dips a little at each change, climbs again.
  const { revs } = gearAt(speed, voice, topSpeed);
  const pitch = voice.idle + pace * voice.climb + revs * voice.gearRise + (pedal > 0 ? 6 : 0);
  const volume = Math.min(1, (0.35 + pace * 0.35 + (pedal !== 0 ? 0.15 : 0)) * voice.loud);
  return { pitch, volume, chugRate: pitch / 4 };
}

/** Wind rushing past (0 to 1) at a speed (m/s): it only really starts at speed, whatever the car. */
export function windLoudness(speed: number): number {
  const pace = Math.min(1, Math.abs(speed) / WIND_FULL);
  return pace * pace;
}

/** The wind is loudest at this speed (m/s, about 60 mph). */
const WIND_FULL = 27;
/** How loud the wind is at its loudest: a soft rush under the engine, not a roar. */
const WIND_VOLUME = 0.17;

/** How far off a low-flying plane can be heard (m), and how loud it is right overhead. */
const PLANE_HEARD = 750, PLANE_VOLUME = 0.3;

/**
 * A crop duster's drone from `away` metres off, coming closer at `closing` m/s (less than 0 going
 * away): louder the nearer it is, and higher as it comes than as it goes.
 */
export function planeNote(away: number, closing: number): { pitch: number; volume: number } {
  const near = Math.max(0, 1 - away / PLANE_HEARD);
  return { pitch: 92 * 340 / (340 - Math.max(-60, Math.min(60, closing))), volume: near ** 2.2 };
}

export class DriveSound {
  muted = readMuted();
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineLow: OscillatorNode | null = null;
  private engineHigh: OscillatorNode | null = null;
  private engineTone: BiquadFilterNode | null = null;
  private engineBuzz: GainNode | null = null;
  /** The putt-putt: the engine's loudness wobbles with this, faster as it revs. */
  private chugGain: GainNode | null = null;
  private chugDepth: GainNode | null = null;
  private chugBeat: OscillatorNode | null = null;
  private windGain: GainNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  /** Tyres hissing through water on a wet road. */
  private hissGain: GainNode | null = null;
  private hissSource: AudioBufferSourceNode | null = null;
  /** Metal grinding while the car scrapes along a wall. */
  private scrapeGain: GainNode | null = null;
  private scrapeSource: AudioBufferSourceNode | null = null;
  /** The crop duster's drone, made when one first comes within earshot. */
  private plane: { low: OscillatorNode; high: OscillatorNode; tone: BiquadFilterNode; gain: GainNode } | null = null;
  private voice: EngineVoice = ENGINES.taxi;
  private topSpeed = 24.5;
  private noise: AudioBuffer | null = null;
  /** When the last thud played, so pushing against a wall doesn't rattle every frame. */
  private lastBump = -Infinity;
  /** The tyres' squeal in a drift: crackle through a narrow filter, louder the more the car slides. */
  private screechGain: GainNode | null = null;
  private screechTone: BiquadFilterNode | null = null;
  private screechSource: AudioBufferSourceNode | null = null;
  /** When the last crunch played, so a row of fence panels clatters rather than roars. */
  private lastSmash = -Infinity;
  /** When metal last crumpled, so one crash doesn't crunch twice. */
  private lastCrumple = -Infinity;

  /** Starts the engine (quietly, if the browser hasn't allowed sound yet: `wake` lets it in). */
  start(): void {
    const ctx = this.context();
    if (!ctx) return;
    this.wake();
    if (this.engineGain) return;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineTone = ctx.createBiquadFilter();
    this.engineTone.type = 'lowpass';
    this.engineTone.frequency.value = 500;
    this.engineTone.Q.value = 3;
    this.engineLow = ctx.createOscillator();
    this.engineLow.type = 'sawtooth';
    this.engineHigh = ctx.createOscillator();
    this.engineHigh.type = 'square';
    this.engineBuzz = ctx.createGain();
    this.engineBuzz.gain.value = this.voice.buzz;
    this.chugGain = ctx.createGain();
    this.chugDepth = ctx.createGain();
    this.chugBeat = ctx.createOscillator();
    this.chugBeat.type = 'square';
    this.chugBeat.connect(this.chugDepth).connect(this.chugGain.gain);
    this.engineLow.connect(this.engineTone);
    this.engineHigh.connect(this.engineBuzz).connect(this.engineTone);
    this.engineTone.connect(this.chugGain).connect(this.engineGain).connect(this.master!);
    this.engineLow.start();
    this.engineHigh.start();
    this.chugBeat.start();
    this.windSource = ctx.createBufferSource();
    this.windSource.buffer = this.noiseBuffer(ctx);
    this.windSource.loop = true;
    const windTone = ctx.createBiquadFilter();
    windTone.type = 'lowpass';
    windTone.frequency.value = 700;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    this.windSource.connect(windTone).connect(this.windGain).connect(this.master!);
    this.windSource.start();
    this.hissSource = ctx.createBufferSource();
    this.hissSource.buffer = this.noiseBuffer(ctx);
    this.hissSource.loop = true;
    const hissTone = ctx.createBiquadFilter();
    hissTone.type = 'bandpass';
    hissTone.frequency.value = 2600;
    hissTone.Q.value = 0.6;
    this.hissGain = ctx.createGain();
    this.hissGain.gain.value = 0;
    this.hissSource.connect(hissTone).connect(this.hissGain).connect(this.master!);
    this.hissSource.start();
    // Grinding: a rough low grind and a thin metallic squeal together.
    this.scrapeSource = ctx.createBufferSource();
    this.scrapeSource.buffer = this.noiseBuffer(ctx);
    this.scrapeSource.loop = true;
    this.scrapeGain = ctx.createGain();
    this.scrapeGain.gain.value = 0;
    for (const [hz, q, loud] of [[900, 1.2, 1], [3300, 7, 0.6]]) {
      const tone = ctx.createBiquadFilter();
      tone.type = 'bandpass';
      tone.frequency.value = hz;
      tone.Q.value = q;
      const mix = ctx.createGain();
      mix.gain.value = loud;
      this.scrapeSource.connect(tone).connect(mix).connect(this.scrapeGain);
    }
    this.scrapeGain.connect(this.master!);
    this.scrapeSource.start();
    this.screechSource = ctx.createBufferSource();
    this.screechSource.buffer = this.noiseBuffer(ctx);
    this.screechSource.loop = true;
    this.screechTone = ctx.createBiquadFilter();
    this.screechTone.type = 'bandpass';
    this.screechTone.frequency.value = 1800;
    this.screechTone.Q.value = 8;
    this.screechGain = ctx.createGain();
    this.screechGain.gain.value = 0;
    this.screechSource.connect(this.screechTone).connect(this.screechGain).connect(this.master!);
    this.screechSource.start();
  }

  /** Fades the engine out and lets the browser rest its audio. */
  stop(): void {
    const ctx = this.ctx;
    if (!ctx || !this.engineGain) return;
    const { engineGain, engineLow, engineHigh } = this;
    engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    engineLow!.stop(ctx.currentTime + 0.5);
    engineHigh!.stop(ctx.currentTime + 0.5);
    this.chugBeat?.stop(ctx.currentTime + 0.5);
    this.windSource?.stop(ctx.currentTime + 0.5);
    this.windGain?.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    this.hissSource?.stop(ctx.currentTime + 0.5);
    this.hissGain?.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    this.hissSource = this.hissGain = null;
    this.scrapeSource?.stop(ctx.currentTime + 0.5);
    this.scrapeGain?.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    this.scrapeSource = this.scrapeGain = null;
    this.screechSource?.stop(ctx.currentTime + 0.5);
    this.hearPlane(null);
    this.engineGain = this.engineLow = this.engineHigh = this.engineTone = null;
    this.engineBuzz = this.chugGain = this.chugDepth = this.chugBeat = this.windGain = this.windSource = null;
    this.screechGain = this.screechTone = this.screechSource = null;
    setTimeout(() => { if (!this.engineGain) void ctx.suspend(); }, 600);
  }

  /** Browsers only play sound after a key press or tap: call this on each one. */
  wake(): void {
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    writeMuted(muted);
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(muted ? 0 : MASTER, this.ctx.currentTime, 0.03);
  }

  /** Switches to a car's engine sound (it can change while driving). */
  useCar(kind: CarKind, topSpeed: number): void {
    this.voice = ENGINES[kind];
    this.topSpeed = topSpeed;
    if (this.ctx && this.engineBuzz) this.engineBuzz.gain.setTargetAtTime(this.voice.buzz, this.ctx.currentTime, 0.05);
  }

  /** Every frame: the engine follows the car's speed and the pedal, and the wind rises with speed. */
  engine(speed: number, pedal: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.engineGain) return;
    const { pitch, volume, chugRate } = engineNote(speed, pedal, this.voice, this.topSpeed);
    const { chug, bright } = this.voice;
    const t = ctx.currentTime;
    this.engineLow!.frequency.setTargetAtTime(pitch, t, 0.05);
    this.engineHigh!.frequency.setTargetAtTime(pitch * 2.01, t, 0.05);
    this.engineTone!.frequency.setTargetAtTime(300 + volume * bright, t, 0.05);
    this.engineGain.gain.setTargetAtTime(volume * 0.22, t, 0.05);
    // The putt-putt: loudness swings between full and (1 - chug), faster as the engine revs.
    this.chugGain!.gain.setTargetAtTime(1 - chug / 2, t, 0.05);
    this.chugDepth!.gain.setTargetAtTime(chug / 2, t, 0.05);
    this.chugBeat!.frequency.setTargetAtTime(chugRate, t, 0.05);
    this.windGain!.gain.setTargetAtTime(windLoudness(speed) * WIND_VOLUME, t, 0.1);
  }

  /** Turns the engine off (the next `engine` starts it again). */
  engineOff(): void {
    const t = this.ctx?.currentTime ?? 0;
    this.engineGain?.gain.setTargetAtTime(0, t, 0.15);
    this.windGain?.gain.setTargetAtTime(0, t, 0.1);
    this.hiss(0);
    this.screech(0);
    this.scrape(0);
  }

  /** Every frame: a plane flying near, by `planeNote`, or null for none. */
  hearPlane(note: { pitch: number; volume: number } | null): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = ctx.currentTime;
    if (!note || note.volume < 0.002 || !this.engineGain) {
      if (!this.plane) return;
      const { low, high, gain } = this.plane;
      gain.gain.setTargetAtTime(0, t, 0.1);
      low.stop(t + 0.6);
      high.stop(t + 0.6);
      this.plane = null;
      return;
    }
    if (!this.plane) {
      // Two rough notes a hair apart, so they beat together as a propeller does.
      const low = ctx.createOscillator(), high = ctx.createOscillator(), tone = ctx.createBiquadFilter(), gain = ctx.createGain();
      low.type = high.type = 'sawtooth';
      tone.type = 'lowpass';
      gain.gain.value = 0;
      low.connect(tone);
      high.connect(tone).connect(gain).connect(this.master);
      low.start();
      high.start();
      this.plane = { low, high, tone, gain };
    }
    const { low, high, tone, gain } = this.plane;
    low.frequency.setTargetAtTime(note.pitch, t, 0.08);
    high.frequency.setTargetAtTime(note.pitch * 1.06, t, 0.08);
    // Far off you hear only the low hum.
    tone.frequency.setTargetAtTime(220 + note.volume * 900, t, 0.1);
    gain.gain.setTargetAtTime(note.volume * PLANE_VOLUME, t, 0.1);
  }

  /** A car door: a soft clunk. */
  door(): void {
    this.bump(0.25);
  }

  /** Every frame: tyres hissing through water, louder for a wetter road and a faster car (`amount` 0 to 1). */
  hiss(amount: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.hissGain) return;
    this.hissGain.gain.setTargetAtTime(amount * 0.14, ctx.currentTime, 0.1);
  }

  /** Every frame: metal grinding while the car scrapes along a wall, louder the faster it goes (`amount` 0 to 1). */
  scrape(amount: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.scrapeGain) return;
    // Quick to start, a little slower to stop, so a bumpy scrape doesn't stutter.
    this.scrapeGain.gain.setTargetAtTime(amount > 0 ? 0.12 + amount * 0.3 : 0, ctx.currentTime, amount > 0 ? 0.02 : 0.08);
  }

  /** Every frame: the tyres squeal while the car drifts or brakes hard (`amount` 0 for none, up to 1 for a big slide). */
  screech(amount: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.screechGain) return;
    const t = ctx.currentTime;
    this.screechGain.gain.setTargetAtTime(amount * 0.7, t, 0.06);
    this.screechTone!.frequency.setTargetAtTime(1600 + amount * 700, t, 0.06);
  }

  /**
   * A car horn: two buzzy notes together, held, a quick toot or a long cross
   * blast. `pitch` is 1 for a car, lower for a bus; `loudness` 0 to 1 (further away is quieter).
   */
  honk(pitch: number, loudness: number, long: boolean): void {
    const ctx = this.ctx;
    if (!ctx || loudness < 0.03) return;
    const t = ctx.currentTime;
    const length = long ? 0.85 : 0.28;
    const mellow = ctx.createBiquadFilter();
    mellow.type = 'lowpass';
    mellow.frequency.value = 1700 * pitch;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.16 * loudness, t + 0.015);
    gain.gain.setValueAtTime(0.16 * loudness, t + length);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length + 0.06);
    mellow.connect(gain).connect(this.master!);
    for (const hz of [405, 510]) {
      const note = ctx.createOscillator();
      note.type = 'square';
      note.frequency.value = hz * pitch;
      note.connect(mellow);
      note.start(t);
      note.stop(t + length + 0.1);
    }
  }

  /** An exhaust backfire, `delay` seconds from now: a sharp crack over a low thump. */
  backfire(loudness = 1, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer(ctx);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1300;
    band.Q.value = 0.8;
    crack.connect(band);
    this.envelope(crack, t, 0.07, 0.6 * loudness, band);
    const thump = ctx.createOscillator();
    thump.frequency.setValueAtTime(150, t);
    thump.frequency.exponentialRampToValueAtTime(50, t + 0.1);
    this.envelope(thump, t, 0.13, 0.5 * loudness);
  }

  /** The turn signal's relay: a soft tick as it lights (`on`) and a lower tock as it goes out. */
  signalTick(on: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const click = ctx.createOscillator();
    click.type = 'triangle';
    click.frequency.setValueAtTime(on ? 1900 : 1500, t);
    click.frequency.exponentialRampToValueAtTime(on ? 900 : 700, t + 0.025);
    this.envelope(click, t, 0.035, 0.07);
  }

  /** A soft thud, louder for a harder bump (`strength` 0 to 1). */
  bump(strength: number): void {
    const ctx = this.ctx;
    if (!ctx || strength < 0.05) return;
    const t = ctx.currentTime;
    if (t - this.lastBump < 0.25) return;
    this.lastBump = t;
    const thud = ctx.createOscillator();
    thud.frequency.setValueAtTime(110, t);
    thud.frequency.exponentialRampToValueAtTime(45, t + 0.18);
    this.envelope(thud, t, 0.25, 0.7 * strength);
    const rattle = ctx.createBufferSource();
    rattle.buffer = this.noiseBuffer(ctx);
    const muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 900;
    rattle.connect(muffle);
    this.envelope(rattle, t, 0.15, 0.35 * strength, muffle);
  }

  /**
   * Knocking something over: a woody crack, a rustle and a thump for a tree;
   * a clatter for a fence; a clang for a mailbox or street sign; a hollow
   * thunk for a wheelie bin; a light plastic pop for a cone.
   */
  smash(kind: 'tree' | 'snowman' | 'leaves' | PropKind): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    if (t - this.lastSmash < 0.07) return;
    this.lastSmash = t;
    if (kind === 'mailbox' || kind === 'sign' || kind === 'litterBin') this.clang(ctx, t, kind === 'sign' ? 0.8 : kind === 'litterBin' ? 0.6 : 1);
    else if (kind === 'bin') this.thunk(ctx, t);
    else if (kind === 'cone') this.pop(ctx, t);
    else if (kind === 'snowman') this.poof(ctx, t);
    else if (kind === 'leaves') this.rustle(ctx, t);
    else this.crunch(ctx, t, kind === 'tree');
  }

  /** Wood breaking: a crack and a knock, then for a tree, leaves rustling and a thump as it lands. */
  private crunch(ctx: AudioContext, t: number, tree: boolean): void {
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer(ctx);
    const snap = ctx.createBiquadFilter();
    snap.type = 'bandpass';
    snap.frequency.value = tree ? 1100 : 2400;
    snap.Q.value = 1.2;
    crack.connect(snap);
    this.envelope(crack, t, tree ? 0.18 : 0.1, tree ? 0.45 : 0.4, snap);
    const knock = ctx.createOscillator();
    knock.type = 'triangle';
    knock.frequency.setValueAtTime(tree ? 170 : 420, t);
    knock.frequency.exponentialRampToValueAtTime(tree ? 60 : 210, t + (tree ? 0.25 : 0.08));
    this.envelope(knock, t, tree ? 0.25 : 0.1, tree ? 0.3 : 0.2);
    if (!tree) return;
    // Leaves rustling as it goes over, then a soft thump as it lands.
    const rustle = ctx.createBufferSource();
    rustle.buffer = this.noiseBuffer(ctx);
    rustle.loop = true;
    const leaves = ctx.createBiquadFilter();
    leaves.type = 'highpass';
    leaves.frequency.value = 2500;
    rustle.connect(leaves);
    this.envelope(rustle, t + 0.05, 0.6, 0.12, leaves);
    const thump = ctx.createOscillator();
    thump.frequency.setValueAtTime(80, t + 0.55);
    thump.frequency.exponentialRampToValueAtTime(40, t + 0.8);
    this.envelope(thump, t + 0.55, 0.25, 0.4);
  }

  /** The car's body bending in a hard knock: a low crunch and a dull ring, louder for a harder knock (`strength` 0 to 1). */
  crumple(strength: number): void {
    const ctx = this.ctx;
    if (!ctx || strength <= 0) return;
    const t = ctx.currentTime;
    if (t - this.lastCrumple < 0.2) return;
    this.lastCrumple = t;
    this.noiseBurst(ctx, t, 'bandpass', 650, 0.25, 0.3 + 0.35 * strength);
    const ring = ctx.createOscillator();
    ring.type = 'square';
    ring.frequency.setValueAtTime(200, t);
    ring.frequency.exponentialRampToValueAtTime(115, t + 0.3);
    const dull = ctx.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = 900;
    ring.connect(dull);
    this.envelope(ring, t, 0.32, 0.08 + 0.1 * strength, dull);
  }

  /** A window cracking: a sharp snap, then a few glassy tinkles. */
  glass(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    this.noiseBurst(ctx, t, 'highpass', 3500, 0.07, 0.3);
    [[0.04, 3100], [0.1, 4300], [0.17, 3650], [0.26, 4900]].forEach(([delay, hz]) => {
      const tinkle = ctx.createOscillator();
      tinkle.frequency.value = hz;
      this.envelope(tinkle, t + delay, 0.14, 0.06);
    });
  }

  /** Metal: a ringing clang, lower for a bigger thing (`pitch` below 1). */
  private clang(ctx: AudioContext, t: number, pitch: number): void {
    [[620, 0.45, 0.2], [1480, 0.3, 0.12], [2310, 0.2, 0.07]].forEach(([hz, length, loudness]) => {
      const ring = ctx.createOscillator();
      ring.frequency.value = hz * pitch;
      this.envelope(ring, t, length, loudness);
    });
    this.noiseBurst(ctx, t, 'bandpass', 3000, 0.04, 0.25);
  }

  /** Hollow plastic: a low thunk. */
  private thunk(ctx: AudioContext, t: number): void {
    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(150, t);
    body.frequency.exponentialRampToValueAtTime(85, t + 0.15);
    this.envelope(body, t, 0.2, 0.35);
    this.noiseBurst(ctx, t, 'bandpass', 450, 0.15, 0.3);
  }

  /** Packed snow bursting: a soft, low whump with a hiss of powder. */
  private poof(ctx: AudioContext, t: number): void {
    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(120, t);
    body.frequency.exponentialRampToValueAtTime(60, t + 0.18);
    this.envelope(body, t, 0.2, 0.3);
    this.noiseBurst(ctx, t, 'lowpass', 900, 0.3, 0.35);
    this.noiseBurst(ctx, t + 0.03, 'highpass', 3000, 0.25, 0.06);
  }

  /** Dry leaves: a soft swish and a crackle. */
  private rustle(ctx: AudioContext, t: number): void {
    this.noiseBurst(ctx, t, 'bandpass', 2600, 0.45, 0.28);
    for (let i = 0; i < 4; i++) this.noiseBurst(ctx, t + 0.04 + i * 0.07, 'highpass', 4200, 0.05, 0.09);
  }

  /** Light plastic: a quick pop. */
  private pop(ctx: AudioContext, t: number): void {
    const knock = ctx.createOscillator();
    knock.type = 'triangle';
    knock.frequency.setValueAtTime(750, t);
    knock.frequency.exponentialRampToValueAtTime(420, t + 0.07);
    this.envelope(knock, t, 0.07, 0.14);
    this.noiseBurst(ctx, t, 'highpass', 1500, 0.06, 0.15);
  }

  /** A short burst of filtered crackle. */
  private noiseBurst(ctx: AudioContext, t: number, type: BiquadFilterType, hz: number, length: number, loudness: number): void {
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = hz;
    source.connect(filter);
    this.envelope(source, t, length, loudness, filter);
  }

  /** The tower clock strikes the hour: four slow notes, ringing on. */
  bells(): void {
    [659, 523, 587, 392].forEach((pitch, i) => {
      // A bell's own overtones, dying away one after another.
      for (const [times, loud, length] of [[1, 0.2, 2.4], [2.4, 0.07, 1.4], [0.5, 0.12, 2.8], [4.1, 0.03, 0.6]]) this.notes([pitch * times], 0, i * 0.55, loud, length);
    });
  }

  /** A tin of cheese hits the road: a dull clank and two smaller ones as it bounces. */
  clatter(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    for (const [after, loud] of [[0, 1], [0.13, 0.5], [0.22, 0.25]]) {
      this.noiseBurst(ctx, ctx.currentTime + after, 'bandpass', 1500, 0.05, 0.16 * loud);
      this.notes([620 + after * 700, 930], 0, after, 0.09, 0.07 * loud);
    }
  }

  /** Two rising notes: someone got in. */
  pickUp(): void {
    this.notes([659, 880], 0.09);
  }

  /** A quick chirp for a daring move, higher with each in a row. */
  daring(chain: number): void {
    const up = 2 ** (Math.min(chain - 1, 7) * 2 / 12);
    this.notes([784 * up, 1175 * up], 0.06, 0, 0.16, 0.5);
  }

  /** A happy run of notes and a "ding": paid. */
  dropOff(): void {
    this.notes([523, 659, 784, 1047], 0.08);
    this.notes([2093], 0, 0.34, 0.2);
  }

  /** A quiet tick, for each of the last few seconds. */
  tick(): void {
    this.notes([1400], 0, 0, 0.12, 0.05);
  }

  /** Three falling notes: the clock ran out. */
  timeUp(): void {
    this.notes([523, 392, 262], 0.16, 0, 0.3, 0.45);
  }

  /** A rising fanfare: time's up, but it was your best round yet. */
  newBest(): void {
    this.notes([523, 659, 784], 0.11, 0, 0.3, 0.3);
    this.notes([1047, 1319], 0.12, 0.36, 0.28, 0.6);
  }

  /**
   * A quick, quiet mumble of made-up syllables for a speech bubble: `words`
   * blips, wobbling around a voice `pitch` (1 is middling, higher is higher).
   * Nobody actually talks; it just sounds chatty.
   */
  babble(words: number, pitch = 1, loudness = 0.09): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const syllables = Math.max(2, Math.min(8, words));
    for (let i = 0; i < syllables; i++) {
      const t = ctx.currentTime + i * 0.075 + Math.random() * 0.015;
      const blip = ctx.createOscillator();
      blip.type = 'square';
      const f = 210 * pitch * (0.85 + Math.random() * 0.35);
      blip.frequency.setValueAtTime(f, t);
      blip.frequency.linearRampToValueAtTime(f * (Math.random() < 0.5 ? 0.9 : 1.12), t + 0.06);
      // Softened through a low "mouth" filter, so it murmurs rather than buzzes.
      const mouth = ctx.createBiquadFilter();
      mouth.type = 'lowpass';
      mouth.frequency.value = 1400 * pitch;
      blip.connect(mouth);
      this.envelope(blip, t, 0.07, loudness, mouth);
    }
  }

  /** Bell-like notes (Hz), `gap` seconds apart, starting `delay` seconds from now. */
  private notes(pitches: number[], gap: number, delay = 0, loudness = 0.3, length = 0.35): void {
    const ctx = this.ctx;
    if (!ctx) return;
    pitches.forEach((pitch, i) => {
      const t = ctx.currentTime + delay + i * gap;
      const note = ctx.createOscillator();
      note.type = 'triangle';
      note.frequency.value = pitch;
      this.envelope(note, t, length, loudness);
    });
  }

  /** Plays a sound starting at `t`: a quick rise, then a fade over `length` seconds. */
  private envelope(source: AudioScheduledSourceNode, t: number, length: number, loudness: number, through?: AudioNode): void {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(loudness, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    (through ?? source).connect(gain).connect(this.master!);
    source.start(t);
    source.stop(t + length + 0.05);
  }

  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noise) return this.noise;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // A fixed pattern of crackle is fine for a thud; no need for true randomness.
    let seed = 1;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 2147483647) * 2 - 1;
    }
    return (this.noise = buffer);
  }

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof AudioContext === 'undefined') return null;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : MASTER;
    this.master.connect(this.ctx.destination);
    return this.ctx;
  }
}

function readMuted(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeMuted(muted: boolean): void {
  try {
    if (muted) localStorage.setItem(MUTED_KEY, '1');
    else localStorage.removeItem(MUTED_KEY);
  } catch {
    // The browser won't keep it: fine, it lasts until the page closes.
  }
}
