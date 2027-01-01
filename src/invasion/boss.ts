import type { Foe } from './foes';

/**
 * Old Palouse, a wheat hill that's got up to see what all the noise is: he comes after the last
 * wave. Every move has a big wind-up and a way out: jump the rings of his stomp, step out from
 * under his belly flop, and bat back the Rolys he sneezes. After a flop he's stuck on his front,
 * which is the time to bonk him. Only his rules; `bossPicture.ts` draws him.
 */
export const PALOUSE = { hearts: 140, r: 1.7, tall: 3.4, walk: 1.7, from: 0, near: 99, windup: 1, locks: 0.7, lands: 1.5, roars: 1.7, falls: 2.3 } as const;
/** A stomp sends a ring out along the ground this fast and this far, one more each time he's angrier, `apart` seconds between them. */
export const STOMP = { windup: 1, speed: 9, reach: 10.5, apart: 0.85, puffed: 1.1 } as const;
/** Up he goes and down on his front, up to `reach` metres off: `r` is how wide he lands, `stuck` how long he lies there. */
export const FLOP = { windup: 1.05, locks: 0.75, air: 0.55, reach: 8, high: 2.6, r: 2.5, stuck: 3 } as const;
/** How many Rolys he sneezes out, and no more than this many about at once. */
export const SNEEZE = { windup: 1.1, rolys: 3, most: 5, ends: 0.7 } as const;
/** How long he walks about between moves (seconds), and how much quicker his wind-ups are: calm, cross and furious. */
export const TEMPER = [{ rest: 2, quick: 1 }, { rest: 1.4, quick: 1.12 }, { rest: 0.9, quick: 1.25 }] as const;
/** What each of the clever things does to him, over and above a bonk: someone knocked into him, a cheese wheel, and whatever comes right through. */
export const CLEVER = { foe: 4, wheel: 8, runaway: 16 } as const;

export type BossMove = 'stomp' | 'flop' | 'sneeze';
/** A stomp's ring on its way out: `met` once it's reached you. */
export interface Shock { x: number; z: number; r: number; met: boolean }
export type BossEvent = { kind: 'boss-lands' | 'boss-stomps' | 'boss-flops' | 'boss-sneezes' | 'boss-riled' | 'boss-beaten'; foe: Foe } | { kind: 'boss-winds'; foe: Foe; move: BossMove };

/** What he needs from the fight he's in. */
export interface Ring {
  hero: { x: number; z: number; y: number; floor: number; act: string };
  /** Hurts the hero, if they're not out of the way; `level` is how high up it's happening. */
  hurt: (x: number, z: number, level: number) => void;
  tell: (event: BossEvent) => void;
  /** Rolys come flying out of him, so many. */
  sneeze: (foe: Foe, many: number) => void;
  /** How many others are about. */
  others: number;
  /** The nearest spot to this one with room for him to land. */
  roomBy: (x: number, z: number) => { x: number; z: number };
  /** Everything he lands on. */
  flatten: (x: number, z: number, r: number) => void;
  random: () => number;
}

export class Boss {
  foe: Foe | null = null;
  move: BossMove = 'stomp';
  shocks: Shock[] = [];
  /** How cross he is: 0, 1 or 2, one more for each third he's lost. It's kept if you have to sit down. */
  temper = 0;
  beaten = false;
  private rest = 1;
  private stomps = 0;
  private turnOf = 0;

  /** Where he starts from each time: whole, or at the last third he reached. */
  get hearts(): number { return PALOUSE.hearts * (1 - this.temper / 3); }
  /** How much of him's left, from 0 to 1. */
  get left(): number { return this.beaten ? 0 : Math.max(0, this.foe?.hearts ?? this.hearts) / PALOUSE.hearts; }
  /** Seconds the wind-up he's in takes. */
  get winds(): number { return { stomp: STOMP, flop: FLOP, sneeze: SNEEZE }[this.move].windup / TEMPER[this.temper].quick; }

  enter(foe: Foe): void { this.foe = foe; this.rest = 0.6; this.turnOf = 0; this.shocks = []; }
  /** Gone for now: the hero has to sit down. */
  leave(): void { this.foe = null; this.shocks = []; }

  /** He's lost some hearts: does that make him crosser, or finish him? */
  struck(tell: Ring['tell']): void {
    const f = this.foe;
    if (!f || this.beaten) return;
    if (f.hearts <= 0) {
      this.beaten = true;
      this.shocks = [];
      f.hearts = 0; f.act = 'beaten'; f.t = f.vx = f.vz = 0;
      tell({ kind: 'boss-beaten', foe: f });
      return;
    }
    if (this.temper < 2 && f.hearts <= PALOUSE.hearts * (1 - (this.temper + 1) / 3)) {
      this.temper++;
      f.act = 'roar'; f.t = f.vx = f.vz = f.y = 0;
      tell({ kind: 'boss-riled', foe: f });
    }
  }

  step(dt: number, ring: Ring): void {
    const f = this.foe, { hero } = ring;
    this.spread(dt, ring);
    if (!f) return;
    f.t += dt;
    const dx = hero.x - f.x, dz = hero.z - f.z, far = Math.hypot(dx, dz) || 0.001, toHero = Math.atan2(dx, dz), sat = hero.act === 'down';
    switch (f.act) {
      case 'arrive': {
        const u = Math.min(1, f.t / f.lasts);
        f.x = f.from.x + (f.to.x - f.from.x) * u; f.z = f.from.z + (f.to.z - f.from.z) * u;
        f.y = 4 * 4.5 * u * (1 - u);
        f.heading = toHero;
        if (u >= 1) { f.y = 0; f.act = 'roar'; f.t = 0; ring.tell({ kind: 'boss-lands', foe: f }); }
        return;
      }
      case 'roar':
        this.face(f, toHero, dt * 3);
        if (f.t < PALOUSE.roars) return;
        // First thing once he's crosser, a sneeze.
        if (this.temper && ring.others < SNEEZE.most) this.windUp(f, 'sneeze', ring); else this.walkOn(f);
        return;
      case 'walk': {
        this.rest -= dt;
        this.face(f, toHero, dt * 2.6);
        const speed = sat || far < PALOUSE.r + 1.2 ? 0 : PALOUSE.walk * (1 + 0.2 * this.temper), ease = 1 - Math.exp(-dt * 5);
        f.vx += ((dx / far) * speed - f.vx) * ease; f.vz += ((dz / far) * speed - f.vz) * ease;
        f.rolled += Math.hypot(f.vx, f.vz) * dt;
        if (this.rest <= 0 && !sat) this.windUp(f, this.choose(far, ring), ring);
        return;
      }
      case 'windup': {
        const { winds } = this, at = f.t / winds;
        f.vx = f.vz = 0;
        if (sat) { this.walkOn(f); return; }
        if (this.move !== 'flop' || at < FLOP.locks) {
          this.face(f, toHero, dt * 5);
          const reach = Math.min(far, FLOP.reach);
          if (this.move === 'flop') { f.to = ring.roomBy(f.x + (dx / far) * reach, f.z + (dz / far) * reach); f.onto = hero.floor; }
        }
        if (at >= 1) this.go(f, ring);
        return;
      }
      case 'stomp':
        if (this.stomps > 0 && f.t >= STOMP.apart) { this.stamp(f, ring); f.t = 0; }
        if (f.t >= STOMP.puffed) this.walkOn(f);
        return;
      case 'sneeze':
        if (f.t >= SNEEZE.ends) this.walkOn(f);
        return;
      case 'flop': {
        const u = Math.min(1, f.t / FLOP.air);
        f.x = f.from.x + (f.to.x - f.from.x) * u; f.z = f.from.z + (f.to.z - f.from.z) * u;
        f.y = 4 * FLOP.high * u * (1 - u);
        if (u < 1) return;
        f.act = 'stuck'; f.t = f.y = 0;
        ring.tell({ kind: 'boss-flops', foe: f });
        // (He's as tall as anything you could be stood on.)
        if (Math.hypot(hero.x - f.x, hero.z - f.z) < FLOP.r) ring.hurt(f.x, f.z, hero.floor);
        ring.flatten(f.x, f.z, FLOP.r);
        return;
      }
      case 'stuck': if (f.t >= FLOP.stuck) this.walkOn(f); return;
    }
  }

  /** The rings run out along the ground: anyone they reach with their feet on it is hurt, once. */
  private spread(dt: number, ring: Ring): void {
    const { hero } = ring;
    for (const s of this.shocks) {
      s.r += STOMP.speed * dt;
      if (s.met || Math.hypot(hero.x - s.x, hero.z - s.z) > s.r) continue;
      s.met = true;
      ring.hurt(s.x, s.z, 0);
    }
    this.shocks = this.shocks.filter((s) => s.r < STOMP.reach);
  }

  /** Each in turn the first time round, so you meet them one by one; then whichever suits. */
  private choose(far: number, ring: Ring): BossMove {
    const roomy = ring.others < SNEEZE.most - 1;
    // Nowhere's out of his reach: stood up on something, you get the flop.
    if (ring.hero.floor > 0) return 'flop';
    const turn = this.turnOf++;
    if (turn < 3 && this.temper === 0) return (['stomp', 'flop', 'sneeze'] as const)[turn];
    if (far > STOMP.reach - 2) return roomy && ring.random() < 0.5 ? 'sneeze' : 'flop';
    const u = ring.random();
    return roomy && this.move !== 'sneeze' && u < 0.3 ? 'sneeze' : this.move === 'flop' && u < 0.75 ? 'stomp' : u < 0.45 ? 'stomp' : 'flop';
  }

  private windUp(f: Foe, move: BossMove, ring: Ring): void {
    this.move = move;
    f.act = 'windup'; f.t = f.vx = f.vz = 0;
    f.to = { x: f.x, z: f.z };
    ring.tell({ kind: 'boss-winds', foe: f, move });
  }

  private go(f: Foe, ring: Ring): void {
    f.act = this.move; f.t = 0;
    if (this.move === 'stomp') { this.stomps = 1 + this.temper; this.stamp(f, ring); }
    else if (this.move === 'flop') f.from = { x: f.x, z: f.z };
    else { ring.tell({ kind: 'boss-sneezes', foe: f }); ring.sneeze(f, Math.min(SNEEZE.rolys, SNEEZE.most - ring.others)); }
  }

  private stamp(f: Foe, ring: Ring): void {
    this.stomps--;
    this.shocks.push({ x: f.x, z: f.z, r: 1, met: false });
    ring.tell({ kind: 'boss-stomps', foe: f });
  }

  private walkOn(f: Foe): void { f.act = 'walk'; f.t = 0; this.rest = TEMPER[this.temper].rest; }

  private face(f: Foe, want: number, most: number): void { const d = Math.atan2(Math.sin(want - f.heading), Math.cos(want - f.heading)); f.heading += Math.max(-most, Math.min(most, d)); }
}
