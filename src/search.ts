import type { MapData, TransitData } from './data';
import { placeCategory, prettyKind } from './palette';

export interface SearchResult {
  kind: 'place' | 'building' | 'stop' | 'route';
  /** index into map.places, map.buildings, transit.stops or transit.routes */
  index: number;
  /** For a bus route: its id and colour. */
  routeId?: string;
  colour?: string;
  label: string;
  detail: string;
  x: number;
  z: number;
}

/** Finds shops, named buildings, bus stops and bus routes by name (or by kind, like "coffee"). */
export class SearchIndex {
  private readonly items: (SearchResult & { text: string })[] = [];

  constructor(map: MapData, transit: TransitData) {
    const placeNames = new Set<string>();
    map.places.forEach((p, index) => {
      const kind = prettyKind(p.k);
      placeNames.add(p.n.toLowerCase());
      const extra = EXTRA_WORDS[p.k] ?? '';
      this.items.push({ kind: 'place', index, label: p.n, detail: [kind, p.a].filter(Boolean).join(' · '), x: p.x, z: p.z, text: `${p.n} ${kind} ${extra} ${placeCategory(p.k).label} ${p.a ?? ''}`.toLowerCase() });
    });
    map.buildings.forEach((b, index) => {
      // A building named after the shop inside it would only repeat the shop.
      if (!b.n || placeNames.has(b.n.toLowerCase())) return;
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
    // Bus routes, so "Blue" or "Wheat" finds the route itself. Only routes with buses in the timetable.
    const running = new Set(transit.trips.map((t) => t.route));
    transit.routes.forEach((r, index) => {
      if (!running.has(r.id)) return;
      this.items.push({
        kind: 'route', index, routeId: r.id, colour: r.color, label: r.name, detail: 'Bus route',
        x: 0, z: 0, text: `${r.name} ${r.short} bus route line`.toLowerCase(),
      });
    });
  }

  /** `routes`: include bus routes (the search box does; the trip planner wants only places to go). */
  search(query: string, limit = 8, { routes = false } = {}): SearchResult[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const scored: { item: SearchResult & { text: string }; score: number }[] = [];
    for (const item of this.items) {
      if (item.kind === 'route' && !routes) continue;
      if (!words.every((w) => item.text.includes(w))) continue;
      const label = item.label.toLowerCase();
      // Names that start with what was typed come first, then whole-word matches, then shorter names.
      const score = (label.startsWith(words[0]) ? 0 : label.includes(` ${words[0]}`) ? 1 : label.includes(words[0]) ? 2 : 3) * 1000 + label.length;
      scored.push({ item, score });
    }
    scored.sort((a, b) => a.score - b.score);
    return scored.slice(0, limit).map(({ item }) => {
      const { text, ...result } = item;
      void text;
      return result;
    });
  }
}

/** Everyday words people search with that the map's kinds don't say. */
const EXTRA_WORDS: Record<string, string> = {
  cafe: 'coffee espresso latte',
  fast_food: 'food burger quick',
  restaurant: 'food dinner lunch eat',
  bar: 'drinks beer',
  pub: 'drinks beer',
  pharmacy: 'drugstore medicine',
  supermarket: 'groceries food',
  convenience: 'snacks groceries',
  fuel: 'gas petrol',
  library: 'books',
  bank: 'atm money',
  hairdresser: 'haircut barber salon',
  ice_cream: 'dessert',
  bakery: 'bread pastry dessert',
  hotel: 'stay lodging',
  motel: 'stay lodging hotel',
  brewery: 'beer drinks',
  car_repair: 'mechanic auto',
  books: 'bookstore',
  clothes: 'clothing',
  second_hand: 'thrift used',
  theatre: 'movies show',
};

function centroid(p: number[]): { x: number; z: number } {
  let x = 0, z = 0;
  const n = p.length / 2;
  for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; }
  return { x: x / n, z: z / n };
}
