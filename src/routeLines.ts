const STORAGE_KEY = 'pullman-live:route-lines';

/**
 * Whether the coloured bus route lines are on, remembered on this device only (never sent anywhere).
 * They're on unless someone has switched them off.
 */
export class RouteLinesSetting {
  constructor(private readonly storage: Storage | null = browserStorage()) {}

  get shown(): boolean {
    try {
      return this.storage?.getItem(STORAGE_KEY) !== 'off';
    } catch {
      return true;
    }
  }

  set shown(shown: boolean) {
    try {
      if (shown) this.storage?.removeItem(STORAGE_KEY);
      else this.storage?.setItem(STORAGE_KEY, 'off');
    } catch {
      // A browser that blocks storage just won't remember.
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
