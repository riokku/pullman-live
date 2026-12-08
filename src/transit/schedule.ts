import type { TransitData } from '../data';

/** The current date and time in Pullman (Pacific time), whatever the viewer's clock zone is. */
export function pullmanNow(date = new Date()): { ymd: string; weekday: number; seconds: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    weekday: 'short', hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  const seconds = Number(get('hour')) * 3600 + Number(get('minute')) * 60 + Number(get('second')) + date.getMilliseconds() / 1000;
  return { ymd: `${get('year')}${get('month')}${get('day')}`, weekday, seconds };
}

export interface ScheduledBus {
  tripIndex: number;
  /** distance along the trip's route shape, in the shape's own units (meters) */
  distance: number;
}

/** Answers schedule questions: which buses should be out now, and when buses reach a stop. */
export class Schedule {
  private readonly data: TransitData;

  constructor(data: TransitData) {
    this.data = data;
  }

  /** Service ids running on a given day (YYYYMMDD, weekday 0 = Sunday). */
  activeServices(ymd: string, weekday: number): Set<string> {
    const active = new Set<string>();
    for (const s of this.data.services) {
      if (s.days[weekday] && s.start <= ymd && ymd <= s.end) active.add(s.id);
    }
    for (const e of this.data.exceptions) {
      if (e.date !== ymd) continue;
      if (e.added) active.add(e.service);
      else active.delete(e.service);
    }
    return active;
  }

  /** Where each bus should be right now according to the timetable. */
  busesAt(now = pullmanNow()): ScheduledBus[] {
    const services = this.activeServices(now.ymd, now.weekday);
    const buses: ScheduledBus[] = [];
    this.data.trips.forEach((trip, tripIndex) => {
      if (!services.has(trip.service)) return;
      const times = trip.times;
      if (now.seconds < times[0][1] || now.seconds > times[times.length - 1][1]) return;
      for (let i = 0; i < times.length - 1; i++) {
        const [, t0, d0] = times[i];
        const [, t1, d1] = times[i + 1];
        if (now.seconds >= t0 && now.seconds <= t1) {
          const f = t1 > t0 ? (now.seconds - t0) / (t1 - t0) : 0;
          buses.push({ tripIndex, distance: d0 + (d1 - d0) * f });
          return;
        }
      }
    });
    return buses;
  }

  /** The next scheduled arrivals at a stop today, soonest first. */
  nextArrivals(stopIndex: number, count: number, now = pullmanNow()): { tripIndex: number; seconds: number }[] {
    const services = this.activeServices(now.ymd, now.weekday);
    const found: { tripIndex: number; seconds: number }[] = [];
    this.data.trips.forEach((trip, tripIndex) => {
      if (!services.has(trip.service)) return;
      for (const [stop, seconds] of trip.times) {
        if (stop === stopIndex && seconds >= now.seconds - 30) found.push({ tripIndex, seconds });
      }
    });
    return found.sort((a, b) => a.seconds - b.seconds).slice(0, count);
  }
}

/** Point and heading at a distance along a route shape. */
export function pointAlong(shape: { p: number[]; d: number[] }, distance: number): { x: number; z: number; dx: number; dz: number } {
  const { p, d } = shape;
  let lo = 0, hi = d.length - 1;
  if (distance <= d[0]) hi = 1;
  else if (distance >= d[hi]) lo = hi - 1;
  else {
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (d[mid] <= distance) lo = mid;
      else hi = mid;
    }
  }
  const span = d[hi] - d[lo];
  const f = span > 0 ? Math.min(Math.max((distance - d[lo]) / span, 0), 1) : 0;
  const x0 = p[lo * 2], z0 = p[lo * 2 + 1], x1 = p[hi * 2], z1 = p[hi * 2 + 1];
  const len = Math.hypot(x1 - x0, z1 - z0) || 1;
  return { x: x0 + (x1 - x0) * f, z: z0 + (z1 - z0) * f, dx: (x1 - x0) / len, dz: (z1 - z0) / len };
}

/** "8:05 pm" from seconds after midnight. */
export function clockTime(seconds: number): string {
  const h = Math.floor(seconds / 3600) % 24, m = Math.floor((seconds % 3600) / 60);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
