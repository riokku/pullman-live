import { describe, expect, it } from 'vitest';
import type { TransitData } from '../src/data';
import { decodeTripUpdates } from '../src/transit/gtfsRealtime';
import { Predictions } from '../src/transit/predictions';
import { Schedule } from '../src/transit/schedule';
import { encode } from './protobufWriter';

// Monday 7 Dec 2026, 8:00:00 am in Pullman (16:00 UTC).
const NOW = new Date('2026-12-07T16:00:00Z');
const H8 = 8 * 3600;
const NOW_SECONDS = NOW.getTime() / 1000;

const data: TransitData = {
  publisher: 'test', version: '1', fetched: '2026-12-07',
  routes: [{ id: 'R', name: 'Test', short: 'T', color: '#f00', textColor: '#fff' }],
  shapes: { S: { p: [0, 0, 100, 0], d: [0, 100] } },
  stops: [{ id: 'a', name: 'A', x: 0, z: 0 }, { id: 'b', name: 'B', x: 50, z: 0 }, { id: 'c', name: 'C', x: 100, z: 0 }],
  trips: [
    { id: 't1', route: 'R', service: 'wk', shape: 'S', headsign: 'C', block: '1', times: [[0, H8 + 60, 0, 1], [1, H8 + 300, 50, 2], [2, H8 + 600, 100, 3]] },
    { id: 't2', route: 'R', service: 'wk', shape: 'S', headsign: 'C', block: '1', times: [[0, H8 + 1800, 0, 1], [1, H8 + 2100, 50, 2], [2, H8 + 2400, 100, 3]] },
  ],
  services: [{ id: 'wk', days: [false, true, true, true, true, true, false], start: '20260101', end: '20991231' }],
  exceptions: [],
};

function feed(...tripUpdates: Parameters<typeof encode>[0][]): Uint8Array {
  return encode([
    [1, [[1, '2.0'], [3, NOW_SECONDS]]],
    ...tripUpdates.map((tu, i) => [2, [[1, `e${i}`], [3, tu]]] as Parameters<typeof encode>[0][number]),
  ]);
}

function predictionsWith(bytes: Uint8Array): Predictions {
  const p = new Predictions(data, new Schedule(data));
  p.use(decodeTripUpdates(bytes));
  return p;
}

describe('decodeTripUpdates', () => {
  it('reads trips, stop updates, delays (including early buses) and skipped stops', () => {
    const updates = decodeTripUpdates(feed(
      [[1, [[1, 't1'], [5, 'R']]], [2, [[1, 2], [2, [[1, { int32: -90 }]]], [4, 'b']]], [2, [[1, 3], [5, 1]]], [5, { int32: 240 }]],
    ));
    expect(updates).toEqual([{
      tripId: 't1', routeId: 'R', cancelled: false, delay: 240,
      stops: [
        { stopSequence: 2, stopId: 'b', arrivalDelay: -90, skipped: false },
        { stopSequence: 3, skipped: true },
      ],
    }]);
  });

  it('marks cancelled trips', () => {
    expect(decodeTripUpdates(feed([[1, [[1, 't1'], [4, 3]]]]))[0].cancelled).toBe(true);
  });
});

describe('Predictions', () => {
  it('uses the timetable when there is no live information', () => {
    const [first] = predictionsWith(feed()).upcomingAt(1, 5, NOW);
    expect(first).toMatchObject({ tripIndex: 0, secondsAway: 300, live: false });
  });

  it('uses a predicted arrival time for the stop', () => {
    const arrival = NOW_SECONDS + 420; // 8:07 am
    const [first] = predictionsWith(feed([[1, [[1, 't1']]], [2, [[1, 2], [2, [[2, arrival]]]]]])).upcomingAt(1, 5, NOW);
    expect(first).toMatchObject({ tripIndex: 0, secondsAway: 420, live: true, delay: 120 });
  });

  it('carries lateness forward to later stops', () => {
    const p = predictionsWith(feed([[1, [[1, 't1']]], [2, [[1, 1], [3, [[1, { int32: 300 }]]]]]]));
    expect(p.upcomingAt(2, 1, NOW)[0]).toMatchObject({ secondsAway: 900, live: true, delay: 300 });
  });

  it('keeps showing a late bus whose timetable time has passed', () => {
    // At 8:06 the 8:05 bus is already "due", but it's running 3 minutes late.
    const p = predictionsWith(feed([[1, [[1, 't1']]], [5, { int32: 180 }]]));
    const at806 = new Date(NOW.getTime() + 6 * 60_000);
    expect(p.upcomingAt(1, 1, at806)[0]).toMatchObject({ tripIndex: 0, secondsAway: 120, live: true });
  });

  it('flags skipped stops and cancelled trips', () => {
    expect(predictionsWith(feed([[1, [[1, 't1']]], [2, [[1, 2], [5, 1]]]])).upcomingAt(1, 1, NOW)[0].notStopping).toBe(true);
    expect(predictionsWith(feed([[1, [[1, 't1'], [4, 3]]]])).upcomingAt(1, 1, NOW)[0].notStopping).toBe(true);
  });

  it('matches stop updates by stop id when the sequence is missing', () => {
    const p = predictionsWith(feed([[1, [[1, 't1']]], [2, [[4, 'b'], [2, [[1, { int32: 60 }]]]]]]));
    expect(p.upcomingAt(1, 1, NOW)[0]).toMatchObject({ secondsAway: 360, delay: 60 });
  });
});

describe('Schedule.firstArrivalAfterToday', () => {
  it('finds the first bus on the next service day', () => {
    const schedule = new Schedule(data);
    // Friday evening: the next service day is Monday, three days ahead.
    const fridayNight = new Date('2026-12-12T05:00:00Z');
    expect(schedule.firstArrivalAfterToday(1, fridayNight)).toMatchObject({ daysAhead: 3, weekday: 1, seconds: H8 + 300, tripIndex: 0 });
  });
});
