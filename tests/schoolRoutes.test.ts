import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { busWaitsFor, byTheDoor, forSchoolBus, manners, PLANS, poseOf, riderAt, RIDERS, RoundBus, routeOf, roundsOn, roundsPreview, STANDS } from '../src/schoolRoutes';
import { schoolPreview, schoolRun } from '../src/schoolRun';

const at = (day: string, time: string) => new Date(`${day}T${time}:00-07:00`);
const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
const routes = PLANS.map((plan) => routeOf(plan, map.roads)!);
const turned = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe('when the school buses are out', () => {
  it('is before the school run in the morning and after it in the afternoon', () => {
    expect(roundsOn(at('2026-10-01', '07:30'))).toBe('collecting');
    expect(roundsOn(at('2026-10-01', '12:00'))).toBeNull();
    expect(roundsOn(at('2026-10-01', '15:30'))).toBe('home');
    expect(roundsOn(at('2026-10-01', '16:30'))).toBeNull();
    expect(roundsOn(at('2026-10-05', '08:10'))).toBe('collecting');
  });
  it('is never at the same time as they wait at the schools', () => {
    for (let m = 0; m < 24 * 60; m += 5) {
      const date = new Date(at('2026-10-01', '00:00').getTime() + m * 60_000);
      expect(roundsOn(date) && schoolRun(date)).toBeNull();
    }
  });
  it('is never at weekends or in the holidays', () => {
    expect(roundsOn(at('2026-10-03', '07:30'))).toBeNull();
    expect(roundsOn(at('2026-07-15', '07:30'))).toBeNull();
  });
  it('can be asked for, one kind of school bus at a time', () => {
    expect(roundsPreview('?school=driving')).toBe('home');
    expect(schoolPreview('?school=driving')).toBeNull();
    expect(roundsPreview('?school=on')).toBeNull();
    expect(roundsPreview('')).toBeUndefined();
  });
});

describe('the rounds', () => {
  it('each go a mile or more by street, with no turning round in the road', () => {
    for (const route of routes) {
      expect(route.length).toBeGreaterThan(1600);
      // It never swings round faster than a bus can, even where the round closes.
      for (let m = 0; m < route.length; m += 0.5) expect(turned(poseOf(route, m).heading, poseOf(route, m + 0.5).heading)).toBeLessThan(0.2);
      for (let m = 0; m < route.length; m += 2) expect(turned(poseOf(route, m).heading, poseOf(route, m + 30).heading)).toBeLessThan(2.8);
    }
  });
  it('have their stops in order and well apart', () => {
    for (const { stops, length } of routes) {
      stops.forEach((s, i) => expect(((stops[(i + 1) % stops.length] - s + length) % length)).toBeGreaterThan(150));
      expect(stops[0]).toBeGreaterThan(0);
    }
  });
  it('call at every stop, standing with the red lamps on after the amber ones', () => {
    for (const route of routes) {
      const bus = new RoundBus(route, 0), seen: number[] = [];
      let lamps = bus.lamps, stood = 0;
      for (let t = 0; t < 1200 && seen.length < route.stops.length; t += 0.05) {
        const event = bus.update(0.05, 1);
        if (event?.kind === 'stopped') { seen.push(event.stop); expect(lamps).toBe('amber'); expect(bus.lamps).toBe('red'); }
        if (bus.lamps === 'red') stood += 0.05;
        lamps = bus.lamps;
      }
      expect(seen).toEqual(route.stops.map((_, i) => i));
      // (The last stop is where this ends.)
      expect(Math.abs(stood - STANDS * (route.stops.length - 1))).toBeLessThan(1);
    }
  });
});

describe('the children', () => {
  it('have all got on, or off, before the bus leaves', () => {
    for (let k = 0; k < RIDERS; k++) {
      expect(riderAt('collecting', k, -1)).toMatchObject({ seen: true, walking: 0 });
      expect(riderAt('collecting', k, STANDS).seen).toBe(false);
      expect(riderAt('home', k, -1).seen).toBe(false);
      expect(riderAt('home', k, STANDS)).toMatchObject({ seen: true, walking: 0 });
    }
  });
  it('stand on the curb side of the bus', () => {
    const route = routes[0], bus = poseOf(route, route.stops[0]), { x, z } = byTheDoor(route, 0, 0, 1);
    expect(-(x - bus.x) * Math.cos(bus.heading) + (z - bus.z) * Math.sin(bus.heading)).toBeGreaterThan(2);
  });
});

describe('the other traffic', () => {
  // Heading south (+z) at the origin; its right is -x.
  const bus = { x: 0, z: 0, heading: 0, speed: 0, red: true };
  it('stops both ways for the red lamps', () => {
    expect(forSchoolBus({ x: 0, z: -14, heading: 0 }, bus)).toBe(0);
    expect(forSchoolBus({ x: 4, z: 14, heading: Math.PI }, bus)).toBe(0);
  });
  it('drives on past once they are off, or if it is beside the bus already', () => {
    expect(forSchoolBus({ x: 4, z: 14, heading: Math.PI }, { ...bus, red: false })).toBe(1);
    expect(forSchoolBus({ x: 4, z: 3, heading: Math.PI }, bus)).toBe(1);
  });
  it('stays well behind the whole length of it', () => {
    expect(forSchoolBus({ x: 0, z: -9.5, heading: 0 }, { ...bus, red: false })).toBe(0);
  });
  it('is waited for only when it is in the way', () => {
    expect(busWaitsFor(bus, { x: 0, z: 9, heading: 0, speed: 0 })).toBeLessThan(0.2);
    expect(busWaitsFor(bus, { x: 4, z: 9, heading: Math.PI, speed: 9 })).toBe(1);
  });
});

describe('your manners', () => {
  const bus = { x: 0, z: 0, heading: 0, speed: 0, red: true };
  it('are remarked on: driving past the red lamps, or waiting for them', () => {
    expect(manners({ x: 4, z: 1, heading: Math.PI, speed: 9 }, bus)).toBe('passed');
    expect(manners({ x: 0, z: -14, heading: 0, speed: 0 }, bus)).toBe('waited');
    expect(manners({ x: 4, z: 1, heading: Math.PI, speed: 9 }, { ...bus, red: false })).toBeNull();
    expect(manners({ x: 30, z: 1, heading: 0, speed: 9 }, bus)).toBeNull();
  });
});
