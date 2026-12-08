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

  /**
   * Today's timetable arrivals at a stop from `lookBack` seconds ago onward,
   * soonest first. `timeIndex` is the stop's position in the trip.
   */
  arrivalsAt(stopIndex: number, now = pullmanNow(), lookBack = 30): { tripIndex: number; timeIndex: number; seconds: number }[] {
    const services = this.activeServices(now.ymd, now.weekday);
    const found: { tripIndex: number; timeIndex: number; seconds: number }[] = [];
    this.data.trips.forEach((trip, tripIndex) => {
      if (!services.has(trip.service)) return;
      trip.times.forEach(([stop, seconds], timeIndex) => {
        if (stop === stopIndex && seconds >= now.seconds - lookBack) found.push({ tripIndex, timeIndex, seconds });
      });
    });
    return found.sort((a, b) => a.seconds - b.seconds);
  }

  /** Each route's last scheduled bus at a stop on the day of `now`, earliest first. */
  lastBusesAt(stopIndex: number, now = pullmanNow()): { routeId: string; tripIndex: number; seconds: number }[] {
    const services = this.activeServices(now.ymd, now.weekday);
    const last = new Map<string, { routeId: string; tripIndex: number; seconds: number }>();
    this.data.trips.forEach((trip, tripIndex) => {
      if (!services.has(trip.service)) return;
      for (const [stop, seconds] of trip.times) {
        if (stop !== stopIndex) continue;
        const known = last.get(trip.route);
        if (!known || seconds > known.seconds) last.set(trip.route, { routeId: trip.route, tripIndex, seconds });
      }
    });
    return [...last.values()].sort((a, b) => a.seconds - b.seconds);
  }

  /**
   * A stop's whole timetable for one day: every time a bus is due, grouped by
   * route, routes in order of their first bus, times earliest first.
   */
  dayTimetable(stopIndex: number, day: { ymd: string; weekday: number }): { routeId: string; times: number[] }[] {
    const services = this.activeServices(day.ymd, day.weekday);
    const byRoute = new Map<string, Set<number>>();
    for (const trip of this.data.trips) {
      if (!services.has(trip.service)) continue;
      for (const [stop, seconds] of trip.times) {
        if (stop !== stopIndex) continue;
        let times = byRoute.get(trip.route);
        if (!times) byRoute.set(trip.route, (times = new Set()));
        times.add(seconds);
      }
    }
    return [...byRoute]
      .map(([routeId, times]) => ({ routeId, times: [...times].sort((a, b) => a - b) }))
      .sort((a, b) => a.times[0] - b.times[0]);
  }

  /** The next scheduled arrivals at a stop today, soonest first. */
  nextArrivals(stopIndex: number, count: number, now = pullmanNow()): { tripIndex: number; seconds: number }[] {
    return this.arrivalsAt(stopIndex, now).slice(0, count).map(({ tripIndex, seconds }) => ({ tripIndex, seconds }));
  }

  /**
   * The first bus at a stop on a later day (within a week), e.g. for
   * "First bus tomorrow at 7:05 am" once today's service has ended.
   */
  firstArrivalAfterToday(stopIndex: number, nowDate = new Date()): { daysAhead: number; weekday: number; seconds: number; tripIndex: number } | null {
    for (let daysAhead = 1; daysAhead <= 7; daysAhead++) {
      const day = pullmanNow(new Date(nowDate.getTime() + daysAhead * 86_400_000));
      const first = this.arrivalsAt(stopIndex, { ...day, seconds: 0 }, 0)[0];
      if (first) return { daysAhead, weekday: day.weekday, seconds: first.seconds, tripIndex: first.tripIndex };
    }
    return null;
  }

  /** For a stop whose buses are done for today: did any run today, and when is the next one? */
  laterService(stopIndex: number, nowDate = new Date()): { ranToday: boolean; next: ReturnType<Schedule['firstArrivalAfterToday']> } {
    const today = pullmanNow(nowDate);
    return {
      ranToday: this.lastBusesAt(stopIndex, today).length > 0,
      next: this.firstArrivalAfterToday(stopIndex, nowDate),
    };
  }

  /** A route's service on one day: first and last bus, and how often it comes. Null if it doesn't run. */
  routeDay(routeId: string, day: { ymd: string; weekday: number }): RouteDay | null {
    const services = this.activeServices(day.ymd, day.weekday);
    const trips = this.data.trips.filter((t) => t.route === routeId && services.has(t.service));
    if (!trips.length) return null;
    const starts = trips.map((t) => t.times[0][1]).sort((a, b) => a - b);
    const gaps: number[] = [];
    for (let i = 1; i < starts.length; i++) if (starts[i] > starts[i - 1]) gaps.push(starts[i] - starts[i - 1]);
    gaps.sort((a, b) => a - b);
    return {
      trips: trips.length,
      first: starts[0],
      last: Math.max(...trips.map((t) => t.times[t.times.length - 1][1])),
      everyMinutes: gaps.length ? Math.round(gaps[gaps.length >> 1] / 60) : undefined,
    };
  }

  /** The next day (after today) a route runs, and when its first bus leaves. */
  nextRouteDay(routeId: string, nowDate = new Date()): { daysAhead: number; weekday: number; first: number } | null {
    for (let daysAhead = 1; daysAhead <= 7; daysAhead++) {
      const day = pullmanNow(new Date(nowDate.getTime() + daysAhead * 86_400_000));
      const service = this.routeDay(routeId, day);
      if (service) return { daysAhead, weekday: day.weekday, first: service.first };
    }
    return null;
  }

  /**
   * Whether a route is running now (counting the 15 minutes before its first
   * bus), and if not, when its next bus is: later today (daysAhead 0) or on a
   * later day.
   */
  routeStatus(routeId: string, nowDate = new Date(), lead = 15 * 60): { running: boolean; next: { daysAhead: number; weekday: number; first: number } | null } {
    const now = pullmanNow(nowDate);
    const today = this.routeDay(routeId, now);
    if (today && now.seconds >= today.first - lead && now.seconds <= today.last) return { running: true, next: null };
    if (today && now.seconds < today.first) return { running: false, next: { daysAhead: 0, weekday: now.weekday, first: today.first } };
    return { running: false, next: this.nextRouteDay(routeId, nowDate) };
  }

  /** A route's stops in the order a bus visits them (from its longest trip). */
  routeStops(routeId: string): number[] {
    let longest: number[] = [];
    for (const t of this.data.trips) {
      if (t.route === routeId && t.times.length > longest.length) longest = t.times.map(([stop]) => stop);
    }
    return longest.filter((stop, i) => stop !== longest[i - 1]);
  }
}

export interface RouteDay {
  trips: number;
  /** first departure and last arrival, seconds after midnight */
  first: number;
  last: number;
  /** typical minutes between buses */
  everyMinutes?: number;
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
/**
 * How many stops a bus still has to call at before it reaches stop
 * `timeIndex` of its trip: 0 means that stop is next. Null when the bus is
 * already there or past it, or the timetable has no distances.
 */
export function stopsBetween(times: [number, number, number, number][], distance: number, timeIndex: number, atStop = 15): number | null {
  if (!times[timeIndex] || times.some((t) => t[2] < 0)) return null;
  if (times[timeIndex][2] <= distance + atStop) return null;
  let between = 0;
  for (let i = 0; i < timeIndex; i++) if (times[i][2] > distance + atStop) between++;
  return between;
}

/**
 * The stops a bus still has ahead of it on its trip, as positions in
 * `trip.times`, from how far along its route line it is. A stop the bus is
 * pulling up to (within `atStop` metres) still counts. Null when the trip's
 * stops have no known distances along the line, so the caller falls back to times.
 */
export function stopsAhead(times: [number, number, number, number][], distance: number, count: number, atStop = 15): number[] | null {
  if (!times.length || times.some((t) => t[2] < 0)) return null;
  const ahead: number[] = [];
  for (let i = 0; i < times.length && ahead.length < count; i++) {
    if (times[i][2] >= distance - atStop) ahead.push(i);
  }
  return ahead;
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * What a stop list says once a stop's buses are done for the day:
 * "No more buses today. First bus tomorrow at 7:05 am."
 */
export function noBusesWords(ranToday: boolean, next: { daysAhead: number; weekday: number; seconds: number } | null): string {
  const today = ranToday ? 'No more buses today.' : 'No buses today.';
  if (!next) return `${today} None this week.`;
  return `${today} First bus ${next.daysAhead === 1 ? 'tomorrow' : WEEKDAYS[next.weekday]} at ${clockTime(next.seconds)}.`;
}

export function clockTime(seconds: number): string {
  const h = Math.floor(seconds / 3600) % 24, m = Math.floor((seconds % 3600) / 60);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
