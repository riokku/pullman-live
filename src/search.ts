import type { MapData, TransitData } from './data';
import { placeCategory, prettyKind } from './palette';

export interface SearchResult {
  kind: 'place' | 'building' | 'stop';
  /** index into map.places, map.buildings or transit.stops */
  index: number;
  label: string;
  detail: string;
  x: number;
  z: number;
}

/** Finds shops, named buildings and bus stops by name (or by kind, like "coffee"). */
export class SearchIndex {
  private readonly items: (SearchResult & { text: string })[] = [];

  constructor(map: MapData, transit: TransitData) {
    map.places.forEach((p, index) => {
      const kind = prettyKind(p.k);
      this.items.push({ kind: 'place', index, label: p.n, detail: [kind, p.a].filter(Boolean).join(' · '), x: p.x, z: p.z, text: `${p.n} ${kind} ${placeCategory(p.k).label} ${p.a ?? ''}`.toLowerCase() });
    });
    map.buildings.forEach((b, index) => {
      if (!b.n) return;
      const { x, z } = centroid(b.p);
      this.items.push({ kind: 'building', index, label: b.n, detail: 'Building', x, z, text: b.n.toLowerCase() });
    });
    const seen = new Set<string>();
    transit.stops.forEach((s, index) => {
      // Stops on both sides of a street share a name; list each name once.
      if (seen.has(s.name)) return;
      seen.add(s.name);
      this.items.push({ kind: 'stop', index, label: s.name, detail: 'Bus stop', x: s.x, z: s.z, text: `${s.name} bus stop`.toLowerCase() });
    });
  }

  search(query: string, limit = 8): SearchResult[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const scored: { item: SearchResult; score: number }[] = [];
    for (const item of this.items) {
      if (!words.every((w) => item.text.includes(w))) continue;
      const label = item.label.toLowerCase();
      // Names that start with what was typed come first, then whole-word matches, then shorter names.
      const score = (label.startsWith(words[0]) ? 0 : label.includes(` ${words[0]}`) ? 1 : label.includes(words[0]) ? 2 : 3) * 1000 + label.length;
      scored.push({ item, score });
    }
    scored.sort((a, b) => a.score - b.score);
    return scored.slice(0, limit).map(({ item }) => ({ kind: item.kind, index: item.index, label: item.label, detail: item.detail, x: item.x, z: item.z }));
  }
}

function centroid(p: number[]): { x: number; z: number } {
  let x = 0, z = 0;
  const n = p.length / 2;
  for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; }
  return { x: x / n, z: z / n };
}
