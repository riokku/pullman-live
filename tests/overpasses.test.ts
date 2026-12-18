import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapData, MapRoad } from '../src/data';
import { BridgeDecks, bridgeLayout, bridgeSpans } from '../src/bridges';
import { HEADROOM, RAMP_GRADE, crossingsOf, entersBuilding, flightDown, isRing, overpassProfile, profileAt, ringAsSpan } from '../src/overpasses';

/** Flat campus ground at 10 m, the way the lidar sees a street at the same level as the walks beside it. */
const flat = () => 10;
const street: MapRoad = { k: 'minor', w: 8, p: [30, -50, 30, 50] };
const hall: MapBuilding = { p: [-20, -10, 0, -10, 0, 10, -20, 10], h: 12, k: 'university' };
const walkway: MapRoad = { k: 'path', w: 2, p: [1, 0, 60, 0], b: 1 };
const mapOf = (roads: MapRoad[], buildings: MapBuilding[] = []) => ({ roads, buildings } as unknown as MapData);

describe('crossingsOf', () => {
  it('finds the streets a footbridge crosses, with the kerbs and a margin either side', () => {
    const [c] = crossingsOf(walkway.p, [street], flat);
    expect(c.s).toBeCloseTo(29);
    expect(c.roadTop).toBeCloseTo(10.29);
    expect(c.half).toBeCloseTo(5.5);
  });

  it('ignores service lanes, paths and other bridges', () => {
    const lane: MapRoad = { k: 'service', w: 4, p: [30, -50, 30, 50] };
    const other: MapRoad = { ...street, b: 1 };
    expect(crossingsOf(walkway.p, [lane, other, { k: 'path', w: 2, p: [30, -5, 30, 5] }], flat)).toHaveLength(0);
  });

  it('widens the margin for a street crossed at a slant', () => {
    const slant: MapRoad = { k: 'minor', w: 8, p: [0, -30, 60, 30] };
    expect(crossingsOf(walkway.p, [slant], flat)[0].half).toBeCloseTo(5.5 / Math.SQRT1_2);
  });
});

describe('overpassProfile', () => {
  const crossing = { s: 29, roadTop: 10.29, half: 5.5 };
  const need = crossing.roadTop + HEADROOM + 0.7 - 0.12;

  it('clears the street by the full headroom under the deck', () => {
    const profile = overpassProfile(59, 10, 10, [crossing], 0.12, 0.7, [false, false]);
    for (const s of [23.5, 29, 34.5]) expect(profileAt(profile, s)).toBeCloseTo(need, 1);
  });

  it('eases down toward an open end, never steeper than the ramp grade', () => {
    const profile = overpassProfile(59, 10, 10, [crossing], 0.12, 0.7, [false, false]);
    for (let i = 2; i < profile.length; i += 2) {
      const grade = Math.abs(profile[i + 1] - profile[i - 1]) / (profile[i] - profile[i - 2]);
      expect(grade).toBeLessThanOrEqual(RAMP_GRADE + 1e-6);
    }
    expect(profileAt(profile, 0)).toBeCloseTo(need - RAMP_GRADE * 23.5, 1);
  });

  it('stays level from the street into a building', () => {
    const profile = overpassProfile(59, 10, 10, [crossing], 0.12, 0.7, [true, false]);
    expect(profileAt(profile, 0)).toBeCloseTo(need, 1);
    expect(profileAt(profile, 59)).toBeLessThan(need - 2);
  });

  it('runs straight on up to higher ground rather than dipping', () => {
    const profile = overpassProfile(100, 10, need, [crossing], 0.12, 0.7, [false, false]);
    for (let s = 35; s <= 100; s += 5) expect(profileAt(profile, s)).toBeGreaterThan(need - 0.01);
  });
});

describe('entersBuilding and flightDown', () => {
  it('counts an end inside or within a few metres of a building', () => {
    expect(entersBuilding(-5, 0, [hall])).toBe(true);
    expect(entersBuilding(4, 0, [hall])).toBe(true);
    expect(entersBuilding(8, 0, [hall])).toBe(false);
  });

  it('builds steps from a high end down to the ground, and none when it meets the ground', () => {
    const flight = flightDown(0, 0, 1, 0, 12, flat, 0.12)!;
    expect(flight.steps * flight.riser).toBeGreaterThanOrEqual(12 - 10.12);
    expect((flight.steps - 1) * flight.riser).toBeLessThan(12 - 10.12);
    expect(flightDown(0, 0, 1, 0, 10.3, flat, 0.12)).toBeNull();
  });
});

describe('ringAsSpan', () => {
  it('turns a ring of walks around a plaza bridge into one wide centre line', () => {
    const ring = [0, 0, 60, 0, 60, 6, 0, 6, 0, 0];
    expect(isRing(ring)).toBe(true);
    expect(isRing(walkway.p)).toBe(false);
    const { p, width } = ringAsSpan(ring, 2);
    expect(p).toEqual([0, 3, 60, 3].map((v) => expect.closeTo(v)));
    expect(width).toBeCloseTo(8);
  });
});

describe('footbridges over streets in the map', () => {
  const [span] = bridgeSpans(mapOf([walkway, street], [hall]), flat);
  const parts = bridgeLayout(span, flat);

  it('raises the walkway into a concrete overpass, level from the hall, steps at the far end', () => {
    expect(span.style).toBe('overpass');
    expect(parts.some((p) => p.piece === 'walk_deck')).toBe(true);
    expect(parts.some((p) => p.piece === 'foot_deck')).toBe(false);
    expect(span.flights).toHaveLength(1);
    expect(span.flights![0].x).toBeCloseTo(60);
    expect(parts.filter((p) => p.piece === 'step')).toHaveLength(span.flights![0].steps);
  });

  it('stands its piers at the kerbs, never in the street', () => {
    const piers = parts.filter((p) => p.piece === 'pier');
    expect(piers.length).toBeGreaterThan(0);
    for (const p of piers) expect(Math.abs(p.x - 30)).toBeGreaterThanOrEqual(5.5 - 1e-6);
  });

  it('carries walkers up the steps and over the street, and leaves the street under it', () => {
    const decks = new BridgeDecks([span], 0.12);
    expect(decks.at(30, 0, 99, 99)! - 10.29).toBeGreaterThan(HEADROOM);
    expect(decks.at(30, 0, 10)).toBeNull();
    // The foot of the steps meets the ground, within a step.
    const foot = span.flights![0];
    const bottom = decks.at(60 + foot.tread * foot.steps - 0.05, 0, 10)!;
    expect(Math.abs(bottom - 10)).toBeLessThan(foot.riser + 0.01);
  });

  it('leaves a footbridge over a creek as planks on a straight slope', () => {
    const [creek] = bridgeSpans(mapOf([{ ...walkway, p: [100, 0, 140, 0] }, street]), flat);
    expect(creek.style).toBe('plank');
    expect(creek.profile).toBeUndefined();
  });
});
