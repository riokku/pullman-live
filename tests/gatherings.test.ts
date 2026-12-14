import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { Busyness, drawsOf } from '../src/busyness';
import { seededRandom } from '../src/random';
import { GROUP_TALK, FRISBEE_CALLS } from '../src/drive/chatter';
import {
  angleTo, catcherAt, CHAT_MAX, CHAT_MIN, circleOf, discAt, findGatherings, flightTime, inside, laughing, LAUGH_FOR,
  listenFace, Neighbours, newThrow, startTalk, stepTalk, THROW_APART, throwTime, type Throw,
} from '../src/gatherings';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as MapData;

describe('findGatherings on the real map', () => {
  const near = new Neighbours(map.roads, map.buildings);
  const busy = new Busyness(drawsOf(map));
  const found = findGatherings(map.areas, near, (x, z) => busy.at(x, z), 44, 14, seededRandom(31));
  const chats = found.filter((g) => g.kind === 'chat'), frisbees = found.filter((g) => g.kind === 'frisbee');

  it('finds the circles and frisbee pairs asked for', () => {
    expect(chats.length).toBe(44);
    expect(frisbees.length).toBeGreaterThanOrEqual(10);
    for (const g of chats) expect(g.count).toBeGreaterThanOrEqual(CHAT_MIN), expect(g.count).toBeLessThanOrEqual(CHAT_MAX);
  });

  it('puts them on grass, clear of buildings, roads and paths, and apart from each other', () => {
    const lawns = map.areas.filter((a) => a.k === 'grass' || a.k === 'park' || a.k === 'pitch');
    for (const g of found) {
      expect(lawns.some((a) => inside(g.x, g.z, a.p))).toBe(true);
      expect(near.clear(g.x, g.z)).toBe(true);
      for (const h of found) if (h !== g) expect(Math.hypot(g.x - h.x, g.z - h.z)).toBeGreaterThanOrEqual(14);
    }
  });

  it('puts most of them where the town is busy', () => {
    const busyOnes = found.filter((g) => g.busy > 0.25).length;
    expect(busyOnes / found.length).toBeGreaterThan(0.6);
  });

  it('is the same every visit', () => {
    const again = findGatherings(map.areas, near, (x, z) => busy.at(x, z), 44, 14, seededRandom(31));
    expect(again).toEqual(found);
  });
});

describe('circleOf', () => {
  it('stands everyone round the middle, facing in, not on top of each other', () => {
    for (let n = CHAT_MIN; n <= CHAT_MAX; n++) {
      const ring = circleOf(n, seededRandom(n));
      expect(ring).toHaveLength(n);
      for (const p of ring) {
        const r = Math.hypot(p.ox, p.oz);
        expect(r).toBeGreaterThan(0.5);
        expect(r).toBeLessThan(1.3);
        // Facing the middle.
        expect(Math.abs(angleTo(p.face, Math.atan2(-p.ox, -p.oz)))).toBeLessThan(1e-9);
        for (const q of ring) if (q !== p) expect(Math.hypot(p.ox - q.ox, p.oz - q.oz)).toBeGreaterThan(0.6);
      }
    }
  });
});

describe('the talk in a circle', () => {
  const lines = GROUP_TALK.map((t) => t.length);

  it('passes each line to someone else, and runs through a whole conversation in order', () => {
    const random = seededRandom(7);
    const talk = startTalk(3, lines, random, 0);
    const script = talk.script;
    let now = 0, was = talk.speaker;
    for (let k = 1; k < lines[script]; k++) {
      while (!stepTalk(talk, 3, lines, random, now)) now += 0.1;
      expect(talk.script).toBe(script);
      expect(talk.line).toBe(k);
      expect(talk.speaker).not.toBe(was);
      was = talk.speaker;
    }
    while (!stepTalk(talk, 3, lines, random, now)) now += 0.1;
    expect(talk.script).not.toBe(script);
    expect(talk.line).toBe(0);
  });

  it('gives each talker a few seconds', () => {
    const random = seededRandom(3);
    const talk = startTalk(4, lines, random, 0);
    let now = 0, last = 0;
    const turns: number[] = [];
    while (turns.length < 30) {
      now += 0.05;
      if (stepTalk(talk, 4, lines, random, now)) { turns.push(now - last); last = now; }
    }
    for (const t of turns.slice(1)) {
      expect(t).toBeGreaterThan(2.5);
      expect(t).toBeLessThan(4.5);
    }
  });

  it('laughs together now and then, briefly', () => {
    const random = seededRandom(5);
    const talk = startTalk(3, lines, random, 0);
    let laughs = 0, was = 0;
    for (let now = 0; now < 120; now += 0.05) {
      stepTalk(talk, 3, lines, random, now);
      const l = laughing(talk, now);
      expect(l).toBeGreaterThanOrEqual(0);
      expect(l).toBeLessThanOrEqual(1);
      if (l > 0 && was === 0) laughs++;
      was = l;
    }
    expect(laughs).toBeGreaterThan(4);
    expect(laughs).toBeLessThan(30);
    expect(laughing({ ...talk, laughAt: 10 }, 10 + LAUGH_FOR + 0.01)).toBe(0);
  });

  it('turns listeners part way towards whoever is talking', () => {
    // Facing north (π), with the talker off to the north-east: a turn to the right, which makes the heading smaller.
    const face = listenFace(0, 0, Math.PI, 1, -1);
    const toTalker = angleTo(Math.PI, Math.atan2(1, -1));
    expect(toTalker).toBeLessThan(0);
    expect(angleTo(Math.PI, face) / toTalker).toBeCloseTo(0.55, 5);
  });

  it('has short, friendly lines', () => {
    for (const talk of GROUP_TALK) {
      expect(talk.length).toBeGreaterThanOrEqual(2);
      for (const line of talk) expect(line.length).toBeLessThan(60);
    }
    for (const call of FRISBEE_CALLS) expect(call.length).toBeLessThan(30);
  });
});

describe('the frisbee', () => {
  const a = { x: 0, z: 0 }, b = { x: 0, z: 8 };
  const disc = { x: 0, y: 0, z: 0, flying: false };

  it('flies from hand to hand in an arc, with no jumps', () => {
    const thr: Throw = { from: 0, age: 0, wide: 0.5, missed: false };
    const fly = flightTime(8);
    let was = { ...discAt(thr, a, b, disc) }, top = 0;
    expect(Math.hypot(was.x - a.x, was.z - a.z)).toBeLessThan(0.1);
    for (thr.age = 0; thr.age <= fly; thr.age += 1 / 60) {
      const now = discAt(thr, a, b, disc);
      expect(Math.hypot(now.x - was.x, now.y - was.y, now.z - was.z)).toBeLessThan(0.4);
      top = Math.max(top, now.y);
      was = { ...now };
    }
    thr.age = fly;
    discAt(thr, a, b, disc);
    expect(disc.flying).toBe(false);
    expect(Math.hypot(disc.x - (b.x + 0.5), disc.z - b.z)).toBeLessThan(0.05); // to the catcher's left, as they face the thrower
    expect(top).toBeGreaterThan(1.8);
  });

  it('meets the catcher where they step to', () => {
    const thr: Throw = { from: 0, age: flightTime(8), wide: 0.6, missed: false };
    const c = catcherAt(thr, a, b);
    discAt(thr, a, b, disc);
    expect(Math.hypot(b.x + c.ox - disc.x, b.z + c.oz - disc.z)).toBeLessThan(0.05);
  });

  it('lands past the catcher on a wide throw, and they fetch it and come back', () => {
    const thr: Throw = { from: 0, age: flightTime(8), wide: 1, missed: true };
    discAt(thr, a, b, disc);
    expect(disc.y).toBeLessThan(0.1);
    expect(disc.z).toBeGreaterThan(b.z + 1);
    // Partway, they're at the frisbee, bending to pick it up.
    let reached = false;
    for (; thr.age < throwTime(thr, 8); thr.age += 0.05) {
      const c = catcherAt(thr, a, b);
      if (Math.hypot(b.x + c.ox - disc.x, b.z + c.oz - disc.z) < 0.05 && c.bend > 0.3) reached = true;
    }
    expect(reached).toBe(true);
    thr.age = throwTime(thr, 8) - 0.5;
    const back = catcherAt(thr, a, b);
    expect(Math.hypot(back.ox, back.oz)).toBeLessThan(0.05);
  });

  it('mostly goes to hand, sometimes wide', () => {
    const random = seededRandom(9);
    let wide = 0;
    for (let i = 0; i < 400; i++) if (newThrow(0, random).missed) wide++;
    expect(wide / 400).toBeGreaterThan(0.08);
    expect(wide / 400).toBeLessThan(0.3);
    expect(THROW_APART[0]).toBeGreaterThan(5);
  });
});
