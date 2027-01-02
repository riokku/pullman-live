import { browserStorage } from '../drive/errands';
import type { PlaceKind } from './places';

/** What's on each place's sticker. */
export const FIGHT_STICKERS: Record<PlaceKind, { emoji: string; name: string; where: string }> = {
  main: { emoji: '🧑‍🍳', name: 'Hero of Main Street', where: 'Main Street' },
  hill: { emoji: '🧀', name: 'Top of the hill', where: 'Monroe Street' },
  field: { emoji: '🌾', name: 'Field day', where: 'Harvest Hill' },
  campus: { emoji: '🔔', name: 'Saved by the bell', where: 'Bryan Hall' },
  park: { emoji: '🎉', name: 'Life of the party', where: 'Reaney Park' },
};

/** Your best at a place: the fewest times you were knocked down, and then the quickest (seconds). */
export interface Win { falls: number; time: number }

const STORAGE_KEY = 'pullman-live:fight-wins';
type Kept = Pick<Storage, 'getItem' | 'setItem'> | null;

/** Your best win at each place, kept in this browser only. */
export function bestWins(storage: Kept = browserStorage()): Partial<Record<PlaceKind, Win>> {
  const wins: Partial<Record<PlaceKind, Win>> = {};
  try {
    const saved: unknown = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '{}');
    if (saved && typeof saved === 'object') {
      for (const kind of Object.keys(FIGHT_STICKERS) as PlaceKind[]) {
        const win = (saved as Partial<Record<string, Partial<Win> | null>>)[kind];
        if (Number.isInteger(win?.falls) && win!.falls! >= 0 && Number.isFinite(win!.time) && win!.time! > 0) wins[kind] = { falls: win!.falls!, time: win!.time! };
      }
    }
  } catch {
    // Storage blocked, or something else is saved there: no wins yet.
  }
  return wins;
}

/** The sticker a win's worth: gold if you were never knocked down. */
export const stickerFor = (win: Win | undefined): 0 | 1 | 2 => (!win ? 0 : win.falls ? 1 : 2);

/** Keeps a win if it's your best there, and says what it did for your sticker. */
export function recordWin(kind: PlaceKind, win: Win, storage: Kept = browserStorage()): 'new' | 'gold' | null {
  const wins = bestWins(storage), was = wins[kind], before = stickerFor(was), now = stickerFor(win);
  if (!was || win.falls < was.falls || (win.falls === was.falls && win.time < was.time)) {
    try { storage?.setItem(STORAGE_KEY, JSON.stringify({ ...wins, [kind]: win })); } catch { /* Private browsing or full storage: it isn't kept. */ }
  }
  return now <= before ? null : now === 2 ? 'gold' : 'new';
}

/** Minutes and seconds. */
export const clockTime = (seconds: number): string => { const s = Math.round(seconds); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
