import type { MapData, TransitData } from './data';

/** What a share link points at. */
export type Shared =
  | { kind: 'place'; index: number }
  | { kind: 'building'; index: number }
  | { kind: 'stop'; index: number }
  | { kind: 'route'; id: string }
  /** A bus, by the timetable trip it's running: the link lasts as long as that ride. */
  | { kind: 'bus'; trip: number }
  | { kind: 'tour' };

/**
 * Turns what's open into a short link like "#place=porchlight-pizza" and back.
 * Names are used rather than list positions, so links keep working when the
 * map data is refreshed.
 */
export class ShareLinks {
  private readonly places: SlugTable;
  private readonly buildings: SlugTable;

  constructor(private readonly map: MapData, private readonly transit: TransitData) {
    this.places = new SlugTable(map.places.map((p) => p.n));
    this.buildings = new SlugTable(map.buildings.map((b) => b.n));
  }

  hashFor(shared: Shared): string {
    switch (shared.kind) {
      case 'place': return `#place=${this.places.slugOf(shared.index)}`;
      case 'building': return `#building=${this.buildings.slugOf(shared.index)}`;
      case 'stop': return `#stop=${encodeURIComponent(this.transit.stops[shared.index].id)}`;
      case 'route': return `#route=${encodeURIComponent(shared.id)}`;
      case 'bus': return `#bus=${encodeURIComponent(this.transit.trips[shared.trip].id)}`;
      case 'tour': return '#tour';
    }
  }

  /** A short name for what a link points at, for the browser tab: "Porchlight Pizza", "Blue route", "Campus Route bus". */
  titleFor(shared: Shared): string {
    switch (shared.kind) {
      case 'place': return this.map.places[shared.index].n;
      case 'building': return this.map.buildings[shared.index].n ?? 'Building';
      case 'stop': return this.transit.stops[shared.index].name;
      case 'route': return routeTitle(this.transit.routes.find((r) => r.id === shared.id)?.name ?? 'Bus');
      case 'bus': {
        const route = this.transit.routes.find((r) => r.id === this.transit.trips[shared.trip].route);
        return `${route?.name ?? 'Pullman Transit'} bus`;
      }
      case 'tour': return 'Tour';
    }
  }

  /** Where on the map a place, building or stop is. */
  spotOf(shared: Shared & { index: number }): { x: number; z: number } {
    if (shared.kind === 'place') return this.map.places[shared.index];
    if (shared.kind === 'stop') return this.transit.stops[shared.index];
    const p = this.map.buildings[shared.index].p;
    let x = 0, z = 0;
    for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; }
    return { x: x / (p.length / 2), z: z / (p.length / 2) };
  }

  /** What a link's "#…" part points at, or null if it doesn't match anything on the map. */
  parse(hash: string): Shared | null {
    const text = hash.replace(/^#/, '');
    if (text === 'tour') return { kind: 'tour' };
    const [key, raw = ''] = text.split('=', 2);
    let value: string;
    try { value = decodeURIComponent(raw); } catch { return null; }
    if (!value) return null;
    if (key === 'place') {
      const index = this.places.find(value);
      return index >= 0 ? { kind: 'place', index } : null;
    }
    if (key === 'building') {
      const index = this.buildings.find(value);
      return index >= 0 ? { kind: 'building', index } : null;
    }
    if (key === 'stop') {
      const index = this.transit.stops.findIndex((s) => s.id === value);
      return index >= 0 ? { kind: 'stop', index } : null;
    }
    if (key === 'bus') {
      const trip = this.transit.trips.findIndex((t) => t.id === value);
      return trip >= 0 ? { kind: 'bus', trip } : null;
    }
    if (key === 'route') return this.transit.routes.some((r) => r.id === value) ? { kind: 'route', id: value } : null;
    return null;
  }
}

/** "Blue" → "Blue route", but "Campus Route" stays as it is. */
function routeTitle(name: string): string {
  return /\broute$/i.test(name) ? name : `${name} route`;
}

/** "Porchlight Pizza" → "porchlight-pizza"; a second "Starbucks" becomes "starbucks-2". */
class SlugTable {
  private readonly slugs: (string | null)[] = [];
  private readonly bySlug = new Map<string, number>();

  constructor(names: (string | undefined)[]) {
    const counts = new Map<string, number>();
    names.forEach((name, index) => {
      if (!name) { this.slugs.push(null); return; }
      const base = slugify(name) || 'place';
      const n = (counts.get(base) ?? 0) + 1;
      counts.set(base, n);
      const slug = n === 1 ? base : `${base}-${n}`;
      this.slugs.push(slug);
      if (!this.bySlug.has(slug)) this.bySlug.set(slug, index);
    });
  }

  slugOf(index: number): string {
    return this.slugs[index] ?? String(index);
  }

  find(slug: string): number {
    return this.bySlug.get(slugify(slug)) ?? this.bySlug.get(slug) ?? -1;
  }
}

export function slugify(name: string): string {
  return name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
