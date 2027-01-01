import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData, TransitData } from '../src/data';
import { TripPlanner } from '../src/plan/planner';
import { StreetGraph } from '../src/plan/streets';
import { pullmanNow, Schedule } from '../src/transit/schedule';

// The real Pullman data, so these tests check whole trips across town.
const transit = JSON.parse(readFileSync(new URL('../public/data/transit.json', import.meta.url), 'utf8')) as TransitData;
const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as MapData;
const streets = new StreetGraph(map.roads);
const planner = new TripPlanner(transit, new Schedule(transit), streets);
const stop = (name: string) => transit.stops.find((s) => s.name === name)!;
// The timetable is refreshed every week, so the days to test are found in it:
// a Tuesday on its busiest timetable, and a day when nothing runs.
const schedule = new Schedule(transit);
/** 10:00 am in Pullman on each of the 200 days from the timetable's start. */
const days = Array.from({ length: 200 }, (_, i) => {
  const s = transit.services.map((service) => service.start).sort()[0];
  const day = new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8) + i, 18));
  return new Date(day.getTime() + (10 * 3600 - Math.floor(pullmanNow(day).seconds)) * 1000);
});
const tripsOn = (day: Date) => {
  const { ymd, weekday } = pullmanNow(day);
  const running = schedule.activeServices(ymd, weekday);
  return transit.trips.filter((t) => running.has(t.service)).length;
};
const TUESDAY_10AM = days.filter((d) => pullmanNow(d).weekday === 2).sort((a, b) => tripsOn(b) - tripsOn(a))[0];
const NO_BUSES_10AM = days.find((d) => tripsOn(d) === 0)!;
const H10 = 10 * 3600;

describe('StreetGraph', () => {
  it('joins streets where they meet', () => {
    const a = stop('Transfer Station'), b = stop('The Chinook');
    const tree = streets.walkFrom(a.x, a.z, 5000);
    const metres = tree.metresTo(b.x, b.z);
    const straight = Math.hypot(a.x - b.x, a.z - b.z);
    // Walking follows streets: a bit longer than a straight line, but not wildly so.
    expect(metres).toBeGreaterThan(straight);
    expect(metres).toBeLessThan(straight * 1.8);
    const route = tree.routeTo(b.x, b.z);
    expect(route.steps.length).toBeGreaterThan(1);
    expect(route.steps.some((s) => s.name)).toBe(true);
  });
});

describe('TripPlanner', () => {
  const from = stop('Transfer Station'), to = stop('The Chinook');

  it('finds buses from downtown to campus, soonest first', () => {
    const journeys = planner.plan(from, to, { leaveAt: TUESDAY_10AM });
    const byBus = journeys.filter((j) => j.legs.some((l) => l.kind === 'bus'));
    expect(byBus.length).toBeGreaterThan(0);
    for (const j of journeys) {
      expect(j.leave).toBeGreaterThanOrEqual(H10 - 1);
      expect(j.arrive).toBeGreaterThan(j.leave);
      // Legs follow on from each other in time.
      for (let i = 1; i < j.legs.length; i++) expect(j.legs[i].start).toBeGreaterThanOrEqual(j.legs[i - 1].end - 1);
    }
    for (let i = 1; i < journeys.length; i++) expect(journeys[i].arrive).toBeGreaterThanOrEqual(journeys[i - 1].arrive);
  });

  it('gets you there by a deadline', () => {
    const deadline = new Date(TUESDAY_10AM.getTime() + 30 * 60_000);
    const journeys = planner.plan(from, to, { arriveBy: deadline });
    expect(journeys.length).toBeGreaterThan(0);
    for (const j of journeys) expect(j.arrive).toBeLessThanOrEqual(H10 + 1800 + 1);
  });

  it('suggests walking when it is quicker', () => {
    const a = stop('Porch Light Pizza');
    const near = { x: a.x + 60, z: a.z + 40 };
    const [first] = planner.plan(a, near, { leaveAt: TUESDAY_10AM });
    expect(first.legs.map((l) => l.kind)).toEqual(['walk']);
  });

  it('walks only on a day when no buses run', () => {
    const journeys = planner.plan(from, to, { leaveAt: NO_BUSES_10AM });
    expect(journeys.every((j) => j.legs.every((l) => l.kind === 'walk'))).toBe(true);
  });
});

describe('TripPlanner options', () => {
  it('offers different arrival times, not the same bus caught at different stops', () => {
    const journeys = planner.plan(stop('Transfer Station'), stop('Walmart'), { leaveAt: TUESDAY_10AM });
    const arrivals = journeys.map((j) => j.arrive);
    expect(new Set(arrivals).size).toBe(arrivals.length);
  });
});
