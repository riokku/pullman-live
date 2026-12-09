/**
 * Drive mode's sounds, all made in the browser (no sound files): a soft,
 * toy-like engine hum that rises with speed, a tyre squeal in a drift, a
 * thud when you bump into something, a crunch, clang or thunk when you knock
 * something over, chimes for pick-ups and drop-offs, ticks when time is
 * nearly up and a "time's up" tune. Sound is on unless you mute it; the
 * choice is kept on this device only.
 */

import type { PropKind } from './smashables';

const MUTED_KEY = 'pullman.drive.muted';
/** Overall loudness: kept gentle. */
const MASTER = 0.6;

/** The engine's pitch (Hz) and loudness (0 to 1) at a speed (m/s), with the pedal down or not. */
export function engineNote(speed: number, pedal: number): { pitch: number; volume: number } {
  const pace = Math.min(1, Math.abs(speed) / 24.5);
  // Up through a "gear" or two, like a toy car: the pitch climbs, dips a little, climbs again.
  const gear = pace < 0.45 ? pace / 0.45 : (pace - 0.45) / 0.55;
  const pitch = 48 + pace * 40 + gear * 22 + (pedal > 0 ? 6 : 0);
  const volume = 0.35 + pace * 0.35 + (pedal !== 0 ? 0.15 : 0);
  return { pitch, volume };
}

export class DriveSound {
  muted = readMuted();
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineLow: OscillatorNode | null = null;
  private engineHigh: OscillatorNode | null = null;
  private engineTone: BiquadFilterNode | null = null;
  private noise: AudioBuffer | null = null;
  /** When the last thud played, so pushing against a wall doesn't rattle every frame. */
  private lastBump = -Infinity;
  /** The tyres' squeal in a drift: crackle through a narrow filter, louder the more the car slides. */
  private screechGain: GainNode | null = null;
  private screechTone: BiquadFilterNode | null = null;
  private screechSource: AudioBufferSourceNode | null = null;
  /** When the last crunch played, so a row of fence panels clatters rather than roars. */
  private lastSmash = -Infinity;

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
    const highMix = ctx.createGain();
    highMix.gain.value = 0.35;
    this.engineLow.connect(this.engineTone);
    this.engineHigh.connect(highMix).connect(this.engineTone);
    this.engineTone.connect(this.engineGain).connect(this.master!);
    this.engineLow.start();
    this.engineHigh.start();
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
    this.screechSource?.stop(ctx.currentTime + 0.5);
    this.engineGain = this.engineLow = this.engineHigh = this.engineTone = null;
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

  /** Every frame: the engine follows the car's speed and the pedal. */
  engine(speed: number, pedal: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.engineGain) return;
    const { pitch, volume } = engineNote(speed, pedal);
    const t = ctx.currentTime;
    this.engineLow!.frequency.setTargetAtTime(pitch, t, 0.05);
    this.engineHigh!.frequency.setTargetAtTime(pitch * 2.01, t, 0.05);
    this.engineTone!.frequency.setTargetAtTime(300 + volume * 700, t, 0.05);
    this.engineGain.gain.setTargetAtTime(volume * 0.22, t, 0.05);
  }

  /** Every frame: the tyres squeal while the car drifts (`amount` 0 for none, up to 1 for a big slide). */
  screech(amount: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.screechGain) return;
    const t = ctx.currentTime;
    this.screechGain.gain.setTargetAtTime(amount * 0.7, t, 0.06);
    this.screechTone!.frequency.setTargetAtTime(1600 + amount * 700, t, 0.06);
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
  smash(kind: 'tree' | PropKind): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    if (t - this.lastSmash < 0.07) return;
    this.lastSmash = t;
    if (kind === 'mailbox' || kind === 'sign') this.clang(ctx, t, kind === 'sign' ? 0.8 : 1);
    else if (kind === 'bin') this.thunk(ctx, t);
    else if (kind === 'cone') this.pop(ctx, t);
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

  /** Two rising notes: someone got in. */
  pickUp(): void {
    this.notes([659, 880], 0.09);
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
