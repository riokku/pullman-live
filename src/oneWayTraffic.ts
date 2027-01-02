import type { FlatPoints } from './data';

/**
 * Which way the made-up traffic may drive along each street (decision 0390): one-way streets only
 * the right way, unless that would strand cars. The map stops at the edge of town and leaves out
 * car parks' lanes, so a few one-way streets lead nowhere, or can't be got into: those stay two-way.
 */

/** 1 along the line, -1 against it, 0 both ways. */
export type Ways = 1 | -1 | 0;

/** @param oneWay each line's way on the map, if it's one-way */
export function waysDriven(lines: readonly FlatPoints[], oneWay: readonly (1 | -1 | undefined)[]): Ways[] {
  const ids = new Map<string, number>();
  const nodes = lines.map((p) => Array.from({ length: p.length / 2 }, (_, i) => {
    const key = `${p[i * 2]},${p[i * 2 + 1]}`;
    let id = ids.get(key);
    if (id === undefined) ids.set(key, (id = ids.size));
    return id;
  }));
  const ways = lines.map((_, i): Ways => oneWay[i] ?? 0);
  const anyWay = ways.map((): Ways => 0), seeds = mostJoined(graph(nodes, anyWay, ids.size));
  // Opening one street to both ways can only help the rest, so this settles.
  for (;;) {
    const out = graph(nodes, ways, ids.size), back = graph(nodes, ways.map((w): Ways => (w === 0 ? 0 : w === 1 ? -1 : 1)), ids.size);
    // In each group of joined streets, a place is fine if you can drive to it from the group's busiest junction, and back.
    const to = reachable(out, seeds), from = reachable(back, seeds);
    const stranding = ways.flatMap((w, i) => (w !== 0 && nodes[i].some((n) => !to[n] || !from[n]) ? [i] : []));
    if (!stranding.length) return ways;
    for (const i of stranding) ways[i] = 0;
  }
}

function graph(nodes: readonly number[][], ways: readonly Ways[], size: number): number[][] {
  const next: number[][] = Array.from({ length: size }, () => []);
  nodes.forEach((line, i) => {
    for (let k = 1; k < line.length; k++) {
      if (ways[i] !== -1) next[line[k - 1]].push(line[k]);
      if (ways[i] !== 1) next[line[k]].push(line[k - 1]);
    }
  });
  return next;
}

/** In each group of joined streets, the junction where most meet. */
function mostJoined(next: readonly number[][]): number[] {
  const seen = new Uint8Array(next.length), best: number[] = [];
  for (let start = 0; start < next.length; start++) {
    if (seen[start]) continue;
    const group = [start];
    seen[start] = 1;
    for (const n of group) for (const o of next[n]) if (!seen[o]) { seen[o] = 1; group.push(o); }
    best.push(group.reduce((a, b) => (next[b].length > next[a].length ? b : a)));
  }
  return best;
}

function reachable(next: readonly number[][], from: readonly number[]): Uint8Array {
  const seen = new Uint8Array(next.length), queue = [...from];
  for (const n of queue) seen[n] = 1;
  for (const n of queue) for (const o of next[n]) if (!seen[o]) { seen[o] = 1; queue.push(o); }
  return seen;
}
