import type { MapRoad } from '../data';

/** Walking speed in metres per second (about 3 mph). */
export const WALK_SPEED = 1.3;

/** One stretch of a walking route along a named (or unnamed) street. */
export interface WalkStep {
  name?: string;
  metres: number;
}

/**
 * The walking network: every street and path on the map, joined where they
 * meet, for finding walking routes and how far stops are on foot.
 * (Given only the streets a car can use, and `oneWay`, it finds driving routes: see `drive/errands.ts`.)
 */
export class StreetGraph {
  /** x, z of each junction or bend */
  readonly xz: Float64Array;
  private readonly start: Int32Array;
  private readonly to: Int32Array;
  private readonly length: Float32Array;
  private readonly name: (string | undefined)[];
  private readonly grid = new Map<string, number[]>();
  private static readonly CELL = 60;

  constructor(roads: readonly MapRoad[], oneWay = false) {
    const index = new Map<string, number>();
    const coords: number[] = [];
    const edges: [number, number, number, string | undefined][] = [];
    const node = (x: number, z: number) => {
      const key = `${x},${z}`;
      let i = index.get(key);
      if (i === undefined) {
        i = coords.length / 2;
        index.set(key, i);
        coords.push(x, z);
      }
      return i;
    };
    for (const road of roads) {
      let prev = -1;
      for (let i = 0; i < road.p.length; i += 2) {
        const n = node(road.p[i], road.p[i + 1]);
        if (prev >= 0 && prev !== n) {
          const len = Math.hypot(road.p[i] - coords[prev * 2], road.p[i + 1] - coords[prev * 2 + 1]);
          if (!oneWay || road.o !== -1) edges.push([prev, n, len, road.n]);
          if (!oneWay || road.o !== 1) edges.push([n, prev, len, road.n]);
        }
        prev = n;
      }
    }
    this.xz = Float64Array.from(coords);
    const count = coords.length / 2;
    edges.sort((a, b) => a[0] - b[0]);
    this.start = new Int32Array(count + 1);
    this.to = new Int32Array(edges.length);
    this.length = new Float32Array(edges.length);
    this.name = new Array(edges.length);
    edges.forEach(([from, to, len, name], e) => {
      this.start[from + 1]++;
      this.to[e] = to;
      this.length[e] = len;
      this.name[e] = name;
    });
    for (let i = 0; i < count; i++) this.start[i + 1] += this.start[i];
    for (let i = 0; i < count; i++) {
      const key = this.cellKey(this.xz[i * 2], this.xz[i * 2 + 1]);
      const list = this.grid.get(key);
      if (list) list.push(i);
      else this.grid.set(key, [i]);
    }
  }

  get size(): number {
    return this.xz.length / 2;
  }

  /** The closest junction or bend to a point, and how far away it is. */
  nearest(x: number, z: number): { node: number; metres: number } {
    const c = StreetGraph.CELL;
    const cx = Math.floor(x / c), cz = Math.floor(z / c);
    let best = -1, bestD = Infinity;
    for (let r = 0; r < 6 && (best < 0 || r <= 1); r++) {
      for (let i = cx - r; i <= cx + r; i++) {
        for (let j = cz - r; j <= cz + r; j++) {
          if (Math.max(Math.abs(i - cx), Math.abs(j - cz)) !== r) continue;
          for (const n of this.grid.get(`${i},${j}`) ?? []) {
            const d = Math.hypot(this.xz[n * 2] - x, this.xz[n * 2 + 1] - z);
            if (d < bestD) { bestD = d; best = n; }
          }
        }
      }
    }
    return { node: best, metres: bestD };
  }

  /**
   * Walking distances from a point to every junction within `maxMetres`.
   * The walk to the nearest junction counts as part of the distance.
   */
  walkFrom(x: number, z: number, maxMetres: number): WalkTree {
    const start = this.nearest(x, z);
    const dist = new Float64Array(this.size).fill(Infinity);
    const prev = new Int32Array(this.size).fill(-1);
    const via = new Int32Array(this.size).fill(-1);
    if (start.node < 0) return new WalkTree(this, dist, prev, via, x, z);
    const heap = new MinHeap();
    dist[start.node] = start.metres;
    heap.push(start.node, start.metres);
    while (heap.size) {
      const [n, d] = heap.pop();
      if (d > dist[n] || d > maxMetres) continue;
      for (let e = this.start[n]; e < this.start[n + 1]; e++) {
        const m = this.to[e], nd = d + this.length[e];
        if (nd < dist[m]) {
          dist[m] = nd;
          prev[m] = n;
          via[m] = e;
          heap.push(m, nd);
        }
      }
    }
    return new WalkTree(this, dist, prev, via, x, z);
  }

  edgeName(edge: number): string | undefined {
    return this.name[edge];
  }

  edgeLength(edge: number): number {
    return this.length[edge];
  }

  private cellKey(x: number, z: number): string {
    return `${Math.floor(x / StreetGraph.CELL)},${Math.floor(z / StreetGraph.CELL)}`;
  }
}

/** The result of walkFrom: distances, and the walking route to any point reached. */
export class WalkTree {
  constructor(
    private readonly graph: StreetGraph,
    private readonly dist: Float64Array,
    private readonly prev: Int32Array,
    private readonly via: Int32Array,
    private readonly originX: number,
    private readonly originZ: number,
  ) {}

  /** Walking metres to a point (via its nearest junction), or Infinity if out of reach. */
  metresTo(x: number, z: number): number {
    const end = this.graph.nearest(x, z);
    if (end.node < 0) return Infinity;
    return this.dist[end.node] + end.metres;
  }

  /** The route to a point as x, z pairs (starting at the origin), with the streets walked along. */
  routeTo(x: number, z: number): { points: number[]; steps: WalkStep[]; metres: number } {
    const end = this.graph.nearest(x, z);
    const nodes: number[] = [];
    const edges: number[] = [];
    for (let n = end.node; n >= 0; n = this.prev[n]) {
      nodes.push(n);
      if (this.via[n] >= 0) edges.push(this.via[n]);
    }
    nodes.reverse();
    edges.reverse();
    const xz = this.graph.xz;
    const points = [this.originX, this.originZ];
    for (const n of nodes) points.push(xz[n * 2], xz[n * 2 + 1]);
    points.push(x, z);
    const steps: WalkStep[] = [];
    for (const e of edges) {
      const name = this.graph.edgeName(e);
      const last = steps.at(-1);
      if (last && last.name === name) last.metres += this.graph.edgeLength(e);
      else steps.push({ name, metres: this.graph.edgeLength(e) });
    }
    return { points, steps: mergeShortSteps(steps), metres: this.metresTo(x, z) };
  }
}

/** Folds tiny unnamed bits (crossings, driveways) into their neighbours so directions read cleanly. */
function mergeShortSteps(steps: WalkStep[]): WalkStep[] {
  const out: WalkStep[] = [];
  for (const step of steps) {
    const last = out.at(-1);
    if (!last) out.push({ ...step });
    else if (last.name === step.name || step.metres < 25) last.metres += step.metres;
    else if (last.metres < 25) out[out.length - 1] = { name: step.name, metres: last.metres + step.metres };
    else out.push({ ...step });
  }
  return out;
}

/** A small binary heap of (node, priority) pairs. */
class MinHeap {
  private nodes: number[] = [];
  private keys: number[] = [];

  get size(): number {
    return this.nodes.length;
  }

  push(node: number, key: number): void {
    const n = this.nodes, k = this.keys;
    let i = n.length;
    n.push(node);
    k.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p] <= key) break;
      n[i] = n[p]; k[i] = k[p];
      i = p;
    }
    n[i] = node; k[i] = key;
  }

  pop(): [number, number] {
    const n = this.nodes, k = this.keys;
    const top: [number, number] = [n[0], k[0]];
    const lastN = n.pop()!, lastK = k.pop()!;
    if (n.length) {
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i, mk = lastK;
        if (l < n.length && k[l] < mk) { m = l; mk = k[l]; }
        if (r < n.length && k[r] < mk) { m = r; mk = k[r]; }
        if (m === i) break;
        n[i] = n[m]; k[i] = k[m];
        i = m;
      }
      n[i] = lastN; k[i] = lastK;
    }
    return top;
  }
}
