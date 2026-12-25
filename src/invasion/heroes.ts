/** Who you can be (see docs/combat-plan.md): the Cook is quick, the Farmer strong. */
export type HeroKind = 'cook' | 'farmer';

/** One of the three swings: when it lands, when the next may follow, when it's over; how far and how wide it reaches; and what it does. */
export interface Swing { lands: number; until: number; next: number; end: number; reach: number; arc: number; damage: number; knock: number; heavy: boolean }
/** The Cook's ladle. */
export const SWINGS: readonly Swing[] = [
  { lands: 0.08, until: 0.16, next: 0.25, end: 0.4, reach: 2.05, arc: 2.7, damage: 1, knock: 5, heavy: false },
  { lands: 0.08, until: 0.16, next: 0.27, end: 0.42, reach: 2.05, arc: 2.7, damage: 1, knock: 5, heavy: false },
  // The full spin: everyone all round goes flying.
  { lands: 0.15, until: 0.36, next: 0.5, end: 0.66, reach: 2.75, arc: 7, damage: 3, knock: 14, heavy: true },
];
/** The Farmer's hay bale: slower, wider and harder. */
export const FARMER_SWINGS: readonly Swing[] = [
  // The first comes round sooner, so pressing the button is answered at once.
  { lands: 0.1, until: 0.21, next: 0.32, end: 0.49, reach: 2.75, arc: 3.3, damage: 2, knock: 9, heavy: false },
  { lands: 0.16, until: 0.27, next: 0.38, end: 0.55, reach: 2.75, arc: 3.3, damage: 2, knock: 9, heavy: false },
  // Overhead and down: flat out in front, and a bump for those behind.
  { lands: 0.34, until: 0.4, next: 0.66, end: 0.9, reach: 3, arc: 7, damage: 3, knock: 13, heavy: true },
];

/** The slam that ripples the street: how fast and how far the ripple goes, and how high it throws anyone it passes under. */
export const RIPPLE = { lands: 0.42, end: 1, speed: 12, reach: 6.5, damage: 1, knock: 4.5, up: 9, recharge: 5 } as const;
/** The hay whirlwind: how far ahead it's let go, how far it pulls from, how long it turns before it bursts, and how hard. */
export const WHIRL = { releases: 0.4, end: 0.85, ahead: 3, pulls: 5.5, lasts: 2.2, damage: 2, knock: 13, recharge: 10 } as const;
/** What his shoulder does to whoever he dashes into, and how wide the thump of his landing is. */
export const BARGE = { damage: 1, knock: 10, r: 0.75 } as const;
export const THUMP = { r: 1.9, shove: 6 } as const;

export const HEROES: Record<HeroKind, { swings: readonly Swing[]; run: number }> = {
  cook: { swings: SWINGS, run: 6.6 },
  farmer: { swings: FARMER_SWINGS, run: 6.1 },
};
