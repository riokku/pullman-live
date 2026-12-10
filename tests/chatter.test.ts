import { describe, expect, it } from 'vitest';
import {
  Chatter, EVERYONE, GAP, GREETINGS, NEAR_MISS, NEAR_MISS_SPEED, NEAR_MISS_WITHIN, RIDERS, SAME_AGAIN,
  fillIn, lineFor, pickRider, streetShout, type Moment,
} from '../src/drive/chatter';
import { seededRandom } from '../src/random';

const MOMENTS: Moment[] = ['hello', 'hurry', 'jump', 'crash', 'smoke', 'smash', 'bumpCar', 'scrape', 'drift', 'fast', 'slow', 'thanks', 'late'];

describe('what passengers say', () => {
  it('has something for every moment, for everyone', () => {
    for (const moment of MOMENTS) expect(EVERYONE[moment].length, moment).toBeGreaterThan(0);
    for (const rider of RIDERS) {
      for (const moment of MOMENTS) expect(lineFor(rider, moment, seededRandom(1), 'Martin Stadium').length).toBeGreaterThan(0);
      expect(rider.says.hello?.length, rider.kind).toBeGreaterThan(0);
    }
  });

  it('is full of Pullman, WSU and Palouse things', () => {
    const all = [
      ...RIDERS.flatMap((r) => Object.values(r.says).flat()),
      ...Object.values(EVERYONE).flat(), ...NEAR_MISS, ...GREETINGS,
    ].join(' ');
    for (const word of ['Coug', 'Palouse', 'Ferdinand', 'College Hill', 'Cougar Gold', 'Lentil', 'Moscow']) expect(all).toContain(word);
  });

  it('keeps lines short enough for a bubble', () => {
    const all = [...RIDERS.flatMap((r) => Object.values(r.says).flat()), ...Object.values(EVERYONE).flat(), ...NEAR_MISS, ...GREETINGS];
    for (const line of all) expect(fillIn(line, 'Compton Union Building').length, line).toBeLessThanOrEqual(110);
  });

  it('fills in where they are going', () => {
    expect(fillIn('{to}, please!', 'Bryan Hall')).toBe('Bryan Hall, please!');
    expect(fillIn('Take me {to}')).toBe('Take me there');
  });

  it('always says hello with one of their own lines', () => {
    const student = RIDERS.find((r) => r.kind === 'student')!;
    const random = seededRandom(7);
    for (let i = 0; i < 20; i++) {
      const line = lineFor(student, 'hello', random, 'Holland Library');
      expect(student.says.hello!.map((l) => fillIn(l, 'Holland Library'))).toContain(line);
    }
  });

  it('picks every kind of rider now and then', () => {
    const random = seededRandom(3);
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) seen.add(pickRider(random).kind);
    expect(seen.size).toBe(RIDERS.length);
  });
});

describe('a passenger chatting', () => {
  it('says nothing with nobody in the car', () => {
    expect(new Chatter(seededRandom(1)).say('jump', 0)).toBeNull();
  });

  it('leaves a gap between lines, and longer between lines about the same thing', () => {
    const chat = new Chatter(seededRandom(2));
    chat.board(RIDERS[0]);
    expect(chat.say('jump', 10)).not.toBeNull();
    expect(chat.say('crash', 10 + GAP / 2)).toBeNull();
    expect(chat.say('crash', 10 + GAP + 0.1)).not.toBeNull();
    expect(chat.say('jump', 10 + GAP * 2 + 0.2)).toBeNull();
    expect(chat.say('jump', 10 + SAME_AGAIN + 0.1)).not.toBeNull();
  });

  it('always says hello, goodbye and the first puff of smoke', () => {
    const chat = new Chatter(seededRandom(4));
    chat.board(RIDERS[1]);
    expect(chat.say('hello', 0, 'Reaney Park')).toContain('Reaney Park');
    expect(chat.say('smoke', 0.1)).not.toBeNull();
    expect(chat.say('thanks', 0.2)).not.toBeNull();
  });

  it('starts fresh for each new passenger, and goes quiet when they leave', () => {
    const chat = new Chatter(seededRandom(5));
    chat.board(RIDERS[2]);
    expect(chat.say('jump', 1)).not.toBeNull();
    chat.leave();
    expect(chat.say('jump', 20)).toBeNull();
    chat.board(RIDERS[3]);
    expect(chat.say('jump', 20.5)).not.toBeNull();
  });

  it('never says the same line twice running when it has another', () => {
    const chat = new Chatter(seededRandom(6));
    chat.board(RIDERS[0]);
    let last = '';
    for (let i = 0; i < 30; i++) {
      const line = chat.say('thanks', i)!;
      expect(line).not.toBe(last);
      last = line;
    }
  });
});

describe('people out walking', () => {
  it('shout when you whizz close past', () => {
    const shout = streetShout(NEAR_MISS_WITHIN - 1, NEAR_MISS_SPEED + 3, seededRandom(1));
    expect(shout?.near).toBe(true);
    expect(NEAR_MISS).toContain(shout!.line);
  });

  it('say hello when you roll slowly by', () => {
    const hello = streetShout(6, 2, seededRandom(1));
    expect(hello?.near).toBe(false);
    expect(GREETINGS).toContain(hello!.line);
  });

  it('ignore you otherwise', () => {
    expect(streetShout(NEAR_MISS_WITHIN + 2, 20)).toBeNull();
    expect(streetShout(3, 7)).toBeNull();
    expect(streetShout(30, 1)).toBeNull();
  });
});
