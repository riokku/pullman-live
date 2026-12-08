import type { TransitData } from '../data';
import { decodeTripUpdates, type LiveTripUpdate } from './gtfsRealtime';
import { type Schedule, pullmanNow } from './schedule';

const TRIP_UPDATES_URL: string = import.meta.env.VITE_TRIP_UPDATES_URL ?? 'api/tripupdates';

export interface Arrival {
  tripIndex: number;
  /** seconds from now until the bus arrives (negative: it's due or just left) */
  secondsAway: number;
  /** timetable time, seconds after midnight in Pullman */
  scheduled: number;
  /** true when the time comes from Pullman Transit's live predictions */
  live: boolean;
  /** seconds behind the timetable (negative = early), when live */
  delay?: number;
  /** the bus won't stop here on this trip (stop skipped or trip cancelled) */
  notStopping: boolean;
}

/**
 * Live arrival predictions from Pullman Transit's "trip updates" feed, applied
 * to the timetable. When a trip has no live information, its timetable time is used.
 */
export class Predictions {
  private readonly data: TransitData;
  private readonly schedule: Schedule;
  private byTrip = new Map<string, LiveTripUpdate>();
  /** when predictions were last fetched successfully */
  updated: Date | null = null;

  constructor(data: TransitData, schedule: Schedule) {
    this.data = data;
    this.schedule = schedule;
  }

  /** Fetches the latest predictions. Failures leave the last good ones in place. */
  async refresh(): Promise<void> {
    try {
      const res = await fetch(TRIP_UPDATES_URL, { cache: 'no-store' });
      if (!res.ok) throw new Error(`trip updates ${res.status}`);
      this.use(decodeTripUpdates(new Uint8Array(await res.arrayBuffer())));
      this.updated = new Date();
    } catch (err) {
      console.info('Live arrival predictions unavailable; showing timetable times.', err);
    }
  }

  /** Replaces the current predictions (also used by tests). */
  use(updates: LiveTripUpdate[]): void {
    this.byTrip = new Map(updates.filter((u) => u.tripId).map((u) => [u.tripId!, u]));
  }

  /** The next buses at a stop, soonest first, with live times where Pullman Transit has them. */
  upcomingAt(stopIndex: number, count: number, nowDate = new Date()): Arrival[] {
    const now = pullmanNow(nowDate);
    // Look a little into the past too: a late bus may still be on its way.
    const candidates = this.schedule.arrivalsAt(stopIndex, now, 20 * 60);
    const arrivals = candidates.map(({ tripIndex, timeIndex, seconds }) =>
      this.predict(tripIndex, timeIndex, seconds, now.seconds, nowDate.getTime() / 1000));
    return arrivals
      .filter((a) => a.secondsAway >= -30 || (a.notStopping && a.scheduled >= now.seconds))
      .sort((a, b) => a.secondsAway - b.secondsAway)
      .slice(0, count);
  }

  /** The live (or timetable) arrival of one trip at one of its stops. */
  forTripStop(tripIndex: number, timeIndex: number, nowDate = new Date()): Arrival {
    const scheduled = this.data.trips[tripIndex].times[timeIndex][1];
    return this.predict(tripIndex, timeIndex, scheduled, pullmanNow(nowDate).seconds, nowDate.getTime() / 1000);
  }

  private predict(tripIndex: number, timeIndex: number, scheduled: number, nowSeconds: number, nowUnix: number): Arrival {
    const trip = this.data.trips[tripIndex];
    const fromTimetable: Arrival = { tripIndex, scheduled, secondsAway: scheduled - nowSeconds, live: false, notStopping: false };
    const update = this.byTrip.get(trip.id);
    if (!update) return fromTimetable;
    if (update.cancelled) return { ...fromTimetable, live: true, notStopping: true };

    const midnight = nowUnix - nowSeconds;
    const sequenceOf = (u: LiveTripUpdate['stops'][number]) =>
      u.stopSequence ?? trip.times.find(([stop]) => this.data.stops[stop]?.id === u.stopId)?.[3];
    const target = trip.times[timeIndex][3];
    // The latest update at or before this stop tells us how late the bus is running.
    let best: { u: LiveTripUpdate['stops'][number]; seq: number } | undefined;
    for (const u of update.stops) {
      const seq = sequenceOf(u);
      if (seq === undefined || seq > target) continue;
      if (!best || seq >= best.seq) best = { u, seq };
    }

    if (best && best.seq === target) {
      if (best.u.skipped) return { ...fromTimetable, live: true, notStopping: true };
      const time = best.u.arrivalTime ?? best.u.departureTime;
      const delay = best.u.arrivalDelay ?? best.u.departureDelay ?? (time !== undefined ? time - (midnight + scheduled) : undefined);
      if (delay !== undefined) return { ...fromTimetable, live: true, delay, secondsAway: scheduled + delay - nowSeconds };
    }
    if (best) {
      // Lateness carries forward to later stops until the next update.
      const at = trip.times.find((t) => t[3] === best.seq);
      const time = best.u.departureTime ?? best.u.arrivalTime;
      const delay = best.u.departureDelay ?? best.u.arrivalDelay ?? (time !== undefined && at ? time - (midnight + at[1]) : undefined);
      if (delay !== undefined) return { ...fromTimetable, live: true, delay, secondsAway: scheduled + delay - nowSeconds };
    }
    if (update.delay !== undefined) {
      return { ...fromTimetable, live: true, delay: update.delay, secondsAway: scheduled + update.delay - nowSeconds };
    }
    return fromTimetable;
  }
}
