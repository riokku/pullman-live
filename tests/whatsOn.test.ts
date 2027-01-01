import { describe, expect, it } from 'vitest';
import { daysUntil, EVENTS, nextGame, soon, upcoming } from '../src/whatsOn';

const event = (id: string) => EVENTS.find((e) => e.id === id)!;

describe('what’s on', () => {
  it('says how soon each is', () => {
    const now = new Date('2026-08-10T18:00:00Z'); // (a Monday morning)
    expect(soon(event('lentil'), now)).toBe('In 5 days');
    expect(soon(event('market'), now)).toBe('In 2 days');
    expect(soon(event('halloween'), now)).toBe('');
    expect(soon(event('market'), new Date('2026-08-12T17:00:00Z'))).toBe('Later today');
    expect(soon(event('market'), new Date('2026-08-12T23:30:00Z'))).toBe('On now');
    // Packed up for the day: next week's is the next.
    expect(soon(event('market'), new Date('2026-08-13T02:30:00Z'))).toBe('In 7 days');
    expect(soon(event('fourth'), new Date('2026-07-04T03:00:00Z'))).toBe('Tomorrow');
  });

  it('finds every yearly event within the year, whatever the day it’s asked', () => {
    for (let month = 0; month < 12; month++) for (const id of ['graduation', 'market', 'fourth', 'lentil', 'halloween']) {
      expect(daysUntil(event(id), new Date(Date.UTC(2027, month, 9, 6))), `${id} from month ${month + 1}`).not.toBeNull();
    }
  });

  it('puts the next one first, and the ones it doesn’t know last', () => {
    expect(upcoming(new Date('2027-01-01T12:00:00Z')).map((e) => e.id)).toEqual(['graduation', 'market', 'fourth', 'move-in', 'lentil', 'game-day', 'halloween']);
    expect(upcoming(new Date('2028-09-20T12:00:00Z')).at(-1)!.id).toBe('game-day');
  });

  it('names the next home game, while there is one', () => {
    expect(nextGame(new Date('2027-08-30T12:00:00Z'))).toBe('September 4, against Idaho');
    expect(nextGame(new Date('2040-01-01T12:00:00Z'))).toBe('');
  });
});
