import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData, TransitData } from '../src/data';
import { ShareLinks, slugify } from '../src/share';

const transit = JSON.parse(readFileSync(new URL('../public/data/transit.json', import.meta.url), 'utf8')) as TransitData;
const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as MapData;
const links = new ShareLinks(map, transit);

describe('ShareLinks', () => {
  it('makes readable links from names', () => {
    expect(slugify("Neill's Coffee & Ice Cream")).toBe('neills-coffee-and-ice-cream');
    const index = map.places.findIndex((p) => p.n === 'Porchlight Pizza');
    expect(links.hashFor({ kind: 'place', index })).toBe('#place=porchlight-pizza');
  });

  it('reads back every place, building, stop and route it links to', () => {
    map.places.forEach((_, index) => expect(links.parse(links.hashFor({ kind: 'place', index }))).toEqual({ kind: 'place', index }));
    map.buildings.forEach((b, index) => {
      if (b.n) expect(links.parse(links.hashFor({ kind: 'building', index }))).toEqual({ kind: 'building', index });
    });
    transit.stops.forEach((_, index) => expect(links.parse(links.hashFor({ kind: 'stop', index }))).toEqual({ kind: 'stop', index }));
    for (const r of transit.routes) expect(links.parse(links.hashFor({ kind: 'route', id: r.id }))).toEqual({ kind: 'route', id: r.id });
    expect(links.parse('#tour')).toEqual({ kind: 'tour' });
  });

  it('names what a link points at, for the browser tab', () => {
    const pizza = map.places.findIndex((p) => p.n === 'Porchlight Pizza');
    expect(links.titleFor({ kind: 'place', index: pizza })).toBe('Porchlight Pizza');
    const gesa = transit.stops.findIndex((s) => s.id === '3052123');
    expect(links.titleFor({ kind: 'stop', index: gesa })).toBe('Gesa Field');
    expect(links.titleFor({ kind: 'route', id: '3135' })).toBe('Blue route');
    // A route already called "… Route" isn't doubled up.
    expect(links.titleFor({ kind: 'route', id: '5328' })).toBe('Campus Route');
    const trip = transit.trips.findIndex((t) => t.id === 'APTA-T1');
    expect(links.titleFor({ kind: 'bus', trip })).toBe(`${transit.routes.find((r) => r.id === transit.trips[trip].route)!.name} bus`);
    expect(links.titleFor({ kind: 'tour' })).toBe('Tour');
  });

  it('links to a bus by the trip it is running', () => {
    const trip = transit.trips.findIndex((t) => t.id === 'APTA-T1');
    expect(links.hashFor({ kind: 'bus', trip })).toBe('#bus=APTA-T1');
    transit.trips.forEach((_, trip) => expect(links.parse(links.hashFor({ kind: 'bus', trip }))).toEqual({ kind: 'bus', trip }));
    expect(links.parse('#bus=no-such-trip')).toBeNull();
  });

  it('ignores links to things that are not on the map', () => {
    expect(links.parse('#place=nowhere-at-all')).toBeNull();
    expect(links.parse('#stop=0')).toBeNull();
    expect(links.parse('#%E0%A4%A')).toBeNull();
    expect(links.parse('')).toBeNull();
  });
});
