import type { TransitData } from '../data';
import { decodeAlerts, type ServiceAlert } from './gtfsRealtime';

const ALERTS_URL: string = import.meta.env.VITE_ALERTS_URL ?? 'api/alerts';

/** Effects worth a word on the card, from the GTFS Realtime spec. */
const EFFECTS: Record<number, string> = {
  1: 'No service', 2: 'Reduced service', 3: 'Delays', 4: 'Detour', 5: 'Extra service',
  6: 'Changed service', 9: 'Stop moved', 11: 'Accessibility issue',
};

/** How an alert relates to a stop. */
export type StopAlertReason = 'stop' | 'route' | 'mentioned';

/**
 * Pullman Transit's service alerts, and which stops and routes they affect.
 *
 * Pullman Transit often marks an alert as being about all buses but names the
 * affected stops in its text ("Porch Light Pizza and Neill Library will be
 * closed"), so stops whose names appear in the text count as affected too.
 */
export class ServiceAlerts {
  private readonly data: TransitData;
  private readonly namePatterns: (RegExp | null)[];
  all: ServiceAlert[] = [];
  /** when alerts were last fetched successfully */
  updated: Date | null = null;
  onChange?: () => void;

  constructor(data: TransitData) {
    this.data = data;
    // Short names like "Main" could match by accident; real stop names are longer.
    this.namePatterns = data.stops.map((s) =>
      s.name.length >= 6 ? new RegExp(`(^|\\W)${escapeRegExp(s.name)}(\\W|$)`, 'i') : null);
  }

  start(): void {
    void this.refresh();
    setInterval(() => { if (!document.hidden) void this.refresh(); }, 2 * 60_000);
  }

  async refresh(): Promise<void> {
    try {
      const res = await fetch(ALERTS_URL, { cache: 'no-store' });
      if (!res.ok) throw new Error(`alerts ${res.status}`);
      this.use(decodeAlerts(new Uint8Array(await res.arrayBuffer())));
      this.updated = new Date();
    } catch (err) {
      console.info('Service alerts unavailable.', err);
    }
  }

  /** Replaces the current alerts (also used by tests). */
  use(alerts: ServiceAlert[]): void {
    this.all = alerts.filter((a) => a.header || a.description);
    this.onChange?.();
  }

  /** Alerts in effect now: within one of their periods, or with no periods at all. */
  active(now = Date.now() / 1000): ServiceAlert[] {
    return this.all.filter((a) => a.periods.length === 0
      || a.periods.some((p) => (p.start ?? -Infinity) <= now && now <= (p.end ?? Infinity)));
  }

  /** Active alerts that concern a stop, and why: the stop itself, one of its routes, or named in the text. */
  forStop(stopIndex: number, routeIds: string[], now?: number): { alert: ServiceAlert; reason: StopAlertReason }[] {
    const stop = this.data.stops[stopIndex];
    const result: { alert: ServiceAlert; reason: StopAlertReason }[] = [];
    for (const alert of this.active(now)) {
      if (alert.stops.includes(stop.id)) result.push({ alert, reason: 'stop' });
      else if (this.mentions(alert, stopIndex)) result.push({ alert, reason: 'mentioned' });
      else if (alert.routes.some((r) => routeIds.includes(r))) result.push({ alert, reason: 'route' });
    }
    return result;
  }

  /** Active alerts about every bus, rather than particular routes or stops. */
  general(now?: number): ServiceAlert[] {
    return this.active(now).filter((a) => a.routes.length === 0 && a.stops.length === 0 && a.trips.length === 0);
  }

  /** Stops an active alert names, by id or in its text. */
  affectedStops(now?: number): Set<number> {
    const stops = new Set<number>();
    const active = this.active(now);
    this.data.stops.forEach((stop, i) => {
      if (active.some((a) => a.stops.includes(stop.id) || this.mentions(a, i))) stops.add(i);
    });
    return stops;
  }

  /** Routes an active alert names. */
  affectedRoutes(now?: number): Set<string> {
    return new Set(this.active(now).flatMap((a) => a.routes));
  }

  private mentions(alert: ServiceAlert, stopIndex: number): boolean {
    const pattern = this.namePatterns[stopIndex];
    return !!pattern && (pattern.test(alert.header) || pattern.test(alert.description));
  }
}

/** "Detour", "No service" and so on, when Pullman Transit says. */
export function effectLabel(alert: ServiceAlert): string | undefined {
  return alert.effect !== undefined ? EFFECTS[alert.effect] : undefined;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
