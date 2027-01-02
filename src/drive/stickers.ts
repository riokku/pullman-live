import { BestScore, bestKeyFor } from './best';
import { BestRun, ON_TIME_POINTS, SMOOTH_POINTS, type BusRoute } from './busRun';
import { CARS } from './cars';
import { BestErrand, browserStorage, ERRANDS, LOAD_POINTS, MOST_QUICK, stars } from './errands';
import { LENTILS, type Scrapbook } from './goldenLentils';
import { RAMPS, type JumpBook } from './jumpRamps';
import { BestLap, DOWNTOWN, lapWords } from './timeTrial';
import { bestWins, clockTime, FIGHT_STICKERS, stickerFor } from '../invasion/wins';
import type { PlaceKind } from '../invasion/places';

/**
 * The stickers in the scrapbook: one for each job, earned by doing it well, and one for each place you can win a food fight, with your best beside it.
 * They're worked out from the bests each game already keeps, so what you did before counts too.
 */

/** Not yet, stuck in the book, or stuck in with a gold edge. */
export type Level = 0 | 1 | 2;

export interface Sticker {
  id: string;
  /** The little picture in its middle (an icon from `icons.ts`). */
  emoji: string;
  name: string;
  /** What it takes, and what it takes for the gold edge. */
  how: string;
  gold: string;
  /** The paper's colour. */
  colour: string;
}

/** An errand's sticker takes this share of the most points, and its gold edge this much: two stars, and three. */
const ERRAND = [0.6, 0.85] as const;
/** Dollars earned in one shift. */
const SHIFT = [50, 120] as const;
/** Seconds round the downtown loop. */
const LAP = [90, 70] as const;
/** Share of the points on a bus trip. */
const TRIP = [0.6, 0.85] as const;
/** Share of the ramps jumped, and of the lentils found. */
const SOME = [0.5, 1] as const;

/** The sticker for winning a food fight at a place. */
export function fightSticker(kind: PlaceKind): string { return `fight-${kind}`; }

const COLOURS = ['#f3c64b', '#8cc27a', '#e98a5b', '#7fb6d6', '#d98aa6', '#b9a2dc'] as const;

const LIST: readonly Omit<Sticker, 'colour'>[] = [
  ...ERRANDS.map(({ id, emoji, name }) => ({ id, emoji, name, how: 'Earn two stars on this errand', gold: 'Earn all three stars' })),
  { id: 'fares', emoji: '🚕', name: 'Cabbie', how: `Earn $${SHIFT[0]} in one shift of picking up passengers`, gold: `Earn $${SHIFT[1]} in one shift` },
  { id: 'trial', emoji: '🏁', name: 'Round the block', how: `Lap the downtown loop in ${lapWords(LAP[0])}`, gold: `Lap it in ${lapWords(LAP[1])}` },
  { id: 'bus', emoji: '🚌', name: 'Bus driver', how: 'Win six points in every ten on a bus trip', gold: 'Win nearly nine in every ten' },
  { id: 'ramps', emoji: '🛫', name: 'Hay there!', how: `Jump half of the ${RAMPS.length} hay-bale ramps`, gold: `Jump all ${RAMPS.length}` },
  { id: 'lentils', emoji: '🟡', name: 'Lentil hunter', how: `Find half of the ${LENTILS.length} golden lentils`, gold: `Find all ${LENTILS.length}` },
  ...(Object.keys(FIGHT_STICKERS) as PlaceKind[]).map((kind) => ({ id: fightSticker(kind), emoji: FIGHT_STICKERS[kind].emoji, name: FIGHT_STICKERS[kind].name, how: `Win the food fight at ${FIGHT_STICKERS[kind].where}`, gold: 'Win without being knocked down once' })),
];

export const STICKERS: readonly Sticker[] = LIST.map((sticker, i) => ({ ...sticker, colour: COLOURS[i % COLOURS.length] }));

/** How well you've done at something: the sticker it's worth, and your best in words (none before your first go). */
interface Done { level: Level; best: string | null }

const NOT_YET: Done = { level: 0, best: null };

function levelFor(value: number, [well, superb]: readonly [number, number]): Level {
  if (value >= superb) return 2;
  return value >= well ? 1 : 0;
}

const STORAGE_KEY = 'pullman-live:stickers';

/** Which stickers you have, kept in this browser only (never sent anywhere). Once it's stuck in, a sticker stays. */
export class StickerAlbum {
  private readonly stuck = new Map<string, Level>();

  constructor(
    private readonly lentils: Pick<Scrapbook, 'found'>,
    private readonly jumps: Pick<JumpBook, 'done'>,
    /** The bus route, once the timetable's here. */
    private readonly route: () => BusRoute | null,
    private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null = browserStorage(),
  ) {
    try {
      const saved: unknown = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '{}');
      if (saved && typeof saved === 'object') {
        for (const { id } of STICKERS) {
          const was = (saved as Record<string, unknown>)[id];
          if (was === 1 || was === 2) this.stuck.set(id, was);
        }
      }
    } catch {
      // Storage blocked, or something else is saved there: start with what the games remember.
    }
    // What you'd done before goes straight in, without a fuss.
    this.fresh();
  }

  get count(): number { return this.stuck.size; }

  level(sticker: Sticker): Level { return this.stuck.get(sticker.id) ?? 0; }

  /** Your best at it, in words. */
  best(sticker: Sticker): string | null { return this.done(sticker.id).best; }

  /** Sticks in whatever you've earned since the last time, and says which those were. */
  fresh(): Sticker[] {
    const earned = STICKERS.filter((sticker) => {
      const now = this.done(sticker.id).level;
      if (now <= this.level(sticker)) return false;
      this.stuck.set(sticker.id, now);
      return true;
    });
    if (earned.length) this.save();
    return earned;
  }

  private done(id: string): Done {
    const place = (Object.keys(FIGHT_STICKERS) as PlaceKind[]).find((kind) => fightSticker(kind) === id);
    if (place) {
      const win = bestWins(this.storage)[place];
      return win ? { level: stickerFor(win), best: `won in ${clockTime(win.time)}${win.falls ? '' : ', never knocked down'}` } : NOT_YET;
    }
    const errand = ERRANDS.find((e) => e.id === id);
    if (errand) {
      const { best } = new BestErrand(errand, this.storage), most = LOAD_POINTS + MOST_QUICK;
      return best === null ? NOT_YET : { level: levelFor(best / most, ERRAND), best: `${stars(best, most)} ${best} points` };
    }
    if (id === 'fares') {
      const best = Math.max(0, ...CARS.map(({ kind }) => new BestScore(this.storage, bestKeyFor(kind)).best?.earned ?? 0));
      return best ? { level: levelFor(best, SHIFT), best: `$${best} in one shift` } : NOT_YET;
    }
    if (id === 'trial') {
      const best = Math.min(...CARS.map(({ kind }) => new BestLap(DOWNTOWN, kind, this.storage).time ?? Infinity));
      return best < Infinity ? { level: levelFor(-best, [-LAP[0], -LAP[1]]), best: lapWords(best) } : NOT_YET;
    }
    if (id === 'bus') {
      const route = this.route(), best = route && new BestRun(route, this.storage).best;
      if (!route || !best) return NOT_YET;
      const most = (route.stops.length - 1) * (ON_TIME_POINTS + SMOOTH_POINTS);
      return { level: levelFor(best / most, TRIP), best: `${best} out of ${most} points` };
    }
    const [found, all] = id === 'ramps' ? [this.jumps.done, RAMPS.length] : [this.lentils.found, LENTILS.length];
    return found ? { level: levelFor(found / all, SOME), best: `${found} of ${all}` } : NOT_YET;
  }

  private save(): void {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(this.stuck)));
    } catch {
      // Private browsing or full storage: they last until the page closes.
    }
  }
}
