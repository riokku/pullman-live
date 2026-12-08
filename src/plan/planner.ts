import type { TransitData } from '../data';
import { type Schedule, pullmanNow } from '../transit/schedule';
import { type StreetGraph, WALK_SPEED, type WalkStep } from './streets';

/** Furthest we'll suggest walking to or from a stop. */
const MAX_WALK_METRES = 1200;
/** Furthest we'll suggest walking between stops to change buses. */
const MAX_TRANSFER_METRES = 400;
/** Time to allow for getting off one bus and onto another. */
const TRANSFER_SECONDS = 60;
/** Walking the whole way is offered when it's at most this far. */
const MAX_WALK_ONLY_METRES = 3000;

export interface Point { x: number; z: number }

export type Leg =
  | { kind: 'walk'; from: Point; to: Point; seconds: number; metres: number; start: number; end: number; points: number[]; steps: WalkStep[] }
  | { kind: 'bus'; tripIndex: number; boardIndex: number; alightIndex: number; start: number; end: number };

export interface Journey {
  /** when to leave the starting point, seconds after midnight */
  leave: number;
  arrive: number;
  legs: Leg[];
}

interface Connection {
  trip: number;
  /** index into the trip's times */
  index: number;
  from: number;
  to: number;
  dep: number;
  arr: number;
}

type Arrival =
  | { kind: 'access' }
  | { kind: 'bus'; board: number; alight: number }
  | { kind: 'transfer'; from: number; seconds: number };

/**
 * Finds bus trips between two points: walk to a stop, ride (changing buses if
 * that's faster), walk to the destination. Uses the timetable of the day asked about.
 */
export class TripPlanner {
  private readonly data: TransitData;
  private readonly schedule: Schedule;
  private readonly streets: StreetGraph;
  private readonly transfers: [number, number][][];
  private connectionsFor = { ymd: '', list: [] as Connection[] };

  constructor(data: TransitData, schedule: Schedule, streets: StreetGraph) {
    this.data = data;
    this.schedule = schedule;
    this.streets = streets;
    // Stops close enough to walk between when changing buses.
    this.transfers = data.stops.map((a, i) => data.stops.flatMap((b, j) => {
      const metres = Math.hypot(a.x - b.x, a.z - b.z) * 1.25;
      return i !== j && metres <= MAX_TRANSFER_METRES ? [[j, Math.round(metres / WALK_SPEED)] as [number, number]] : [];
    }));
  }

  /**
   * Up to `count` ways to make the trip.
   * `leaveAt` finds the earliest arrivals leaving then; `arriveBy` the latest departures that make it in time.
   */
  plan(from: Point, to: Point, when: { leaveAt?: Date; arriveBy?: Date }, count = 3): Journey[] {
    const date = when.arriveBy ?? when.leaveAt ?? new Date();
    const day = pullmanNow(date);
    const connections = this.connections(day);
    const access = this.streets.walkFrom(from.x, from.z, MAX_WALK_METRES);
    const egress = this.streets.walkFrom(to.x, to.z, MAX_WALK_METRES);
    const accessSeconds = this.data.stops.map((s) => access.metresTo(s.x, s.z) / WALK_SPEED);
    const egressSeconds = this.data.stops.map((s) => egress.metresTo(s.x, s.z) / WALK_SPEED);
    const search = (t: number) => this.earliest(connections, t, accessSeconds, egressSeconds);

    const results: { leave: number; arrive: number; rides: RawLeg[] }[] = [];
    if (when.arriveBy) {
      let latest = day.seconds;
      for (let n = 0; n < count; n++) {
        const best = this.latestDeparture(search, latest, day.seconds - 3 * 3600);
        if (!best) break;
        results.push(best);
        latest = best.arrive - 60;
      }
    } else {
      // Each option arrives later than the one before; for each, leave as late as still gets there then
      // (so the same bus caught a stop further on isn't offered twice, and there's less waiting around).
      let t = day.seconds, lastArrive = -Infinity;
      for (let attempts = 0; results.length < count && attempts < 12; attempts++) {
        const first = search(t);
        if (!first) break;
        if (first.arrive > lastArrive + 30) {
          const best = this.latestDeparture(search, first.arrive, first.leave) ?? first;
          results.push(best);
          lastArrive = best.arrive;
          t = best.leave + 60;
        } else t = first.leave + 60;
      }
    }

    const journeys = results.map((r) => this.describe(r, from, to, access, egress));
    // Walking the whole way, if that's reasonable.
    const walkMetres = access.metresTo(to.x, to.z);
    if (walkMetres <= MAX_WALK_ONLY_METRES) {
      const seconds = walkMetres / WALK_SPEED;
      const leave = when.arriveBy ? day.seconds - seconds : day.seconds;
      const route = access.routeTo(to.x, to.z);
      const walk: Journey = {
        leave, arrive: leave + seconds,
        legs: [{ kind: 'walk', from, to, seconds, metres: walkMetres, start: leave, end: leave + seconds, points: route.points, steps: route.steps }],
      };
      // Keep bus options only when they get there sooner than walking.
      const faster = journeys.filter((j) => (when.arriveBy ? j.leave > walk.leave : j.arrive < walk.arrive));
      return [...faster, walk].sort((a, b) => (when.arriveBy ? b.leave - a.leave : a.arrive - b.arrive)).slice(0, count);
    }
    return journeys;
  }

  /** Every bus hop (stop to next stop) on a day, in departure order. */
  private connections(day: { ymd: string; weekday: number }): Connection[] {
    if (this.connectionsFor.ymd === day.ymd) return this.connectionsFor.list;
    const services = this.schedule.activeServices(day.ymd, day.weekday);
    const list: Connection[] = [];
    this.data.trips.forEach((trip, t) => {
      if (!services.has(trip.service)) return;
      for (let i = 0; i + 1 < trip.times.length; i++) {
        const [from, dep] = trip.times[i], [to, arr] = trip.times[i + 1];
        list.push({ trip: t, index: i, from, to, dep, arr });
      }
    });
    list.sort((a, b) => a.dep - b.dep || a.arr - b.arr);
    this.connectionsFor = { ymd: day.ymd, list };
    return list;
  }

  /** Earliest arrival leaving the start at `t` (Connection Scan). */
  private earliest(connections: Connection[], t: number, access: number[], egress: number[]): { leave: number; arrive: number; rides: RawLeg[] } | null {
    const stops = this.data.stops.length;
    const best = new Float64Array(stops).fill(Infinity);
    const how: (Arrival | undefined)[] = new Array(stops);
    const boarded = new Int32Array(this.data.trips.length).fill(-1);
    for (let s = 0; s < stops; s++) {
      if (access[s] < Infinity) {
        best[s] = t + access[s];
        how[s] = { kind: 'access' };
      }
    }
    let target = Infinity, targetStop = -1;
    let lo = 0, hi = connections.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (connections[mid].dep < t) lo = mid + 1;
      else hi = mid;
    }
    for (let c = lo; c < connections.length; c++) {
      const conn = connections[c];
      if (conn.dep > target) break;
      if (boarded[conn.trip] < 0) {
        const ready = best[conn.from] + (how[conn.from]?.kind === 'access' ? 0 : TRANSFER_SECONDS);
        if (ready <= conn.dep) boarded[conn.trip] = c;
      }
      if (boarded[conn.trip] < 0 || conn.arr >= best[conn.to]) continue;
      best[conn.to] = conn.arr;
      how[conn.to] = { kind: 'bus', board: boarded[conn.trip], alight: c };
      if (conn.arr + egress[conn.to] < target) { target = conn.arr + egress[conn.to]; targetStop = conn.to; }
      for (const [next, seconds] of this.transfers[conn.to]) {
        if (conn.arr + seconds < best[next]) {
          best[next] = conn.arr + seconds;
          how[next] = { kind: 'transfer', from: conn.to, seconds };
          if (best[next] + egress[next] < target) { target = best[next] + egress[next]; targetStop = next; }
        }
      }
    }
    if (targetStop < 0) return null;

    // Walk back from the last stop to the first, collecting the rides and walks between.
    const rides: RawLeg[] = [];
    let stop = targetStop;
    for (let guard = 0; guard < 20; guard++) {
      const h = how[stop];
      if (!h || h.kind === 'access') break;
      if (h.kind === 'transfer') {
        rides.unshift({ kind: 'transfer', from: h.from, to: stop, seconds: h.seconds });
        stop = h.from;
      } else {
        const board = connections[h.board], alight = connections[h.alight];
        rides.unshift({ kind: 'ride', trip: board.trip, boardIndex: board.index, alightIndex: alight.index + 1 });
        stop = board.from;
      }
    }
    const first = rides.find((r) => r.kind === 'ride');
    if (!first || first.kind !== 'ride') return null;
    const firstStop = this.data.trips[first.trip].times[first.boardIndex][0];
    const firstDep = this.data.trips[first.trip].times[first.boardIndex][1];
    return { leave: firstDep - access[firstStop], arrive: target, rides: [{ kind: 'access', stop: firstStop }, ...rides, { kind: 'egress', stop: targetStop }] };
  }

  /** The latest departure that still arrives by `deadline` (searching back as far as `earliest`). */
  private latestDeparture(
    search: (t: number) => { leave: number; arrive: number; rides: RawLeg[] } | null,
    deadline: number,
    earliest: number,
  ): { leave: number; arrive: number; rides: RawLeg[] } | null {
    let lo = earliest, hi = deadline, best: { leave: number; arrive: number; rides: RawLeg[] } | null = null;
    // Arrival never gets earlier by leaving later, so halve the window each time.
    while (hi - lo > 30) {
      const mid = (lo + hi) / 2;
      const r = search(mid);
      if (r && r.arrive <= deadline) { best = r; lo = mid; } else hi = mid;
    }
    return best;
  }

  /** Turns a raw search result into legs with times and walking routes. */
  private describe(r: { leave: number; arrive: number; rides: RawLeg[] }, from: Point, to: Point, access: ReturnType<StreetGraph['walkFrom']>, egress: ReturnType<StreetGraph['walkFrom']>): Journey {
    const stops = this.data.stops;
    const legs: Leg[] = [];
    let clock = r.leave;
    for (const raw of r.rides) {
      if (raw.kind === 'access') {
        const s = stops[raw.stop];
        const route = access.routeTo(s.x, s.z);
        const seconds = route.metres / WALK_SPEED;
        if (route.metres > 15) legs.push({ kind: 'walk', from, to: s, seconds, metres: route.metres, start: clock, end: clock + seconds, points: route.points, steps: route.steps });
        clock += seconds;
      } else if (raw.kind === 'ride') {
        const times = this.data.trips[raw.trip].times;
        legs.push({ kind: 'bus', tripIndex: raw.trip, boardIndex: raw.boardIndex, alightIndex: raw.alightIndex, start: times[raw.boardIndex][1], end: times[raw.alightIndex][1] });
        clock = times[raw.alightIndex][1];
      } else if (raw.kind === 'transfer') {
        const a = stops[raw.from], b = stops[raw.to];
        const metres = raw.seconds * WALK_SPEED;
        legs.push({ kind: 'walk', from: a, to: b, seconds: raw.seconds, metres, start: clock, end: clock + raw.seconds, points: [a.x, a.z, b.x, b.z], steps: [{ metres }] });
        clock += raw.seconds;
      } else {
        const s = stops[raw.stop];
        // The egress tree grows out from the destination, so reverse its route.
        const route = egress.routeTo(s.x, s.z);
        const points: number[] = [];
        for (let i = route.points.length - 2; i >= 0; i -= 2) points.push(route.points[i], route.points[i + 1]);
        const seconds = route.metres / WALK_SPEED;
        if (route.metres > 15) legs.push({ kind: 'walk', from: s, to, seconds, metres: route.metres, start: clock, end: clock + seconds, points, steps: [...route.steps].reverse() });
      }
    }
    return { leave: r.leave, arrive: r.arrive, legs };
  }
}

type RawLeg =
  | { kind: 'access'; stop: number }
  | { kind: 'egress'; stop: number }
  | { kind: 'ride'; trip: number; boardIndex: number; alightIndex: number }
  | { kind: 'transfer'; from: number; to: number; seconds: number };
