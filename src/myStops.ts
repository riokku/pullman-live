/**
 * "My stops": the bus stops someone has saved, kept in this browser only
 * (never sent anywhere). Stops are remembered by their Pullman Transit stop
 * id, which stays the same when the timetable is refreshed.
 */
const STORAGE_KEY = 'pullman-live:my-stops';
/** Plenty for anyone's regular stops, and keeps the card short. */
export const MOST_SAVED = 12;

/** Reads the saved list, ignoring anything that isn't a list of stop ids. */
export function readSaved(text: string | null): string[] {
  if (!text) return [];
  try {
    const value: unknown = JSON.parse(text);
    if (!Array.isArray(value)) return [];
    const ids = value.filter((id): id is string => typeof id === 'string' && id.length > 0);
    return [...new Set(ids)].slice(0, MOST_SAVED);
  } catch {
    return [];
  }
}

/** Adds a stop to the end of the list, or takes it out if it's already there. */
export function toggleSaved(ids: readonly string[], id: string): string[] {
  if (ids.includes(id)) return ids.filter((saved) => saved !== id);
  return [...ids, id].slice(-MOST_SAVED);
}

/** Puts saved items first, keeping the order of each group as it was. */
export function savedFirst<T>(items: readonly T[], isSaved: (item: T) => boolean): T[] {
  return [...items.filter(isSaved), ...items.filter((item) => !isSaved(item))];
}

export class MyStops {
  private ids: string[];
  /** Called whenever a stop is saved or removed. */
  onChange?: () => void;

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null = browserStorage()) {
    this.ids = readSaved(this.read());
  }

  /** Saved stop ids, oldest first. */
  get saved(): readonly string[] {
    return this.ids;
  }

  has(id: string): boolean {
    return this.ids.includes(id);
  }

  toggle(id: string): void {
    this.ids = toggleSaved(this.ids, id);
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.ids));
    } catch {
      // Private browsing or full storage: the stop stays saved until the page closes.
    }
    this.onChange?.();
  }

  private read(): string | null {
    try {
      return this.storage?.getItem(STORAGE_KEY) ?? null;
    } catch {
      return null;
    }
  }
}

/** localStorage, or nothing where the browser blocks it. */
function browserStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
