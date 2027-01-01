import { describe, expect, it } from 'vitest';
import { FOOTBALL_CALLS } from '../src/drive/chatter';
import { seededRandom } from '../src/random';
import { bearing, chant, cornhole, type Doing, friends, GAMES_APART, gameStretches, handAt, KINDS, ROOM, sipping, tailgaters } from '../src/tailgateLife';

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

describe('friends together', () => {
  // (A grown-up's right hand at rest and shoulder, in metres.)
  const rest = [-0.2, 0.76, 0.03] as const, shoulder = [-0.17, 1.3, 0] as const;
  /** Where someone's right hand is, over the ground. */
  const hand = (g: { doing: Doing; x: number; z: number; face: number }, t: number) => {
    const b = bearing(g.doing, t, 0), [hx, hy, hz] = handAt(rest, shoulder, b.right, b.rightElbow), face = g.face + b.turn;
    return [g.x + Math.cos(face) * hx + Math.sin(face) * hz, hy + b.up, g.z - Math.sin(face) * hx + Math.cos(face) * hz];
  };
  const gap = (i: number, t: number) => { const [a, b] = friends(i).map((g) => hand(g, t)); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };

  it('have their hands meet for a high five, and their cups touch for a toast', () => {
    expect(friends(0)[0].doing).toBe('toast');
    expect(friends(1)[0].doing).toBe('high five');
    expect(gap(0, 0.75)).toBeGreaterThan(0.06);
    expect(gap(0, 0.75)).toBeLessThan(0.16);
    expect(gap(1, 0.7)).toBeLessThan(0.12);
    // And apart again after.
    expect(gap(1, 4)).toBeGreaterThan(0.5);
  });

  it('move smoothly, and stand clear of everyone else at the tailgate', () => {
    for (const doing of ['toast', 'high five', 'selfie', 'pose'] as const) for (let t = 0; t < 20; t += 1 / 60) {
      const a = bearing(doing, t, 3), b = bearing(doing, t + 1 / 60, 3);
      for (const k of ['left', 'right', 'leftElbow', 'rightElbow', 'tip', 'up'] as const) expect(Math.abs(a[k] - b[k])).toBeLessThan(0.25);
    }
    for (let i = 0; i < 9; i++) for (const g of tailgaters(KINDS[i % KINDS.length], seededRandom(i))) for (const f of friends(i)) expect(Math.hypot(f.x - g.x, f.z - g.z)).toBeGreaterThan(0.7);
  });

  it('shout GO! and COUGS! by turns, never together, then leave off', () => {
    let first = 0, second = 0;
    for (let t = 0; t < 26; t += 0.05) { const a = chant(t, 0), b = chant(t, 1); expect(Math.min(a, b)).toBe(0); first = Math.max(first, a); second = Math.max(second, b); if (t > 10) expect(a + b).toBe(0); }
    expect(first).toBeGreaterThan(0.9);
    expect(second).toBeGreaterThan(0.9);
  });
});
