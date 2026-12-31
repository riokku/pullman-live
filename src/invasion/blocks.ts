/**
 * What stands about on the street to climb, hide behind and be knocked into: hay, crates, wagons and market stalls.
 * Only shapes and rules, no drawing (that's in props.ts). Heights are above the ground there.
 */
export type BlockKind = 'hay' | 'crates' | 'wagon' | 'stall';
/** One box you can stand on. A stack is two, one higher than the other, sharing a `pile`: hay bursts all together. */
export interface Block {
  kind: BlockKind; pile: number;
  x: number; z: number;
  /** Which way its long side runs (a unit vector), and half its length and width (metres). */
  alongX: number; alongZ: number; long: number; wide: number;
  top: number;
  /** How long until it's stacked again, once it has burst (seconds). */
  gone: number;
}

/** Each kind's steps, up from one end: how far along its middle is, half its length and width, and its top. */
export const STEPS: Record<BlockKind, readonly { at: number; long: number; wide: number; top: number }[]> = {
  hay: [{ at: 0, long: 1.5, wide: 0.74, top: 0.72 }, { at: 0.75, long: 0.75, wide: 0.74, top: 1.42 }],
  crates: [{ at: 0, long: 1.12, wide: 0.55, top: 0.66 }, { at: -0.56, long: 0.55, wide: 0.55, top: 1.3 }],
  wagon: [{ at: 0, long: 1.95, wide: 1, top: 1 }],
  // (Its awning's on springs.)
  stall: [{ at: 0, long: 1.15, wide: 0.85, top: 1.2 }],
};

/** Come down on a stall's awning and up you go again, this fast (m/s): high enough to land as a cannonball. An enemy goes up too. */
export const AWNING = { hero: 14, foe: 10 } as const;

/** Someone coming down on an edge is let up onto it from this far below (metres). */
export const LEDGE = 0.35;

export function placeBlock(kind: BlockKind, pile: number, x: number, z: number, heading: number): Block[] {
  const alongX = Math.sin(heading), alongZ = Math.cos(heading);
  return STEPS[kind].map(({ at, long, wide, top }) => ({ kind, pile, x: x + alongX * at, z: z + alongZ * at, alongX, alongZ, long, wide, top, gone: 0 }));
}

/** How far along and across a block a spot is, from its middle. */
const within = (b: Block, x: number, z: number) => ({ l: (x - b.x) * b.alongX + (z - b.z) * b.alongZ, w: (x - b.x) * b.alongZ - (z - b.z) * b.alongX });

/** The highest top under a spot that's no higher than `reach`, or 0 for the ground. */
export function topUnder(blocks: readonly Block[], x: number, z: number, reach = Infinity): number {
  let top = 0;
  for (const b of blocks) {
    if (b.gone > 0 || b.top > reach || b.top <= top) continue;
    const { l, w } = within(b, x, z);
    if (Math.abs(l) <= b.long + 0.12 && Math.abs(w) <= b.wide + 0.12) top = b.top;
  }
  return top;
}

/** How to move a circle clear of a block, whatever its height: null if they don't touch. */
export function pushOffBlock(b: Block, x: number, z: number, r: number): { dx: number; dz: number; nx: number; nz: number } | null {
  if (b.gone > 0) return null;
  const { l, w } = within(b, x, z), cl = Math.max(-b.long, Math.min(b.long, l)), cw = Math.max(-b.wide, Math.min(b.wide, w));
  let nl = l - cl, nw = w - cw, deep = r - Math.hypot(nl, nw);
  if (deep <= 0) return null;
  if (nl || nw) { const d = Math.hypot(nl, nw); nl /= d; nw /= d; } else if (b.long - Math.abs(l) < b.wide - Math.abs(w)) { nl = Math.sign(l) || 1; deep = r + b.long - Math.abs(l); } else { nw = Math.sign(w) || 1; deep = r + b.wide - Math.abs(w); }
  const nx = nl * b.alongX + nw * b.alongZ, nz = nl * b.alongZ - nw * b.alongX;
  return { dx: nx * deep, dz: nz * deep, nx, nz };
}
