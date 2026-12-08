import { describe, expect, it } from 'vitest';
import type { TransitData } from '../src/data';
import { Schedule, clockTime, noBusesWords, pointAlong, pullmanNow, stopsAhead, stopsBetween } from '../src/transit/schedule';

const data: TransitData = {
  publisher: 'test', version: '1', fetched: '2026-12-07',
  routes: [{ id: 'R', name: 'Test', short: 'T', color: '#f00', textColor: '#fff' }],
  shapes: { S: { p: [0, 0, 100, 0, 100, 100], d: [0, 100, 200] } },
  stops: [{ id: 'a', name: 'A', x: 0, z: 0 }, { id: 'b', name: 'B', x: 100, z: 0 }, { id: 'c', name: 'C', x: 100, z: 100 }],
  trips: [{ id: 't1', route: 'R', service: 'weekday', shape: 'S', headsign: 'C', block: 'b1', times: [[0, 8 * 3600, 0, 0], [1, 8 * 3600 + 60, 100, 1], [2, 8 * 3600 + 180, 200, 2]] }],
  services: [{ id: 'weekday', days: [false, true, true, true, true, true, false], start: '20260101', end: '20991231' }],
  exceptions: [{ service: 'weekday', date: '20261225', added: false }],
};

describe('Schedule', () => {
  const schedule = new Schedule(data);
  const monday = (seconds: number) => ({ ymd: '20261207', weekday: 1, seconds });

  it('places a bus part-way between stops', () => {
    expect(schedule.busesAt(monday(8 * 3600 + 30))).toEqual([{ tripIndex: 0, distance: 50 }]);
    expect(schedule.busesAt(monday(8 * 3600 + 120))).toEqual([{ tripIndex: 0, distance: 150 }]);
  });

  it('has no buses outside the trip, at weekends or on holidays', () => {
    expect(schedule.busesAt(monday(7 * 3600))).toEqual([]);
    expect(schedule.busesAt({ ymd: '20261212', weekday: 6, seconds: 8 * 3600 + 30 })).toEqual([]);
    expect(schedule.busesAt({ ymd: '20261225', weekday: 5, seconds: 8 * 3600 + 30 })).toEqual([]);
  });

  it('lists upcoming arrivals at a stop', () => {
    expect(schedule.nextArrivals(2, 3, monday(8 * 3600))).toEqual([{ tripIndex: 0, seconds: 8 * 3600 + 180 }]);
    expect(schedule.nextArrivals(0, 3, monday(9 * 3600))).toEqual([]);
  });
});

describe('pointAlong', () => {
  it('finds the point and direction at a distance along a path', () => {
    expect(pointAlong(data.shapes.S, 150)).toEqual({ x: 100, z: 50, dx: 0, dz: 1 });
    expect(pointAlong(data.shapes.S, -10)).toMatchObject({ x: 0, z: 0 });
  });
});

describe('time helpers', () => {
  it('formats clock times', () => {
    expect(clockTime(0)).toBe('12:00 am');
    expect(clockTime(13 * 3600 + 5 * 60)).toBe('1:05 pm');
  });

  it('says when the first bus comes once today’s have gone', () => {
    expect(noBusesWords(true, { daysAhead: 1, weekday: 3, seconds: 6 * 3600 + 53 * 60 })).toBe('No more buses today. First bus tomorrow at 6:53 am.');
    expect(noBusesWords(false, { daysAhead: 2, weekday: 1, seconds: 7 * 3600 })).toBe('No buses today. First bus Monday at 7:00 am.');
    expect(noBusesWords(true, null)).toBe('No more buses today. None this week.');
  });

  it('reads the time in Pullman, not the viewer’s time zone', () => {
    // 04:37 UTC on 8 Dec is 8:37 pm on Monday 7 Dec in Pullman.
    const now = pullmanNow(new Date('2026-12-08T04:37:00Z'));
    expect(now).toMatchObject({ ymd: '20261207', weekday: 1 });
    expect(Math.round(now.seconds)).toBe(20 * 3600 + 37 * 60);
  });
});

describe('route service', () => {
  const day = { ymd: '20261207', weekday: 1 }; // a Monday
  const routeData: TransitData = {
    publisher: 't', version: '1', fetched: '2026-12-07',
    routes: [{ id: 'R', name: 'Test', short: 'T', color: '#f00', textColor: '#fff' }],
    shapes: {},
    stops: [{ id: 'a', name: 'A', x: 0, z: 0 }, { id: 'b', name: 'B', x: 0, z: 0 }, { id: 'c', name: 'C', x: 0, z: 0 }],
    trips: [0, 1, 2, 3].map((i) => ({
      id: `t${i}`, route: 'R', service: 'wk', shape: 'S', headsign: 'Loop', block: '1',
      times: [[0, 25200 + i * 1800, 0, 1], [1, 25500 + i * 1800, 50, 2], ...(i === 0 ? [[2, 25800, 90, 3]] : [])] as [number, number, number, number][],
    })),
    services: [{ id: 'wk', days: [false, true, true, true, true, true, false], start: '20260101', end: '20991231' }],
    exceptions: [],
  };
  const schedule = new Schedule(routeData);

  it('gives first and last bus and how often it comes', () => {
    expect(schedule.routeDay('R', day)).toEqual({ trips: 4, first: 25200, last: 25500 + 3 * 1800, everyMinutes: 30 });
  });

  it("finds each route's last bus at a stop", () => {
    expect(schedule.lastBusesAt(1, { ...day, seconds: 0 })).toEqual([{ routeId: 'R', tripIndex: 3, seconds: 25500 + 3 * 1800 }]);
    expect(schedule.lastBusesAt(2, { ...day, seconds: 0 })).toEqual([{ routeId: 'R', tripIndex: 0, seconds: 25800 }]);
    expect(schedule.lastBusesAt(1, { ymd: '20261213', weekday: 0, seconds: 0 })).toEqual([]);
  });

  it("says when a route doesn't run, and when it runs next", () => {
    expect(schedule.routeDay('R', { ymd: '20261213', weekday: 0 })).toBeNull();
    // Saturday 12 Dec, 10 am in Pullman: next is Monday.
    expect(schedule.nextRouteDay('R', new Date('2026-12-12T18:00:00Z'))).toEqual({ daysAhead: 2, weekday: 1, first: 25200 });
  });

  it("lists a stop's whole day, grouped by route", () => {
    const twoRoutes = new Schedule({
      ...routeData,
      routes: [...routeData.routes, { id: 'Q', name: 'Other', short: 'O', color: '#00f', textColor: '#fff' }],
      trips: [
        ...routeData.trips,
        // An earlier route, plus a second trip at the same minute that shouldn't show twice.
        { id: 'q1', route: 'Q', service: 'wk', shape: 'S', headsign: 'Loop', block: '2', times: [[1, 21600, 0, 1]] },
        { id: 'q2', route: 'Q', service: 'wk', shape: 'S', headsign: 'Loop', block: '3', times: [[1, 21600, 0, 1]] },
      ],
    });
    expect(twoRoutes.dayTimetable(1, day)).toEqual([
      { routeId: 'Q', times: [21600] },
      { routeId: 'R', times: [25500, 27300, 29100, 30900] },
    ]);
    expect(twoRoutes.dayTimetable(2, day)).toEqual([{ routeId: 'R', times: [25800] }]);
    expect(twoRoutes.dayTimetable(1, { ymd: '20261213', weekday: 0 })).toEqual([]);
  });

  it('knows whether a stop had buses today and when the next one comes', () => {
    // Monday 7 Dec, 9 pm in Pullman: buses ran today, next is Tuesday morning.
    expect(schedule.laterService(1, new Date('2026-12-08T05:00:00Z'))).toEqual({ ranToday: true, next: { daysAhead: 1, weekday: 2, seconds: 25500, tripIndex: 0 } });
    // Sunday 13 Dec, noon: none today, next is Monday.
    expect(schedule.laterService(1, new Date('2026-12-13T20:00:00Z'))).toMatchObject({ ranToday: false, next: { daysAhead: 1, weekday: 1 } });
  });

  it('knows whether a route is running now, and when it runs next', () => {
    // Monday 7 Dec in Pullman: buses from 7:00 to 8:35 am.
    expect(schedule.routeStatus('R', new Date('2026-12-07T15:30:00Z'))).toEqual({ running: true, next: null }); // 7:30 am
    expect(schedule.routeStatus('R', new Date('2026-12-07T14:50:00Z'))).toEqual({ running: true, next: null }); // 6:50, just before the first
    expect(schedule.routeStatus('R', new Date('2026-12-07T13:00:00Z'))).toEqual({ running: false, next: { daysAhead: 0, weekday: 1, first: 25200 } }); // 5 am
    expect(schedule.routeStatus('R', new Date('2026-12-07T20:00:00Z'))).toEqual({ running: false, next: { daysAhead: 1, weekday: 2, first: 25200 } }); // noon
    expect(schedule.routeStatus('R', new Date('2026-12-12T18:00:00Z'))).toEqual({ running: false, next: { daysAhead: 2, weekday: 1, first: 25200 } }); // Saturday
  });

  it('lists stops in order from the longest trip', () => {
    expect(schedule.routeStops('R')).toEqual([0, 1, 2]);
  });
});

describe('stopsAhead', () => {
  const times: [number, number, number, number][] = [[0, 100, 0, 1], [1, 200, 400, 2], [2, 300, 900, 3], [3, 400, 1500, 4]];

  it('lists the stops past where the bus is', () => {
    expect(stopsAhead(times, 500, 5)).toEqual([2, 3]);
    expect(stopsAhead(times, 0, 2)).toEqual([0, 1]);
  });

  it('still counts a stop the bus is pulling up to', () => {
    expect(stopsAhead(times, 890, 5)).toEqual([2, 3]);
    expect(stopsAhead(times, 920, 5)).toEqual([3]);
  });

  it('is empty at the end of the run', () => {
    expect(stopsAhead(times, 1600, 5)).toEqual([]);
  });

  it('gives up when the timetable has no distances', () => {
    expect(stopsAhead([[0, 100, -1, 1], [1, 200, 400, 2]], 50, 5)).toBeNull();
  });
});

describe('stopsBetween', () => {
  const times: [number, number, number, number][] = [[0, 100, 0, 1], [1, 200, 400, 2], [2, 300, 900, 3], [3, 400, 1500, 4]];

  it('counts the stops a bus calls at before the one you are waiting at', () => {
    expect(stopsBetween(times, 0, 3)).toBe(2); // sitting at the first stop: two more, then yours
    expect(stopsBetween(times, 450, 3)).toBe(1);
    expect(stopsBetween(times, 1000, 3)).toBe(0); // yours is next
  });

  it('gives nothing once the bus is at your stop or past it', () => {
    expect(stopsBetween(times, 1495, 3)).toBeNull();
    expect(stopsBetween(times, 1000, 1)).toBeNull();
    expect(stopsBetween([[0, 1, -1, 1], [1, 2, -1, 2]], 0, 1)).toBeNull();
  });
});
