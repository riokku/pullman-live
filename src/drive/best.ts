import type { CarKind } from './cars';

/**
 * Your best drive-mode round, kept in this browser only (never sent
 * anywhere). The best round is the one that earned the most money; between
 * two that earned the same, the one with more passengers.
 */
const STORAGE_KEY = 'pullman-live:drive-best';

/**
 * Where a car's best round is kept: each car has its own (Chris's choice).
 * The taxi keeps the original key, since it drives like the original car.
 */
export function bestKeyFor(kind: CarKind): string {
  return kind === 'taxi' ? STORAGE_KEY : `${STORAGE_KEY}:${kind}`;
}

export interface Score {
  earned: number;
  delivered: number;
}

/** Reads a saved best round, ignoring anything that doesn't look like one. */
export function readBest(text: string | null): Score | null {
  if (!text) return null;
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== 'object' || value === null) return null;
    const { earned, delivered } = value as Record<string, unknown>;
    if (!isCount(earned) || !isCount(delivered)) return null;
    return { earned, delivered };
  } catch {
    return null;
  }
}

/** Does `score` beat `best`? A round that earned nothing never does. */
export function beats(score: Score, best: Score | null): boolean {
  if (score.earned <= 0) return false;
  if (!best) return true;
  return score.earned > best.earned || (score.earned === best.earned && score.delivered > best.delivered);
}

export class BestScore {
  private saved: Score | null;

  constructor(
    private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null = browserStorage(),
    private readonly key = STORAGE_KEY,
  ) {
    this.saved = readBest(this.read());
  }

  get best(): Score | null {
    return this.saved;
  }

  /** Keeps `score` if it's a new best; says whether it was. */
  record(score: Score): boolean {
    if (!beats(score, this.saved)) return false;
    this.saved = { earned: score.earned, delivered: score.delivered };
    try {
      this.storage?.setItem(this.key, JSON.stringify(this.saved));
    } catch {
      // Private browsing or full storage: the best lasts until the page closes.
    }
    return true;
  }

  private read(): string | null {
    try {
      return this.storage?.getItem(this.key) ?? null;
    } catch {
      return null;
    }
  }
}

function isCount(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0;
}

/** localStorage, or nothing where the browser blocks it. */
function browserStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
