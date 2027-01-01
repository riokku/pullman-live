/**
 * The year's events in one list: when each is next on, by Pullman's clock (decision 0318). The rules
 * for each day are the events' own; `main.ts` shows the list in a card.
 */
import { fourthOn } from './fourth';
import { HOME_GAMES, homeGameOn } from './gameDay';
import { graduationOn } from './graduation';
import { halloweenOn } from './halloween';
import { inThePark } from './lentilFest';
import { marketOn } from './market';
import { moveInOn } from './moveIn';

export type EventId = 'game-day' | 'market' | 'fourth' | 'lentil' | 'halloween' | 'graduation' | 'move-in';

export interface TownEvent {
  id: EventId;
  name: string;
  /** When it happens every year, in words. */
  when: string;
  on: (date: Date) => boolean;
  /** An hour it's sure to be on, in Pullman: half an hour either way, for summer time, is still inside it. */
  hour: number;
}

export const EVENTS: readonly TownEvent[] = [
  { id: 'game-day', name: 'Cougar football', when: 'Home games in the fall', on: (date) => !!homeGameOn(date), hour: 14 },
  { id: 'graduation', name: 'WSU graduation', when: 'The second Saturday in May, 8 am to 5 pm', on: graduationOn, hour: 12 },
  { id: 'market', name: 'Farmers market', when: 'Wednesday afternoons, mid-May to mid-October', on: marketOn, hour: 17 },
  { id: 'fourth', name: 'The Fourth of July', when: 'July 4, 5 to 11 pm', on: fourthOn, hour: 20 },
  { id: 'move-in', name: 'WSU move-in weekend', when: 'A weekend in mid-August, 8 am to 5 pm', on: moveInOn, hour: 11 },
  { id: 'lentil', name: 'The Lentil Festival', when: 'The third Saturday in August, noon to 10 pm', on: (date) => inThePark(date) === 'festival', hour: 15 },
  { id: 'halloween', name: 'Trick-or-treating', when: 'October 31, 5 to 9 pm. Pumpkins are out from October 15', on: (date) => halloweenOn(date).night, hour: 19 },
];

/** How many days until it's next on: 0 is today (or right now). Null if that's more than a year (and a few days: a certain Saturday moves) off, or unknown. */
export function daysUntil(event: TownEvent, now: Date): number | null {
  if (event.on(now)) return 0;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(now).split('-').map(Number);
  for (let days = 0; days <= 371; days++) {
    // (Pullman is 7 or 8 hours behind: between the two is never more than half an hour out.)
    const then = new Date(Date.UTC(today[0], today[1] - 1, today[2] + days, event.hour, 0) + 7.5 * 3_600_000);
    if (then > now && event.on(then)) return days;
  }
  return null;
}

/** How soon that is, in a few words: nothing if it's weeks away. */
export function soon(event: TownEvent, now: Date): string {
  if (event.on(now)) return 'On now';
  const days = daysUntil(event, now);
  return days === null || days > 13 ? '' : days === 0 ? 'Later today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
}

/** Every event, the next one first. */
export function upcoming(now: Date): TownEvent[] {
  const days = new Map(EVENTS.map((event) => [event, daysUntil(event, now) ?? Infinity]));
  return [...EVENTS].sort((a, b) => days.get(a)! - days.get(b)!);
}

/** The next home game, in words, if the season's games are known. */
export function nextGame(now: Date): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(now), game = HOME_GAMES.find((g) => g.date >= today);
  return game ? `${new Date(`${game.date}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' })}, against ${game.against}` : '';
}
