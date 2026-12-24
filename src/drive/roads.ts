import type { MapRoad } from '../data';

/** Kinds of road a car can drive on (not footpaths). */
const DRIVABLE = new Set<MapRoad['k']>(['major', 'minor', 'service']);
/** A little give either side of the road's painted width, so kerbs don't feel sticky. */
const VERGE = 1.5;
const CELL = 30;
const PIECE = 20;

interface Piece {
  ax: number; az: number; bx: number; bz: number; half: number;
  /** For bridges: the deck's height at each end of the piece. */
  deck?: [number, number];
  /** For bridges: how far beyond the street's edge the deck carries on, for its walks. */
  walk?: number;
}

/**
 * The drivable streets, split into short pieces and filed by grid square,
 * so "am I on a road?" and "where's the nearest road?" are quick to answer.
 */
export class RoadIndex {
  private readonly grid = new Map<string, Piece[]>();

  /**
   * @param heightAt the ground height, needed to know how high bridge decks are
   *   (they run in a straight slope from one end to the other, as they are drawn)
   * @param onCorner whether a spot is on a street corner's rounded asphalt
   * @param walkBeside how far a bridge's deck reaches beyond its street, for its walks
   * @param walkUp how high those walks are above the street's slope
   */
  constructor(roads: readonly MapRoad[], heightAt?: (x: number, z: number) => number, private readonly onCorner: (x: number, z: number) => boolean = () => false,
    walkBeside: (road: MapRoad) => number = () => 0, private readonly walkUp = 0) {
    for (const road of roads) {
      if (!DRIVABLE.has(road.k)) continue;
      const half = road.w / 2;
      const p = road.p;
      const bridge = road.b === 1 && heightAt;
      let total = 0;
      for (let i = 2; i < p.length; i += 2) total += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      const h0 = bridge ? heightAt(p[0], p[1]) : 0;
      const h1 = bridge ? heightAt(p[p.length - 2], p[p.length - 1]) : 0;
      const deckAt = (travelled: number) => h0 + (h1 - h0) * (total ? travelled / total : 0);
      const walk = bridge ? walkBeside(road) : 0;
      let travelled = 0;
      for (let i = 2; i < p.length; i += 2) {
        const x0 = p[i - 2], z0 = p[i - 1], x1 = p[i], z1 = p[i + 1];
        const length = Math.hypot(x1 - x0, z1 - z0);
        const parts = Math.max(1, Math.ceil(length / PIECE));
        for (let s = 0; s < parts; s++) {
          const a = s / parts, b = (s + 1) / parts;
          const piece: Piece = { ax: x0 + (x1 - x0) * a, az: z0 + (z1 - z0) * a, bx: x0 + (x1 - x0) * b, bz: z0 + (z1 - z0) * b, half };
          if (walk) piece.walk = walk;
          if (bridge) piece.deck = [deckAt(travelled + length * a), deckAt(travelled + length * b)];
          this.file(piece);
        }
        travelled += length;
      }
    }
  }

  /** Whether a spot is on a drivable street (within its width, plus a small verge). */
  onRoad(x: number, z: number): boolean {
    for (const piece of this.near(x, z)) {
      if (distanceToPiece(piece, x, z) <= piece.half + VERGE) return true;
    }
    return this.onCorner(x, z);
  }

  /**
   * The height of a bridge deck at this spot, if there is a bridge here
   * within `reach` metres up or down of `nearHeight` (so a road under a bridge stays a road under it).
   */
  bridgeDeckAt(x: number, z: number, nearHeight = Infinity, reach = 3): number | null {
    let best: number | null = null;
    for (const piece of this.near(x, z)) {
      if (!piece.deck) continue;
      const across = distanceToPiece(piece, x, z);
      if (across > piece.half + Math.max(VERGE, piece.walk ?? 0)) continue;
      const t = along(piece, x, z);
      const y = piece.deck[0] + (piece.deck[1] - piece.deck[0]) * t + (piece.walk && across > piece.half ? this.walkUp : 0);
      if (nearHeight !== Infinity && Math.abs(y - nearHeight) > reach) continue;
      if (best === null || y > best) best = y;
    }
    return best;
  }

  /**
   * The closest point on a drivable street within `maxMetres`, and the
   * street's direction there (as a heading, 0 = +z), or null if none is that close.
   */
  nearestRoad(x: number, z: number, maxMetres = 200): { x: number; z: number; heading: number } | null {
    let best: { x: number; z: number; heading: number } | null = null;
    let bestD = maxMetres;
    const reach = Math.ceil(maxMetres / CELL);
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let i = cx - reach; i <= cx + reach; i++) {
      for (let j = cz - reach; j <= cz + reach; j++) {
        for (const p of this.grid.get(`${i},${j}`) ?? []) {
          const t = along(p, x, z);
          const px = p.ax + (p.bx - p.ax) * t, pz = p.az + (p.bz - p.az) * t;
          const d = Math.hypot(px - x, pz - z);
          if (d < bestD) {
            bestD = d;
            best = { x: px, z: pz, heading: Math.atan2(p.bx - p.ax, p.bz - p.az) };
          }
        }
      }
    }
    return best;
  }

  private file(piece: Piece): void {
    // File under every square the piece's middle could be within reach of.
    const mx = (piece.ax + piece.bx) / 2, mz = (piece.az + piece.bz) / 2;
    const key = `${Math.floor(mx / CELL)},${Math.floor(mz / CELL)}`;
    const list = this.grid.get(key);
    if (list) list.push(piece);
    else this.grid.set(key, [piece]);
  }

  private *near(x: number, z: number): Iterable<Piece> {
    // A piece is at most 20 m long and roads at most ~30 m wide, so its middle is within one square of any spot on it.
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cz - 1; j <= cz + 1; j++) yield* this.grid.get(`${i},${j}`) ?? [];
    }
  }
}

function along(p: Piece, x: number, z: number): number {
  const dx = p.bx - p.ax, dz = p.bz - p.az;
  const len2 = dx * dx + dz * dz;
  return len2 === 0 ? 0 : Math.min(1, Math.max(0, ((x - p.ax) * dx + (z - p.az) * dz) / len2));
}

function distanceToPiece(p: Piece, x: number, z: number): number {
  const t = along(p, x, z);
  return Math.hypot(p.ax + (p.bx - p.ax) * t - x, p.az + (p.bz - p.az) * t - z);
}
