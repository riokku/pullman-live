/** The fight's sounds, all made in the browser: swishes, bonks, bursts of lentils and little tunes. */
const MUTED_KEY = 'pullman.fight.muted';
const LOUD = 0.5;
/** A bright major scale, climbed by each burst in a chain. */
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];

export class FightSound {
  muted = remembered();
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private hiss: AudioBuffer | null = null;

  /** Browsers only allow sound after a press: call this on each one. */
  wake(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) {
      const ctx = this.ctx = new AudioContext(), squeeze = ctx.createDynamicsCompressor();
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : LOUD;
      this.master.connect(squeeze).connect(ctx.destination);
      this.hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this.hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggle(): void {
    this.muted = !this.muted;
    try { localStorage.setItem(MUTED_KEY, this.muted ? '1' : '0'); } catch { /* private browsing: just for this visit */ }
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : LOUD, this.ctx.currentTime, 0.03);
  }

  rest(): void { void this.ctx?.suspend(); }

  swish(big: boolean): void { this.noise(big ? 0.34 : 0.16, 500, big ? 2600 : 2100, big ? 0.3 : 0.2, 1.4); }
  /** Winding up: a creak that climbs, then a bright ting when it's full. */
  charge(): void { this.tone('triangle', 110, 330, 0.7, 0.13); this.noise(0.7, 300, 1500, 0.07, 3); }
  charged(): void { this.tone('sine', 1320, null, 0.35, 0.2); this.tone('sine', 1980, null, 0.45, 0.13, 0.05); }
  power(spins: boolean): void {
    this.tone('triangle', 330, 90, 0.35, 0.35);
    for (let i = 0; i < (spins ? 4 : 1); i++) this.noise(spins ? 0.22 : 0.42, 400, 3000 - i * 300, 0.34, 1.3, i * 0.15);
  }
  dash(): void { this.noise(0.24, 2600, 500, 0.24, 1); this.tone('sine', 420, 980, 0.16, 0.09); }
  jump(): void { this.tone('sine', 260, 640, 0.17, 0.2); this.noise(0.12, 700, 1900, 0.1, 1.2); }
  touchdown(): void { this.tone('sine', 150, 70, 0.09, 0.2); this.noise(0.06, 700, 300, 0.14, 0.8); }
  bonk(heavy: boolean): void {
    this.tone('triangle', heavy ? 250 : 340, heavy ? 70 : 150, heavy ? 0.24 : 0.13, heavy ? 0.7 : 0.42);
    // The copper ring of the ladle.
    this.tone('sine', heavy ? 1240 : 1480, heavy ? 1190 : 1440, heavy ? 0.4 : 0.2, 0.1);
    this.noise(0.05, 2500, 900, heavy ? 0.45 : 0.25, 0.8);
  }
  /** A pop, a spill of lentils, and a note that climbs with the chain. */
  burst(chain: number): void {
    this.tone('sine', 190, 620, 0.09, 0.34);
    for (let i = 0; i < 9; i++) this.noise(0.018, 3600 + Math.random() * 2600, 3000, 0.13, 5, 0.05 + i * 0.026 + Math.random() * 0.03);
    if (chain > 1) this.tone('triangle', SCALE[Math.min(chain - 2, SCALE.length - 1)], null, 0.3, 0.26, 0.03);
  }
  /** The lid: away with a whirr, a ding that climbs with each one it hits, and a clap as it's caught. */
  throwLid(): void { this.noise(0.3, 900, 2600, 0.26, 3); this.tone('sine', 620, 1100, 0.22, 0.1); }
  ding(count: number): void { const hz = SCALE[Math.min(count, SCALE.length - 1)] * 2; this.tone('sine', hz, null, 0.5, 0.2); this.tone('sine', hz * 2.76, null, 0.22, 0.07); this.noise(0.03, 5200, 3000, 0.2, 1); }
  caught(): void { this.tone('sine', 900, 860, 0.14, 0.16); this.noise(0.04, 1800, 900, 0.25, 1); }
  /** The soup: a slosh, a splat, and feet going out from under someone. */
  slosh(): void { this.noise(0.2, 400, 1100, 0.32, 1.6); }
  splat(): void { this.noise(0.22, 900, 180, 0.6, 0.8); this.tone('sine', 240, 80, 0.2, 0.4); for (let i = 0; i < 4; i++) this.tone('sine', 300 + Math.random() * 300, 700 + Math.random() * 300, 0.05, 0.09, 0.1 + i * 0.05); }
  skid(): void { this.tone('sine', 1150, 520, 0.42, 0.13); }
  windup(): void { this.tone('sawtooth', 90, 330, 0.8, 0.055); this.tone('sine', 170, 520, 0.8, 0.09); }
  roll(): void { this.noise(0.6, 260, 420, 0.3, 1.2); }
  /** Snap: a pop, a splat on a wall, a bat's crack; Drift: a whistle down and a thump. */
  spit(): void { this.tone('sine', 300, 900, 0.07, 0.3); this.noise(0.04, 1400, 2600, 0.16, 1.5); }
  peaSplat(): void { this.noise(0.08, 1300, 400, 0.25, 1); this.tone('sine', 420, 180, 0.07, 0.12); }
  batted(): void { this.tone('triangle', 880, 700, 0.12, 0.42); this.tone('sine', 1760, null, 0.3, 0.14); this.noise(0.04, 3200, 1500, 0.4, 1); }
  dive(): void { this.tone('sine', 1500, 420, 0.34, 0.16); }
  bump(): void { this.tone('sine', 170, 60, 0.18, 0.5); this.tone('triangle', 300, 520, 0.3, 0.12, 0.05); }
  /** The Farmer: a slam that rumbles, the whirlwind's howl and its burst, and a shoulder. */
  slam(): void { this.tone('sine', 120, 34, 0.6, 0.9); this.noise(0.6, 320, 90, 0.8, 0.7); this.noise(0.05, 2200, 700, 0.4, 0.8); }
  whirl(): void { this.noise(2.2, 380, 1150, 0.3, 2.4); this.noise(2.2, 900, 2400, 0.12, 3); }
  whirlBurst(): void { this.tone('sine', 220, 60, 0.35, 0.6); this.noise(0.4, 1800, 400, 0.6, 0.7); }
  /** The spells: things rattling up out of a drawer over a rising chord, each leaving with a ring; and a rumble with a whole field rustling after it. Then a chime when it's ready again. */
  kitchen(): void {
    [523, 659, 784, 988].forEach((hz, i) => { this.tone('sine', hz, null, 0.9, 0.13, i * 0.09); this.tone('triangle', hz * 2, null, 0.5, 0.05, i * 0.09 + 0.04); });
    for (let i = 0; i < 7; i++) { const at = 0.05 + i * 0.07; this.tone('sine', 2100 + 420 * (i % 3), null, 0.16, 0.06, at); this.noise(0.025, 5200, 3400, 0.12, 2, at); }
    this.noise(0.6, 500, 2600, 0.12, 1.6);
  }
  serve(which: number): void { this.noise(0.3, 1100, 3600, 0.24, 2); const hz = SCALE[Math.min(which + 2, SCALE.length - 1)]; this.tone('sine', hz * 2, null, 0.4, 0.13); this.tone('sine', hz * 5.4, null, 0.18, 0.04); }
  wheat(): void {
    this.tone('sine', 130, 38, 0.6, 0.8); this.noise(0.5, 320, 90, 0.6, 0.7);
    this.noise(1.3, 1400, 4200, 0.34, 0.9, 0.04); this.noise(1.6, 5200, 2600, 0.12, 1.4, 0.7);
    [392, 494, 587, 784, 988].forEach((hz, i) => this.tone('triangle', hz, null, 0.7, 0.13, 0.08 + i * 0.1));
  }
  magicReady(): void { [988, 1319, 1976].forEach((hz, i) => this.tone('sine', hz, null, 0.5, 0.1, i * 0.07)); }
  barge(): void { this.tone('triangle', 200, 80, 0.16, 0.55); this.noise(0.06, 900, 400, 0.35, 0.8); }
  /** The street joining in: a spring, a bell and a bale. */
  boing(): void { this.tone('sine', 140, 520, 0.12, 0.45); this.tone('sine', 480, 210, 0.3, 0.3, 0.11); this.tone('triangle', 260, 420, 0.14, 0.12, 0.32); }
  ring(): void { for (const [hz, loud] of [[660, 0.34], [1320 * 1.19, 0.14], [660 * 4.1, 0.07]] as const) this.tone('sine', hz, null, 1.3, loud); this.noise(0.03, 4000, 2200, 0.3, 1); }
  hay(): void { this.noise(0.35, 700, 220, 0.8, 0.6); this.noise(0.5, 3400, 1700, 0.2, 1.2, 0.04); this.tone('sine', 160, 60, 0.2, 0.5); }
  /** A cheese wheel sent off: a rubbery thump, then a long rumble. */
  wheel(): void { this.tone('sine', 230, 90, 0.2, 0.5); this.tone('triangle', 330, 480, 0.12, 0.2, 0.04); this.noise(1.6, 180, 420, 0.42, 1.1, 0.06); }
  /** Off an awning: a long, silly spring. */
  bounce(): void { this.tone('sine', 180, 760, 0.18, 0.4); this.tone('sine', 700, 330, 0.24, 0.2, 0.16); this.tone('triangle', 420, 560, 0.16, 0.1, 0.36); }
  /** Something's coming through: a handbell for the wagon, a two-note horn for the combine; then its rumble. */
  comingThrough(horn: boolean): void {
    if (horn) for (const at of [0, 0.42]) { this.tone('sawtooth', 233, null, 0.34, 0.16, at); this.tone('square', 294, null, 0.34, 0.07, at); }
    else for (let i = 0; i < 6; i++) { this.tone('sine', 1568, null, 0.3, 0.2, i * 0.13); this.tone('sine', 1568 * 2.7, null, 0.12, 0.06, i * 0.13); }
  }
  /** The Bryan Hall clock: ticking, then a great bell. */
  ticking(seconds: number): void { for (let t = 0, i = 0; t < seconds; t += 0.5, i++) { this.tone('square', i % 2 ? 880 : 1175, null, 0.05, 0.16, t); this.noise(0.03, 3200, 2400, 0.3, 2, t); } }
  bong(): void { for (const [hz, long, loud] of [[131, 2.6, 0.5], [262, 2, 0.3], [313, 1.6, 0.18], [392, 1.2, 0.12], [786, 0.6, 0.07]] as const) this.tone('sine', hz, null, long, loud); this.noise(0.05, 1800, 700, 0.4, 0.9); }
  rumble(seconds: number): void { this.noise(seconds, 110, 240, 0.6, 0.9); this.noise(seconds, 420, 700, 0.22, 2); }
  /** Old Palouse: a great grumble, a footfall, a gasp and a sneeze. */
  grumble(): void { this.tone('sawtooth', 92, 58, 1.1, 0.24); this.tone('sawtooth', 138, 80, 1, 0.12, 0.05); this.noise(1.1, 240, 130, 0.5, 1.2); }
  footfall(): void { this.tone('sine', 82, 40, 0.2, 0.4); this.noise(0.12, 260, 120, 0.2, 0.8); }
  gasp(): void { this.tone('triangle', 160, 330, 0.3, 0.22); this.tone('triangle', 190, 470, 0.4, 0.26, 0.45); }
  sneeze(): void { this.noise(0.4, 2600, 500, 0.8, 0.7); this.tone('sawtooth', 420, 90, 0.35, 0.22); }
  heave(): void { this.tone('sine', 90, 260, 0.9, 0.22); this.tone('triangle', 60, 180, 0.9, 0.16); }
  thud(): void { this.tone('sine', 130, 55, 0.16, 0.35); }
  hurt(): void { this.tone('square', 420, 130, 0.28, 0.12); this.tone('triangle', 210, 80, 0.3, 0.5); }
  down(): void { [494, 440, 392, 294].forEach((hz, i) => this.tone('triangle', hz, i === 3 ? 230 : null, i === 3 ? 0.7 : 0.17, 0.24, i * 0.17)); }
  wave(): void { [392, 523, 659].forEach((hz, i) => this.tone('triangle', hz, null, 0.2, 0.26, i * 0.09)); }
  cleared(): void { [523, 659, 784, 1047].forEach((hz, i) => this.tone('triangle', hz, null, 0.28, 0.26, i * 0.08)); }
  /** Someone's come to help, and something nice in your hands. */
  offer(): void { [659, 784, 988].forEach((hz, i) => this.tone('sine', hz, null, 0.35, 0.16, 0.25 + i * 0.07)); }
  gift(): void { [784, 988, 1175, 1568].forEach((hz, i) => { this.tone('triangle', hz, null, 0.4, 0.22, i * 0.06); this.tone('sine', hz * 2, null, 0.5, 0.06, i * 0.06); }); }
  tangle(): void { this.noise(0.18, 1800, 700, 0.14, 2); }
  won(): void { [523, 523, 523, 659, 784, 659, 784, 1047].forEach((hz, i) => this.tone('triangle', hz, null, i === 7 ? 0.8 : 0.2, 0.3, i * 0.13)); }

  private tone(type: OscillatorType, from: number, to: number | null, seconds: number, loud: number, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const t = ctx.currentTime + delay, note = ctx.createOscillator(), gain = ctx.createGain(), off = 0.97 + Math.random() * 0.06;
    note.type = type;
    note.frequency.setValueAtTime(from * (to === null ? 1 : off), t);
    if (to !== null) note.frequency.exponentialRampToValueAtTime(to * off, t + seconds);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(loud, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    note.connect(gain).connect(this.master!);
    note.start(t);
    note.stop(t + seconds + 0.02);
  }

  private noise(seconds: number, from: number, to: number, loud: number, narrow: number, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const t = ctx.currentTime + delay, source = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = this.hiss;
    band.type = 'bandpass';
    band.Q.value = narrow;
    band.frequency.setValueAtTime(from, t);
    band.frequency.exponentialRampToValueAtTime(to, t + seconds);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(loud, t + Math.min(0.03, seconds * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    source.connect(band).connect(gain).connect(this.master!);
    source.start(t, Math.random() * 0.5, seconds + 0.02);
  }
}

function remembered(): boolean {
  try { return localStorage.getItem(MUTED_KEY) === '1'; } catch { return false; }
}
