import { describe, expect, it } from 'vitest';
import { FOOTBALL_CALLS } from '../src/drive/chatter';
import { seededRandom } from '../src/random';
import { bearing, cornhole, type Doing, GAMES_APART, gameStretches, handAt, KINDS, ROOM, sipping, tailgaters } from '../src/tailgateLife';

const DOINGS: Doing[] = ['drink', 'eat', 'cook', 'sit', 'dance', 'cheer', 'toss'];

describe('who’s at a tailgate', () => {
  it('has someone drinking or eating at each, and nobody standing in anybody else', () => {
    const random = seededRandom(3);
    for (const kind of KINDS) for (let i = 0; i < 20; i++) {
      const guests = tailgaters(kind, random);
      expect(guests.length).toBeGreaterThanOrEqual(4);
      expect(guests.some((g) => g.doing === 'drink' || g.doing === 'eat')).toBe(true);
      guests.forEach((a, n) => guests.slice(n + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.7)));
    }
  });
});

describe('how they hold themselves', () => {
  it('never jumps from one frame to the next', () => {
    for (const doing of DOINGS) for (let who = 0; who < 7; who++) {
      let last = bearing(doing, 0, who);
      for (let t = 1 / 60; t < 40; t += 1 / 60) {
        const now = bearing(doing, t, who);
        for (const key of Object.keys(now) as (keyof typeof now)[]) expect(Math.abs(now[key] - last[key]), `${doing} ${key} at ${t}`).toBeLessThan(0.36);
        last = now;
      }
    }
  });

  it('sips now and then, with the cup up by the mouth, and holds it lower between', () => {
    const shoulder = [-0.17, 1.2, 0] as const, rest = [-0.28, 0.66, 0.1] as const;
    let sips = 0, up = false;
    for (let t = 0; t < 60; t += 0.05) {
      const sip = sipping(t, 2), b = bearing('drink', t, 2), hand = handAt(rest, shoulder, b.right, b.rightElbow);
      if (sip === 1) expect(hand[1]).toBeGreaterThan(shoulder[1]);
      if (sip === 0) expect(hand[1]).toBeLessThan(shoulder[1] - 0.1);
      if (sip === 1 && !up) sips++;
      up = sip === 1;
    }
    expect(sips).toBeGreaterThan(4);
    expect(sips).toBeLessThan(11);
  });

  it('keeps an arm its own length however it moves', () => {
    const shoulder = [-0.17, 1.2, 0] as const, elbow = [-0.28, 1.2 * 0.76, 0] as const;
    for (const arm of [-1, 0, 1, 2.8]) {
      const [, y, z] = handAt(elbow, shoulder, arm, 1.3);
      expect(Math.hypot(y - shoulder[1], z)).toBeCloseTo(1.2 * 0.24);
    }
    expect(handAt([-0.2, 0.6, 0], shoulder, Math.PI / 2, 0)[2]).toBeCloseTo(0.6);
  });
});

describe('cornhole', () => {
  it('takes turns, letting go with the arm forward', () => {
    const ends = new Set<number>();
    let flying = false;
    for (let t = 0; t < 30; t += 1 / 60) {
      const toss = cornhole(t);
      if (toss.flight !== null) { expect(toss.flight).toBeGreaterThanOrEqual(0); expect(toss.flight).toBeLessThan(1); ends.add(toss.from); }
      if (toss.flight !== null && !flying) expect(toss.arm).toBeGreaterThan(1.3);
      flying = toss.flight !== null;
    }
    expect(ends.size).toBe(2);
  });
});

describe('room for games', () => {
  const lot = Array.from({ length: 30 }, (_, i) => ({ x: i * 6.5, z: 0, inX: 0, inZ: 1, length: 5 }));

  it('is only on open ground, with games well apart', () => {
    const open = (x: number, z: number) => z < 0 && x > 40, games = gameStretches(lot, open, 10);
    expect(games.length).toBeGreaterThan(3);
    for (const g of games) for (let d = -ROOM; d <= ROOM; d++) expect(open(g.x + Math.sin(g.across) * d, g.z + Math.cos(g.across) * d)).toBe(true);
    games.forEach((a, i) => games.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(GAMES_APART)));
  });

  it('is nowhere when nothing’s clear', () => expect(gameStretches(lot, () => false, 10)).toEqual([]));
});

it('calls out short lines across the football', () => {
  for (const call of FOOTBALL_CALLS) expect(call.length).toBeLessThan(30);
});
